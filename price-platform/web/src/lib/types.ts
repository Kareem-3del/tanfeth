export type Kind = 'contract' | 'offer' | 'estimate';
export type Confidence = 'high' | 'medium' | 'low';

export interface Forecast {
  basis: 'product' | 'similar' | 'none';
  confidence: Confidence;
  unitPrice: { p10: number; p50: number; p90: number } | null;
  uncalibrated: { p10: number; p90: number } | null;
  calibration: { delta: number; n: number; scope: 'segment' | 'global'; coverageBefore: number | null } | null;
  offers: { typical: number; high: number } | null;
  components: { base: number; kind: number; time: number; region: number; quantity: number; bidders: number } | null;
  timeSource: 'bid_index' | 'index' | 'trend' | 'mixed';
  indexSeries: string | null;
  pricingDate: string;
  competition: { assumedBidders: number; typical: number; singleBidUnitPrice: number | null } | null;
  evidence: { observations: number; contracts: number; deals: number; effective: number; newest: string | null; screened: number };
  rules: { minimumDeals: number; minimumMet: boolean; cv: number | null; mean: number | null; meanShown: boolean; agedShare: number } | null;
  position: { proposed: number; percentile: number; zone: 'below_p10' | 'inside' | 'above_p90' } | null;
  comparables: Array<{
    id: string; kind: Kind; awarded: boolean; originalPrice: number; adjustedPrice: number; weight: number; date: string;
    regionName: string | null; ageYears: number; screened: boolean; leak: boolean; bidders: number | null;
  }>;
  similarProducts: Array<{ id: string; name: string; similarity: number }>;
  estimate: { unitPrice: number; quantity: number; subtotal: number; vatRate: number; vat: number; reserveRate: number; reserve: number; total: number } | null;
}

export type Regime = '1440' | '1448';
export interface ReservePolicy { regime: Regime; rate: number; kind: 'statutory' | 'policy' | 'pending_regulation'; basis: string }
export interface EstimateClassInfo {
  class: 1 | 2 | 3 | 4 | 5; inferred: boolean; label: string;
  accuracy: { low: [number, number]; high: [number, number] };
  contingency: { rates: [number, number | null]; low: number; high: number | null };
}

export interface SectorIndex {
  segment: string; name: string; points: Array<{ quarter: string; index: number; n: number }>;
  yoy: number | null; annualTrend: number; observations: number; products: number;
}

export interface Overview {
  counts: { sources: number; demo_sources: number; contracts: number; products: number; observations: number; open_reviews: number; contract_value: number };
  usable: { total: number; byKind: Record<Kind, number> };
  market: { annualTrend: number; trendEvidence: number; offerPremium: number; estimateGap: number; quantityElasticity: number; biddersElasticity: number; singleBidPremium: number; typicalBidders: number; regions: Array<{ code: string; name: string; factor: number; evidence: number }> };
  movers: SectorIndex[];
  recentContracts: Array<{ id: string; title: string; region: string | null; value: number | null; receivedAt: string; biddersCount: number }>;
}

export interface ProductRow {
  id: string; name: string; unit: string | null; unitLabel: string | null; classificationCode: string | null;
  segment: string | null; segmentName: string | null; observations: number; contracts: number; lastSeen: string | null; medianContract: number | null;
}

export interface ProductDetail {
  product: { id: string; name: string; unit: string | null; unitLabel: string | null; classificationCode: string | null; segment: string | null; segmentName: string | null; familyName: string | null; classificationName: string | null; createdBy: string };
  observations: Array<{ id: string; kind: Kind; awarded: boolean; unitPrice: number | null; quantity: number | null; unitRaw: string | null; observedOn: string; regionName: string | null; flags: string[]; excluded: boolean; reviewed: boolean; descriptionRaw: string; contractTitle: string | null; partyName: string | null; ownEntity: boolean }>;
  years: Array<{ year: number; contract: number | null; offer: number | null; estimate: number | null; n: number }>;
  regions: Array<{ code: string; name: string | null; median: number | null; n: number; factor: number | null }>;
  cities: Array<{ city: string; region: string | null; median: number | null; n: number }>;
  margins: { offerPremium: number | null; estimateGap: number | null; offerSpread: number | null; deals: number; sector: { offerPremium: number; estimateGap: number } };
  sector: {
    segment: string | null; annualTrend: number; trendEvidence: number; quantityElasticity: number; quantityEvidence: number;
    biddersElasticity: number; singleBidPremium: number; typicalBidders: number; ownWeight: { trend: number; quantity: number; offerGap: number };
  };
  forecast: Forecast;
}

export interface EstimateResult {
  date: string; region: string | null; regionName: string | null;
  regime: Regime;
  reserve: ReservePolicy;
  assumptions: { expectedBidders: number | null; deliveryMonths: number | null };
  lines: Array<{ input: { productId?: string; description?: string; unit?: string; quantity?: number | null; proposedUnitPrice?: number | null }; product: { id: string; name: string; unitLabel: string | null } | null; matchScore: number | null; forecast: Forecast | null }>;
  totals: { subtotal: number; vat: number; reserve: number; total: number; priced: number; lines: number };
  range: { subtotalP10: number; subtotalP90: number };
  proposed: { lines: number; subtotal: number; forecastSubtotal: number; ratio: number | null; belowP10: number; aboveP90: number } | null;
  estimateClass: EstimateClassInfo;
}

