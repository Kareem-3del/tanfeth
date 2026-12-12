import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';

import { AdminService } from './modules/admin/admin.service';
import { AssistantService } from './modules/assistant/assistant.service';
import { CurrentUser, Public, Roles } from './modules/auth/auth.guard';
import type { Principal } from './modules/auth/principal';
import { ReviewService } from './modules/catalog/application/review.service';
import { IngestService } from './modules/ingest/application/ingest.service';
import { InsightsService } from './modules/pricing/application/insights.service';
import { PipelineService } from './modules/pricing/application/pipeline.service';
import { PricingService, type EstimateInput } from './modules/pricing/application/pricing.service';
import type { OfferInput } from './modules/pricing/domain/legal';
import { REGIONS } from './shared/domain/regions';
import { UNIT_LABELS } from './shared/domain/units';

/** Tanfeeth deployments push here with their source key (not a user token). */
@Controller('ingest')
export class IngestController {
  constructor(private readonly ingest: IngestService) {}

  @Public()
  @Post('contracts')
  @HttpCode(200)
  async contracts(@Headers('authorization') auth: string | undefined, @Body() body: unknown) {
    const source = await this.ingest.authenticate(auth);
    return this.ingest.ingest(source, body);
  }
}

/**
 * Tanfeeth deployments price a bill of quantities with their source key (server to server). Only the
 * figures leave: the matched product, the price band, the basis and how much evidence stands behind
 * it — never the comparables or offers, which carry other entities' names.
 */
@Controller('query')
export class QueryController {
  constructor(private readonly ingest: IngestService, private readonly pricing: PricingService) {}

  @Public()
  @Post('estimate')
  @HttpCode(200)
  async estimate(@Headers('authorization') auth: string | undefined, @Body() b: EstimateInput) {
    await this.ingest.authenticate(auth);
    const r = await this.pricing.estimate(b);
    return {
      date: r.date, region: r.region, regionName: r.regionName, reserve: r.reserve, totals: r.totals, range: r.range, estimateClass: r.estimateClass,
      lines: r.lines.map((l) => ({
        product: l.product, matchScore: l.matchScore,
        basis: l.forecast?.basis ?? 'none', confidence: l.forecast?.confidence ?? null,
        unitPrice: l.forecast?.unitPrice ?? null, estimate: l.forecast?.estimate ?? null,
        evidence: l.forecast?.evidence ? { observations: l.forecast.evidence.observations, contracts: l.forecast.evidence.contracts, newest: l.forecast.evidence.newest } : null,
      })),
    };
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly admin: AdminService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() b: { email: string; password: string }) {
    return this.admin.login(b?.email, b?.password);
  }

  @Get('me')
  me(@CurrentUser() p: Principal) {
    return this.admin.me(p.userId);
  }
}

@Controller()
export class PricingController {
  constructor(private readonly pricing: PricingService, private readonly assistant: AssistantService, private readonly pipeline: PipelineService, private readonly insights: InsightsService) {}

  @Get('insights')
  insightsSummary() {
    return this.insights.summary();
  }

  @Get('pipeline')
  pipelineSummary() {
    return this.pipeline.summary();
  }

  @Get('pipeline/contracts/:id')
  pipelineTrace(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() p: Principal) {
    return this.pipeline.trace(id, p);
  }

  @Get('meta')
  meta() {
    return { regions: REGIONS.map((r) => ({ code: r.code, name: r.name })), units: UNIT_LABELS };
  }

  @Get('overview')
  overview() {
    return this.pricing.overview();
  }

  @Get('sectors')
  sectors() {
    return this.pricing.sectors();
  }

  @Get('products')
  products(@Query('q') q = '', @Query('limit') limit = '30', @Query('offset') offset = '0', @Query('paged') paged = '') {
    const l = Math.min(100, Number(limit) || 30);
    const o = Math.max(0, Number(offset) || 0);
    return paged === '1' ? this.pricing.searchProductsPage(q, l, o) : this.pricing.searchProducts(q, l, o);
  }

