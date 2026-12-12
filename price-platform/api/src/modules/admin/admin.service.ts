import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource } from 'typeorm';

import { ENV, type Env } from '../../config/env';
import { normalizeArabic } from '../../shared/domain/arabic';
import { DomainError } from '../../shared/domain/errors';
import { regionOf } from '../../shared/domain/regions';
import {
  ClassificationRow, IndexPointRow, IndexSeriesRow, SourceRow, UserRow,
} from '../../shared/infrastructure/orm-entities';
import { MarketCache } from '../pricing/application/market-cache';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Sign-in, people, connected Tanfeeth deployments, and reference data (indices, classification guide). */
@Injectable()
export class AdminService implements OnApplicationBootstrap {
  private readonly log = new Logger('Admin');

  constructor(
    @Inject(DataSource) private readonly db: DataSource,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
    @Inject(MarketCache) private readonly cache: MarketCache,
  ) {}

  async onApplicationBootstrap() {
    await this.db.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await this.db.query('CREATE INDEX IF NOT EXISTS products_name_trgm ON products USING gin (name_norm gin_trgm_ops)');
    await this.db.query('CREATE INDEX IF NOT EXISTS classifications_title_trgm ON classifications USING gin (title_norm gin_trgm_ops)');
    if (this.env.adminEmail && this.env.adminPassword) {
      const users = this.db.getRepository(UserRow);
      if (!(await users.findOneBy({ email: this.env.adminEmail.toLowerCase() }))) {
        await users.insert({ email: this.env.adminEmail.toLowerCase(), name: 'مدير المنصة', role: 'admin', passwordHash: await argon2.hash(this.env.adminPassword) });
        this.log.log(`seeded admin ${this.env.adminEmail}`);
      }
    }
  }

  async login(email: string, password: string) {
    const user = await this.db.getRepository(UserRow).findOneBy({ email: (email ?? '').toLowerCase().trim() });
    if (!user || !(await argon2.verify(user.passwordHash, password ?? ''))) throw new DomainError('auth.invalid_credentials', 'Wrong email or password');
    const token = this.jwt.sign({ sub: user.id, role: user.role, sourceId: user.sourceId });
    return { accessToken: token, user: { id: user.id, name: user.name, email: user.email, role: user.role, sourceId: user.sourceId } };
  }

  async me(userId: string) {
    const u = await this.db.getRepository(UserRow).findOneBy({ id: userId });
    if (!u) throw new DomainError('not_found', 'User not found');
    return { id: u.id, name: u.name, email: u.email, role: u.role, sourceId: u.sourceId };
  }

