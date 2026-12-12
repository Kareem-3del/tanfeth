import {
  Column, CreateDateColumn, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn, Unique, UpdateDateColumn,
} from 'typeorm';

/**
 * Persistence schema. One file because the platform is small and every table
 * is read by the pricing engine; domain logic never touches these classes.
 */

const numeric = { type: 'numeric' as const, transformer: { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) } };

@Entity('sources')
export class SourceRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ type: 'text', nullable: true }) city: string | null;
  @Column({ type: 'text', nullable: true }) region: string | null;
  /** SHA-256 of the API key; the key itself is shown once at creation. */
  @Index({ unique: true }) @Column({ name: 'key_hash' }) keyHash: string;
  @Column({ name: 'key_prefix' }) keyPrefix: string;
  @Column({ default: true }) active: boolean;
  /** Generated demonstration data — shown with a banner, never mixed silently with real prices. */
  @Column({ default: false }) demo: boolean;
  @Column({ name: 'last_ingest_at', type: 'timestamptz', nullable: true }) lastIngestAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('users')
export class UserRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index({ unique: true }) @Column() email: string;
  @Column() name: string;
  @Column({ name: 'password_hash' }) passwordHash: string;
  /** admin: everything · analyst: all data + review queue · viewer: read, names of other entities hidden. */
  @Column({ default: 'viewer' }) role: 'admin' | 'analyst' | 'viewer';
  /** The entity this person belongs to (sees its own supplier names). */
  @Column({ name: 'source_id', type: 'uuid', nullable: true }) sourceId: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('raw_payloads')
export class RawPayloadRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'source_id', type: 'uuid' }) sourceId: string;
  @Column({ name: 'contract_external_id' }) contractExternalId: string;
  @Column({ type: 'jsonb' }) payload: unknown;
  @Column({ name: 'payload_hash' }) payloadHash: string;
  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' }) receivedAt: Date;
}

@Entity('contracts')
@Unique(['sourceId', 'externalId'])
export class ContractRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'source_id', type: 'uuid' }) sourceId: string;
  @Column({ name: 'external_id' }) externalId: string;
  @Column({ type: 'text', nullable: true }) number: string | null;
  @Column() title: string;
  @Column() status: string;
  @Column({ name: 'contract_date', type: 'date', nullable: true }) contractDate: string | null;
  @Column({ name: 'start_date', type: 'date', nullable: true }) startDate: string | null;
  @Column({ name: 'end_date', type: 'date', nullable: true }) endDate: string | null;
  @Column({ ...numeric, nullable: true }) value: number | null;
  @Column({ name: 'estimate_value', ...numeric, nullable: true }) estimateValue: number | null;
  @Column({ type: 'text', nullable: true }) department: string | null;
  @Column({ type: 'text', nullable: true }) city: string | null;
  @Column({ type: 'text', nullable: true }) region: string | null;
  @Column({ type: 'text', nullable: true }) activity: string | null;
  @Column({ name: 'competition_external_id', type: 'text', nullable: true }) competitionExternalId: string | null;
  @Column({ name: 'contractor_name', type: 'text', nullable: true }) contractorName: string | null;
  @Column({ name: 'contractor_unified', type: 'text', nullable: true }) contractorUnified: string | null;
  @Column({ name: 'bidders_count', type: 'int', default: 0 }) biddersCount: number;
  @Column({ name: 'payload_hash' }) payloadHash: string;
  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' }) receivedAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('products')
export class ProductRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Index() @Column({ name: 'name_norm' }) nameNorm: string;
  @Column({ type: 'text', nullable: true }) unit: string | null;
  @Column({ name: 'classification_code', type: 'text', nullable: true }) classificationCode: string | null;
  @Index() @Column({ type: 'text', nullable: true }) segment: string | null;
  @Column({ type: 'text', nullable: true }) family: string | null;
  @Column({ type: 'text', nullable: true }) category: string | null;
  /** Tanfeeth catalog item ids (per source) that are this product. */
  @Column({ name: 'tanfeeth_item_ids', type: 'text', array: true, default: '{}' }) tanfeethItemIds: string[];
  /** Normalised line texts a reviewer confirmed are this product ("gold memory"): the same text links on its own next time. */
  @Column({ type: 'text', array: true, default: '{}' }) aliases: string[];
  /** Who created it: rule (from a line), ai (AI-proposed name/code), human. */
  @Column({ name: 'created_by', default: 'rule' }) createdBy: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('observations')