export interface Metrics { n: number; medianAbsLog: number | null; mdape: number | null; within10: number | null; within20: number | null; bias: number | null }
export interface BacktestReport {
  cases: number; forecasted: number; noForecastShare: number | null; fromDate: string | null; toDate: string | null;
  model: Metrics; naive: Metrics; entity: Metrics;
  paired: { n: number; model: Metrics; entity: Metrics; modelCloser: number | null; test: { n: number; z: number; p: number } | null };
  coverage: { raw: number | null; calibrated: number | null; n: number };
  pinball: number | null;
  bySegment: Array<{ segment: string; name: string; n: number; model: Metrics; entity: Metrics; coverage: number | null }>;
}
export interface Accuracy {
  ranAt: string | null; durationMs: number | null;
  report: BacktestReport | null;
  real: Omit<BacktestReport, 'bySegment'> & { bySegment: BacktestReport['bySegment'] } | null;
  bySource: Array<{ sourceId: string; name: string; demo: boolean; cases: number; forecasted: number; model: Metrics; naive: Metrics; entity: Metrics; paired: BacktestReport['paired']; coverage: BacktestReport['coverage'] }>;
  calibration: Forecast['calibration'];
  timeChoice: Array<{ segment: string; n: number; standard: number | null; bidIndex: number | null; chosen: 'bid_index' | 'standard' }>;
  pooling: { trend: number | null; quantity: number | null; offerGap: number | null; region: number | null };
  market: { quantityElasticity: number; biddersElasticity: number; singleBidPremium: number; typicalBidders: number; biddersEvidence: number; estimateGap: number; estimateEvidence: number };
}

export interface PriceStudy {
  generatedAt: string;
  preparedBy: { name: string; email: string } | null;
  item: { id: string; name: string; unit: string | null; unitLabel: string | null; classificationCode: string | null; classificationName: string | null; segment: string | null; segmentName: string | null };
  request: { quantity: number | null; region: string | null; regionName: string | null; date: string; bidders: number | null; deliveryMonths: number | null; pricingDate: string };
  regime: Regime;
  reserve: ReservePolicy;
  bases: Record<'previous_contracts' | 'market_prices' | 'entity_estimate', string>;
  method: {
    statistic: string; why: string;
    weights: Record<string, number>;
    adjustments: Forecast['components'];
    timeSource: Forecast['timeSource']; indexSeries: string | null;
    sector: { annualTrend: number; quantityElasticity: number; biddersElasticity: number; singleBidPremium: number; offerPremium: number; logSpread: number };
  };
  result: Pick<Forecast, 'basis' | 'confidence' | 'unitPrice' | 'uncalibrated' | 'calibration' | 'competition' | 'rules' | 'evidence' | 'estimate' | 'similarProducts'>;
  series: Array<{
    id: string; date: string; kind: Kind; awarded: boolean; basis: 'previous_contracts' | 'market_prices' | 'entity_estimate';
    region: string | null; quantity: number | null; unitRaw: string | null; bidders: number | null; unitPrice: number | null;
    adjustedPrice: number | null; weight: number | null; included: boolean; reason: string | null; screened: boolean;
    reference: string | null; party: string | null;
  }>;
  approval: { approvedBy: string | null; approvedAt: string | null };
}

export interface OfferCheckResult {
  regime: Regime; reserve: ReservePolicy; best: string | null; negotiate: boolean; ceiling: number | null;
  offers: Array<{ id: string; total: number; ratioToEstimate: number | null; flags: string[] }>;
  screens: { bids: number; cv: number | null; diffp: number | null; rd: number | null; skew: number | null; kurt: number | null };
}

export interface HistogramData { bins: Array<{ from: number; to: number; n: number }>; below: number; above: number; total: number; median: number | null }

export interface Insights {
  regionMap: RegionDetail[];
  cityMap: Array<{ city: string; region: string | null; contracts: number; observations: number }>;
  monthly: Array<{ month: string; contracts: number; value: number; estimate: number; bidders: number | null }>;
  observationsByQuarter: Array<{ quarter: string; contract: number; offer: number; estimate: number }>;
  regions: Array<{ code: string; name: string; contracts: number; value: number; bidders: number | null }>;
  bidders: Array<{ bidders: number; contracts: number }>;
  awardVsEstimate: HistogramData;
  offerPremium: HistogramData;
  sectorSpend: { total: number; top: Array<{ segment: string; name: string; value: number; lines: number }>; other: number };
  topProducts: Array<{ id: string; name: string; unitLabel: string | null; observations: number; contracts: number; median: number | null; lastSeen: string }>;
  freshness: Partial<Record<'h0' | 'h1' | 'h2' | 'h3' | 'h4', number>>;
  coverage: { products: number; classified: number; well_evidenced: number; lines: number; usable: number; linked: number };
  review: { totals: { open: number; accepted: number; rejected: number; ai: number; rule: number }; weekly: Array<{ week: string; status: string; n: number }> };
}

export interface RegionDetail {
  code: string; name: string; contracts: number; value: number; bidders: number | null; observations: number;
  factor: number | null; factorEvidence: number; trend: number | null; trendPairs: number;
}