  // ── sources ──
  async listSources() {
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT s.id, s.name, s.city, s.region, s.key_prefix, s.active, s.demo, s.last_ingest_at, s.created_at,
             count(DISTINCT c.id) AS contracts, count(o.id) AS observations
        FROM sources s LEFT JOIN contracts c ON c.source_id = s.id LEFT JOIN observations o ON o.contract_id = c.id
       GROUP BY s.id ORDER BY s.created_at`);
    return rows.map((r) => ({ ...r, contracts: Number(r.contracts), observations: Number(r.observations) }));
  }

  /** Register a Tanfeeth deployment. The key is returned once; only its hash is kept. */
  async createSource(name: string, city: string | null, demo = false) {
    if (!name?.trim()) throw new DomainError('validation', 'Name is required');
    const key = `pp_${randomBytes(24).toString('base64url')}`;
    const row = await this.db.getRepository(SourceRow).save(this.db.getRepository(SourceRow).create({
      name: name.trim(), city: city?.trim() || null, region: regionOf(city), keyHash: sha256(key), keyPrefix: key.slice(0, 7), active: true, demo,
    }));
    return { id: row.id, name: row.name, key };
  }

  async rotateSourceKey(id: string) {
    const key = `pp_${randomBytes(24).toString('base64url')}`;
    const r = await this.db.getRepository(SourceRow).update(id, { keyHash: sha256(key), keyPrefix: key.slice(0, 7) });
    if (!r.affected) throw new DomainError('not_found', 'Source not found');
    return { id, key };
  }

  async setSourceActive(id: string, active: boolean) {
    await this.db.getRepository(SourceRow).update(id, { active });
  }

  // ── users ──
  async listUsers() {
    const rows = await this.db.getRepository(UserRow).find({ order: { createdAt: 'ASC' } });
    return rows.map(({ passwordHash: _, ...u }) => u);
  }

  async createUser(input: { email: string; name: string; password: string; role: UserRow['role']; sourceId?: string | null }) {
    if (!input.email || !input.name || (input.password ?? '').length < 6) throw new DomainError('validation', 'Email, name and a password of 6+ characters are required');
    if (!['admin', 'analyst', 'viewer'].includes(input.role)) throw new DomainError('validation', 'Unknown role');
    const repo = this.db.getRepository(UserRow);
    if (await repo.findOneBy({ email: input.email.toLowerCase() })) throw new DomainError('validation', 'Email already used');
    const u = await repo.save(repo.create({ email: input.email.toLowerCase(), name: input.name, role: input.role, sourceId: input.sourceId || null, passwordHash: await argon2.hash(input.password) }));
    const { passwordHash: _, ...rest } = u;
    return rest;
  }

  // ── indices ──
  async listSeries() {
    const series = await this.db.getRepository(IndexSeriesRow).find();
    const pts = await this.db.getRepository(IndexPointRow).find({ order: { period: 'ASC' } });
    return series.map((s) => ({ ...s, points: pts.filter((p) => p.seriesCode === s.code).map((p) => ({ period: p.period, value: p.value })) }));
  }

  /** Upsert a series and its monthly points from "YYYY-MM,value" lines. */
  async importSeries(input: { code: string; name: string; sourceLabel: string; segments?: string[]; csv: string }) {
    if (!/^[a-z0-9_]{2,40}$/.test(input.code ?? '')) throw new DomainError('validation', 'Code: lowercase letters, digits, underscore');
    const points: Array<{ period: string; value: number }> = [];
    for (const line of (input.csv ?? '').split(/\r?\n/)) {
      const m = line.trim().match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?\s*[,;\t]\s*([\d.]+)$/);
      if (m) points.push({ period: `${m[1]}-${m[2].padStart(2, '0')}-01`, value: Number(m[3]) });
    }
    if (points.length < 2) throw new DomainError('validation', 'Need at least two "YYYY-MM,value" lines');
    await this.db.transaction(async (tx) => {
      await tx.getRepository(IndexSeriesRow).save({ code: input.code, name: input.name, sourceLabel: input.sourceLabel, segments: input.segments ?? [] });
      await tx.getRepository(IndexPointRow).upsert(points.map((p) => ({ seriesCode: input.code, ...p })), ['seriesCode', 'period']);
    });
    this.cache.invalidate();
    return { code: input.code, points: points.length };
  }

  // ── classification guide ──
  /** "code,title_ar[,title_en]" lines; level is derived from the 8-digit code. */
  async importClassifications(csv: string) {
    const rows: ClassificationRow[] = [];
    for (const line of (csv ?? '').split(/\r?\n/)) {
      const cells = line.split('\t').length > 1 ? line.split('\t') : line.split(',');
      const code = (cells[0] ?? '').replace(/\D/g, '');
      const titleAr = (cells[1] ?? '').trim().replace(/^"|"$/g, '');
      if (code.length !== 8 || !titleAr) continue;
      const level = code.endsWith('000000') ? 'segment' : code.endsWith('0000') ? 'family' : code.endsWith('00') ? 'class' : 'commodity';
      rows.push({ code, level, titleAr, titleEn: (cells[2] ?? '').trim().replace(/^"|"$/g, '') || null, titleNorm: normalizeArabic(titleAr) } as ClassificationRow);
    }
    for (let i = 0; i < rows.length; i += 1000) await this.db.getRepository(ClassificationRow).upsert(rows.slice(i, i + 1000), ['code']);
    return { imported: rows.length };
  }
}