export class ObservationRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column({ name: 'contract_id', type: 'uuid' }) contractId: string;
  @Column({ name: 'source_id', type: 'uuid' }) sourceId: string;
  @Column() kind: 'contract' | 'offer' | 'estimate';
  @Column({ name: 'offer_external_id', type: 'text', nullable: true }) offerExternalId: string | null;
  @Column({ name: 'party_name', type: 'text', nullable: true }) partyName: string | null;
  @Column({ name: 'party_unified', type: 'text', nullable: true }) partyUnified: string | null;
  @Column({ default: false }) awarded: boolean;
  @Column({ name: 'description_raw' }) descriptionRaw: string;
  @Column({ name: 'description_norm' }) descriptionNorm: string;
  @Column({ name: 'unit_raw', type: 'text', nullable: true }) unitRaw: string | null;
  @Column({ type: 'text', nullable: true }) unit: string | null;
  @Column({ ...numeric, nullable: true }) quantity: number | null;
  @Column({ name: 'unit_price', ...numeric, nullable: true }) unitPrice: number | null;
  @Column({ name: 'observed_on', type: 'date' }) observedOn: string;
  @Column({ type: 'text', nullable: true }) region: string | null;
  @Column({ name: 'classification_code', type: 'text', nullable: true }) classificationCode: string | null;
  @Column({ name: 'tanfeeth_item_id', type: 'text', nullable: true }) tanfeethItemId: string | null;
  @Index() @Column({ name: 'product_id', type: 'uuid', nullable: true }) productId: string | null;
  @Column({ name: 'match_method', type: 'text', nullable: true }) matchMethod: string | null;
  @Column({ name: 'match_score', type: 'real', nullable: true }) matchScore: number | null;
  @Column({ type: 'text', array: true, default: '{}' }) flags: string[];
  /** A person cleared the flags (or excluded the line) — their word wins over the rules. */
  @Column({ name: 'reviewed', default: false }) reviewed: boolean;
  @Column({ default: false }) excluded: boolean;
}

@Entity('suggestions')
export class SuggestionRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  /** link: line → product · new_product: AI-named product · outlier: price looks wrong. */
  @Column() type: 'link' | 'new_product' | 'outlier';
  @Index() @Column({ name: 'observation_id', type: 'uuid', nullable: true }) observationId: string | null;
  @Column({ name: 'product_id', type: 'uuid', nullable: true }) productId: string | null;
  @Column({ type: 'jsonb', default: {} }) data: Record<string, unknown>;
  @Column({ type: 'real', nullable: true }) confidence: number | null;
  @Column({ name: 'created_by', default: 'rule' }) createdBy: 'rule' | 'ai';
  @Index() @Column({ default: 'open' }) status: 'open' | 'accepted' | 'rejected';
  @Column({ name: 'decided_by', type: 'uuid', nullable: true }) decidedBy: string | null;
  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true }) decidedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('classifications')
export class ClassificationRow {
  @PrimaryColumn() code: string;
  @Column() level: 'segment' | 'family' | 'class' | 'commodity';
  @Column({ name: 'title_ar' }) titleAr: string;
  @Column({ name: 'title_en', type: 'text', nullable: true }) titleEn: string | null;
  @Index() @Column({ name: 'title_norm' }) titleNorm: string;
}

@Entity('index_series')
export class IndexSeriesRow {
  @PrimaryColumn() code: string;
  @Column() name: string;
  @Column({ name: 'source_label' }) sourceLabel: string;
  /** UNSPSC segments this series deflates; empty = general fallback. */
  @Column({ type: 'text', array: true, default: '{}' }) segments: string[];
}

@Entity('index_points')
@Unique(['seriesCode', 'period'])
export class IndexPointRow {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'series_code' }) seriesCode: string;
  @Column({ type: 'date' }) period: string;
  @Column({ ...numeric }) value: number;
}

export const ALL_ENTITIES = [
  SourceRow, UserRow, RawPayloadRow, ContractRow, ProductRow, ObservationRow, SuggestionRow,
  ClassificationRow, IndexSeriesRow, IndexPointRow,
];