  @Get('products/:id')
  product(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() p: Principal) {
    return this.pricing.product(id, p);
  }

  @Post('estimate/regions')
  @HttpCode(200)
  estimateRegions(@Body() b: EstimateInput) {
    return this.pricing.estimateByRegion(b);
  }

  @Post('estimate')
  @HttpCode(200)
  estimate(@Body() b: EstimateInput) {
    return this.pricing.estimate(b);
  }

  /** تقرير دراسة الأسعار — the replicable price study behind one item's estimate. */
  @Get('products/:id/study')
  study(
    @Param('id', ParseUUIDPipe) id: string, @CurrentUser() p: Principal,
    @Query('quantity') quantity?: string, @Query('region') region?: string, @Query('date') date?: string,
    @Query('bidders') bidders?: string, @Query('deliveryMonths') deliveryMonths?: string, @Query('reserveRate') reserveRate?: string,
  ) {
    const num = (v?: string) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    return this.pricing.priceStudy(id, {
      quantity: num(quantity), region: region || null, date: date || null, bidders: num(bidders), deliveryMonths: num(deliveryMonths), reserveRate: num(reserveRate),
    }, p);
  }

  /** Financial-opening checks: abnormally low, ceiling/negotiation, arithmetic gaps, bid-rigging screens. */
  @Post('checks/offers')
  @HttpCode(200)
  checkOffers(@Body() b: { date?: string; estimateTotal?: number; allocation?: number; reserveRate?: number; marketP50?: number; marketP90?: number; offers: OfferInput[] }) {
    return this.pricing.checkTenderOffers(b);
  }

  /** Backtest: how close the platform's forecasts came to real awards, vs the entities' own estimates. */
  @Get('accuracy')
  accuracy() {
    return this.pricing.accuracy();
  }

  @Post('ask')
  @HttpCode(200)
  ask(@Body() b: { question: string }) {
    return this.assistant.ask(b?.question);
  }
}

@Controller('review')
@Roles('admin', 'analyst')
export class ReviewController {
  constructor(private readonly review: ReviewService) {}

  @Get()
  list(@Query('type') type?: string) {
    return this.review.list(type || undefined);
  }

  @Post(':id/:decision')
  @HttpCode(204)
  async decide(@Param('id', ParseUUIDPipe) id: string, @Param('decision') d: string, @CurrentUser() p: Principal) {
    await this.review.decide(id, d === 'accept' ? 'accept' : 'reject', p.userId);
  }

  @Patch('observations/:id')
  @HttpCode(204)
  async exclude(@Param('id', ParseUUIDPipe) id: string, @Body() b: { excluded: boolean }) {
    await this.review.setExcluded(id, !!b?.excluded);
  }

  @Post('products/:id/merge-into/:target')
  @HttpCode(204)
  async merge(@Param('id', ParseUUIDPipe) id: string, @Param('target', ParseUUIDPipe) target: string) {
    await this.review.merge(id, target);
  }
}

@Controller('admin')
@Roles('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('sources') sources() { return this.admin.listSources(); }
  @Post('sources') createSource(@Body() b: { name: string; city?: string; demo?: boolean }) { return this.admin.createSource(b?.name, b?.city ?? null, b?.demo === true); }
  @Post('sources/:id/rotate-key') rotate(@Param('id', ParseUUIDPipe) id: string) { return this.admin.rotateSourceKey(id); }
  @Patch('sources/:id') @HttpCode(204) async active(@Param('id', ParseUUIDPipe) id: string, @Body() b: { active: boolean }) { await this.admin.setSourceActive(id, !!b?.active); }
  @Get('users') users() { return this.admin.listUsers(); }
  @Post('users') createUser(@Body() b: Parameters<AdminService['createUser']>[0]) { return this.admin.createUser(b); }
  @Get('indices') series() { return this.admin.listSeries(); }
  @Post('indices') importSeries(@Body() b: Parameters<AdminService['importSeries']>[0]) { return this.admin.importSeries(b); }
  @Post('classifications') importClassifications(@Body() b: { csv: string }) { return this.admin.importClassifications(b?.csv); }
}
