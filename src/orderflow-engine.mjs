// 开盘见（KaiPanJian）A 股订单流 Web 基础引擎（纯 ES2020，零外部依赖，确定性计算）
// 支持单日与多日连续（1日/3日/5日/10日/20日宏观）足迹解剖、分时 3 秒大单球与 20 日宏观快速水合：
//  - 客观足迹解剖（等时/等价/等量重构、自适应步长、3:1 斜对角/水平失衡、跨日未破堆积带、极端比率防伪、涨跌停封板锁定）
//  - 吸收平衡区、因果连续扫单、大单脉冲气泡、因果趋势段着色、窗口筹码成本结构与 70% 市场轮廓价值区（SVP / VAH / POC / VAL）
//  - 分时 + 3 秒大单球基础引擎（241 槽零午休分时、30 秒因果自适应主买 B / 主卖 S 大单球、均价偏离与价值区定位）
//  - 20 日宏观快速水合引擎 analyzeOrderFlowMacro（15m -> 30m/60m 无损聚合 + 除权前复权 20d Split VP，<4ms）

export const TIMELINE_BALL_BASE_PARAMS = Object.freeze({
  bucketWindowSec: 30,
  minPurity: 0.65,
  calibrationLookbackDays: 5,
  targetBallsPerDay: 20,
  minAbsAmountCny: 100_000,
  maxDisplayBalls: 28,
});

export const VP20_CUE_PARAMS = Object.freeze({
  proximityTolerancePct: 1.0,
  tightTolerancePct: 0.5,
  minFlowDeltaRatio: 0.08,
  minVaWidthPct: 0.8,
});

export const DEFAULT_ORDERFLOW_CONFIG = Object.freeze({
  chartMode: 'time',               // 'time' | 'range' | 'volume' | 'timeline_balls'
  periodMinutes: 15,               // 等时图周期: 5 | 10 | 15 | 30 | 60
  rangeTicks: 4,                   // 等价图跳数（乘以 priceStep）
  volumeThresholdHands: 'auto',    // 等量图手数阈值或 'auto'
  stepFactor: 'auto',              // 'auto' 或显式价位步长（如 0.01, 0.02, 0.05, 0.10, 1.00）
  tickSize: 0.01,                  // 最小变动价位（股票 0.01，ETF 0.001）
  imbalanceMode: 'diagonal',       // 'diagonal' | 'horizontal'
  imbalanceRatio: 3.0,             // 默认：300% (可选 2.5 / 3.0 / 4.0)
  minImbVolume: 'auto',            // 'auto'（max(20, P55_side)）或显式手数
  minImbVolumePct: 0.55,           // 默认：单侧量能 P55 分位门禁
  stackCount: 3,                   // 默认：失衡堆积最小连续档位数
  zoneInvalidationMode: 'close',   // 默认：'close'（收盘打破，默认）| 'extreme'（极值打破）
  smallPrintThreshold: 24,         // 默认：微单（衰竭）比率阈值 >= 24（匹配3秒L1粒度）
  smallPrintNearThreshold: 20,     // 默认：接近微单参考提示阈值
  largePrintThreshold: 0.699,      // 默认：大单（被动墙）比率阈值 <= 0.699
  largePrintIdealThreshold: 0.5,   // 理想大单阈值 < 0.50
  minSmallPrintAdjVolume: 'auto',  // 微单次极值档最小成交量门禁
  minLargePrintVolume: 'auto',     // 大单极值档绝对成交量门禁
  absMinBars: 4,                   // 默认：吸收区最小连续柱数（15m 1交易小时）
  absVolFloor: 0.85,               // 默认：吸收区均量/中位量下限
  absMaxDeltaRatio: 0.15,          // 默认：吸收区单柱 |deltaRatio| 上限
  absNetDeltaRatioCap: 0.10,       // 默认：吸收区整段净 |deltaRatio| 上限
  valueAreaPct: 0.70,              // 日内价值区间占比 70%
  openingRangeMinutes: 15,         // A股开盘区间分钟数（替代期货夜盘高低点）
  excludeClosingWindowAbsorption: true, // 书内 p.57：排除 14:50–15:00 尾盘吸收
  includeAuctionInBars: false,     // 默认不将 09:15–09:25 集合竞价混入连续竞价足迹柱
  cvdMode: 'daily',                // 多日 CVD 口径: 'daily'（每日开盘归零，书内 p.29 默认）| 'continuous'（多日连续）
  svpScope: 'latest_day',          // 右侧 SVP 范围: 'latest_day' | 'visible' | 'merged'
  carryOverStackedZones: true,     // 昨日未破堆积带延续至次日
  maxCarryOverSessions: 4,         // 最多跨日延续前 4 个交易日堆积带
  minOpportunityScore: 58,         // 默认：Layer B 最低置信分（0–96）
  maxDailyOpportunities: 6,        // 单交易日机会卡上限护栏（按日独立计费）
  decisionFactorWeights: Object.freeze({
    delta_cvd: 25,
    imbalance_stack: 25,
    poc_migration: 25,
    vwap_va: 25,
  }),                              // 基础版透明等权四因子（25/25/25/25）
  lastBarForming: null,            // null=按 quote/session 判定，true/false 显式覆写
  bigOrderThresholdCny: 'auto',    // 大单痕迹人民币阈值: 'auto' | 300000 | 500000 | 1000000 | 3000000 | 5000000
  bigOrderBurstWindowSec: 15,      // 大单突发簇同柱同价同向合并时间窗（秒）
  maxAutoRows: null,               // 可选：按容器高度限制 auto 步长最大行数
  // Web Base 分时 + 3S 大单球配置（30s固定时间桶、purity>=0.65、因果目标20球、底限10万、上限28球）
  timelineBallBucketSec: 30,
  timelineBallMinPurity: 0.65,
  timelineBallTargetPerDay: 20,
  timelineBallMinAmountCny: 100_000,
  timelineBallMaxDisplay: 28,

  timelinePriorDays30sBuckets: null,
  priorContext: null,
  // V4 算法 #1：严格因果订单流趋势段变色（支持 15m/5m/30m/等价等量自动切换）
  trendColoringEnabled: true,
  trendPreset: 'auto',             // 'auto' | '15m' | '5m' | '30m' | 'range_volume'
  trendDeltaEmaSpan: 3,
  trendCvdSlopeWindow: 3,
  trendScoreAlpha: 0.75,
  trendFeatureWeights: Object.freeze({
    deltaEma: 0.35,
    cvdSlope: 0.35,
    vwapPoc: 0.15,
    imbalanceStack: 0.15,
  }),
  trendEnterBullScore: 26,
  trendExitBullScore: -4,
  trendEnterBearScore: -26,
  trendExitBearScore: 4,
  trendMinHoldBars: 3,
  trendShockMultiplier: 1.85,
  trendBoundaryMode: 'carry',
  trendOvernightGapResetPct: 1.5,
  // V4 算法 #2：严格因果波动率+流动性自适应连续扫单（默认 institutional_strict 预设）
  sweepPreset: 'institutional_strict', // 'institutional_strict' | 'active' | 'active_radar' | 'fast_burst_10s'
  sweepWindowMs: 15000,
  sweepMinLevels: 4,
  sweepMinMoveBps: 12,
  sweepMinPriorRangeFrac: 0.16,
  sweepMinPurity: 0.80,
  sweepMinProgressRatio: 0.65,
  sweepMinAbsAmountCny: 500000,
  sweepP95TickAmtMult: 5.0,
  sweepAdvFractionBps: 10,
  sweepCooldownMs: 15000,
  sweepExhaustionVwapStd: 1.5,
});

export const ORDERFLOW_TREND_PRESETS = Object.freeze({
  '15m': Object.freeze({
    deltaEmaSpan: 3,
    cvdSlopeWindow: 3,
    scoreAlpha: 0.75,
    weights: Object.freeze({ deltaEma: 0.35, cvdSlope: 0.35, vwapPoc: 0.15, imbalanceStack: 0.15 }),
    enterBullScore: 26,
    exitBullScore: -4,
    enterBearScore: -26,
    exitBearScore: 4,
    minHoldBars: 3,
    shockMultiplier: 1.85,
    boundaryMode: 'carry',
    overnightGapResetPct: 1.5,
  }),
  '5m': Object.freeze({
    deltaEmaSpan: 8,
    cvdSlopeWindow: 8,
    scoreAlpha: 0.40,
    weights: Object.freeze({ deltaEma: 0.30, cvdSlope: 0.30, vwapPoc: 0.25, imbalanceStack: 0.15 }),
    enterBullScore: 22,
    exitBullScore: -6,
    enterBearScore: -22,
    exitBearScore: 6,
    minHoldBars: 6,
    shockMultiplier: 1.90,
    boundaryMode: 'carry',
    overnightGapResetPct: 1.5,
  }),
  '1m_timeline': Object.freeze({
    deltaEmaSpan: 15,
    cvdSlopeWindow: 20,
    scoreAlpha: 0.35,
    weights: Object.freeze({ deltaEma: 0.35, cvdSlope: 0.35, vwapPoc: 0.30, imbalanceStack: 0 }),
    enterBullScore: 24,
    exitBullScore: -6,
    enterBearScore: -24,
    exitBearScore: 6,
    minHoldBars: 10,
    shockMultiplier: 1.95,
    boundaryMode: 'carry',
    overnightGapResetPct: 1.5,
  }),
  '30m': Object.freeze({
    deltaEmaSpan: 2,
    cvdSlopeWindow: 2,
    scoreAlpha: 0.80,
    weights: Object.freeze({ deltaEma: 0.35, cvdSlope: 0.35, vwapPoc: 0.15, imbalanceStack: 0.15 }),
    enterBullScore: 24,
    exitBullScore: -4,
    enterBearScore: -24,
    exitBearScore: 4,
    minHoldBars: 2,
    shockMultiplier: 1.85,
    boundaryMode: 'carry',
    overnightGapResetPct: 1.5,
  }),
  range_volume: Object.freeze({
    deltaEmaSpan: 4,
    cvdSlopeWindow: 4,
    scoreAlpha: 0.65,
    weights: Object.freeze({ deltaEma: 0.35, cvdSlope: 0.35, vwapPoc: 0.15, imbalanceStack: 0.15 }),
    enterBullScore: 24,
    exitBullScore: -4,
    enterBearScore: -24,
    exitBearScore: 4,
    minHoldBars: 3,
    shockMultiplier: 1.85,
    boundaryMode: 'carry',
    overnightGapResetPct: 1.5,
  }),
});

export const ORDERFLOW_SWEEP_PRESETS = Object.freeze({
  institutional_strict: Object.freeze({
    windowMs: 15000,
    minLevels: 4,
    minMoveBps: 12,
    minPriorRangeFrac: 0.16,
    minPurity: 0.80,
    minProgressRatio: 0.65,
    minAbsAmountCny: 500000,
    p95TickAmtMult: 5.0,
    advFractionBps: 10,
    cooldownMs: 15000,
    exhaustionVwapStd: 1.5,
  }),
  active: Object.freeze({
    windowMs: 15000,
    minLevels: 4,
    minMoveBps: 12,
    minPriorRangeFrac: 0.12,
    minPurity: 0.80,
    minProgressRatio: 0.65,
    minAbsAmountCny: 300000,
    p95TickAmtMult: 3.5,
    advFractionBps: 6,
    cooldownMs: 15000,
    exhaustionVwapStd: 1.5,
  }),
  active_radar: Object.freeze({
    windowMs: 15000,
    minLevels: 4,
    minMoveBps: 12,
    minPriorRangeFrac: 0.12,
    minPurity: 0.80,
    minProgressRatio: 0.65,
    minAbsAmountCny: 300000,
    p95TickAmtMult: 3.5,
    advFractionBps: 6,
    cooldownMs: 15000,
    exhaustionVwapStd: 1.5,
  }),
  fast_burst_10s: Object.freeze({
    windowMs: 10000,
    minLevels: 4,
    minMoveBps: 12,
    minPriorRangeFrac: 0.12,
    minPurity: 0.80,
    minProgressRatio: 0.65,
    minAbsAmountCny: 300000,
    p95TickAmtMult: 3.5,
    advFractionBps: 6,
    cooldownMs: 10000,
    exhaustionVwapStd: 1.5,
  }),
});

const TREND_REGIME_LABELS = Object.freeze({
  bull_trend: '上升段',
  bear_trend: '下跌/派发段',
  neutral: '多空过渡',
});

const SWEEP_TAG_LABELS_INTERNAL = Object.freeze({
  breakout_sweep: '扫盘突破',
  exhaustion_sweep: '高位衰竭扫单·防回撤',
  resistance_sell_sweep: '阻力区扫盘派发',
  support_sell_sweep: '跌破扫盘',
  normal_sweep: '连续扫单',
});

const CLEAN_STEPS_BASE = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
const DIMINISHING_WEIGHTS = [1.0, 0.78, 0.55, 0.35, 0.2, 0.15];

const SEC_AUCTION_START = 9 * 3600 + 15 * 60;      // 09:15:00
const SEC_MORNING_OPEN = 9 * 3600 + 30 * 60;       // 09:30:00
const SEC_MORNING_CLOSE = 11 * 3600 + 30 * 60;     // 11:30:00
const SEC_AFTERNOON_OPEN = 13 * 3600;              // 13:00:00
const SEC_CLOSING_ABS_START = 14 * 3600 + 45 * 60; // 14:45:00
const SEC_CLOSING_WINDOW = 14 * 3600 + 50 * 60;    // 14:50:00
const SEC_CLOSE_AUCTION = 14 * 3600 + 57 * 60;     // 14:57:00
const SEC_DAY_CLOSE = 15 * 3600;                   // 15:00:00
const SEC_AFTER_HOURS_CUTOFF = 15 * 3600 + 10;     // 15:00:10
const SEC_INCOMPLETE_CUTOFF = 14 * 3600 + 30 * 60; // 14:30:00

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function roundN(value, decimals = 2) {
  if (!Number.isFinite(value)) return null;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function round2(value) {
  return roundN(value, 2);
}

function priceDecimals(tickSize) {
  if (!Number.isFinite(tickSize) || tickSize <= 0) return 2;
  if (tickSize < 0.001) return 4;
  if (tickSize < 0.01) return 3;
  return 2;
}

function fmtPrice(p, dec) {
  return Number.isFinite(p) ? p.toFixed(dec) : '--';
}

function shortDateOf(tradeDate) {
  const s = String(tradeDate || '');
  return s.length >= 10 ? s.slice(5, 10) : s;
}

function quantile(sortedAsc, q) {
  if (!sortedAsc.length) return 0;
  if (sortedAsc.length === 1) return sortedAsc[0];
  const pos = (sortedAsc.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedAsc[lo];
  return sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (pos - lo);
}

function medianOf(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return quantile(sorted, 0.5);
}

function parsePeriodMinutes(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.max(1, Math.min(120, Math.round(raw)));
  }
  const str = String(raw || '').trim().toLowerCase();
  const match = str.match(/(\d+)/);
  if (match) {
    const n = Number(match[1]);
    if (Number.isFinite(n) && n > 0) return Math.max(1, Math.min(120, Math.round(n)));
  }
  return 15;
}

function pad2(n) {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

function formatSecToTime(sec, withSeconds = true) {
  if (!Number.isFinite(sec)) return '';
  const clamped = Math.max(0, Math.min(86399, Math.floor(sec)));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return withSeconds ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(h)}:${pad2(m)}`;
}

function tradeDateSecToEpochMs(tradeDate, secOfDay) {
  const m = String(tradeDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m || !Number.isFinite(secOfDay)) return null;
  const utcDayMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 8 * 3600 * 1000;
  return utcDayMs + Math.floor(secOfDay) * 1000;
}

function parseTimeToSec(timeStr, timestampMs) {
  if (typeof timeStr === 'string' && timeStr.trim()) {
    const cleaned = timeStr.trim();
    const match = cleaned.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      const s = match[3] != null ? Number(match[3]) : 0;
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59 && s >= 0 && s <= 59) {
        return h * 3600 + m * 60 + s;
      }
    }
  }
  if (Number.isFinite(timestampMs) && timestampMs > 0) {
    const ms = timestampMs > 1e12 ? timestampMs : timestampMs * 1000;
    const cstSec = Math.floor((ms + 8 * 3600 * 1000) / 1000) % 86400;
    return cstSec >= 0 ? cstSec : cstSec + 86400;
  }
  return null;
}

// 解码订单流标准逐笔、compact=1 五元组及 resolution=macro 压缩载荷（浏览器与 Node.js 通用）
export function decodeOrderFlowTicksResponse(rawPayload) {
  const data = rawPayload?.data && typeof rawPayload.data === 'object' ? rawPayload.data : rawPayload;
  if (!data || typeof data !== 'object') {
    return { resolution: 'ticks', ticks: [], sessions: [], quote: null, keyLevels: null, availableDates: [], macroData: null, meta: null };
  }

  const lotSize = Number.isFinite(Number(data.lotSize)) && Number(data.lotSize) > 0 ? Number(data.lotSize) : 100;
  const tickSize = Number.isFinite(Number(data.tickSize)) && Number(data.tickSize) > 0 ? Number(data.tickSize) : 0.01;
  const decimals = priceDecimals(tickSize);
  const sessions = Array.isArray(data.sessions) ? data.sessions.map((s, idx) => ({
    sessionIdx: Number.isInteger(s.sessionIdx) ? s.sessionIdx : idx,
    tradeDate: String(s.tradeDate || ''),
    preClose: Number.isFinite(Number(s.preClose)) ? Number(s.preClose) : null,
    open: Number.isFinite(Number(s.open)) ? Number(s.open) : null,
    high: Number.isFinite(Number(s.high)) ? Number(s.high) : null,
    low: Number.isFinite(Number(s.low)) ? Number(s.low) : null,
    close: Number.isFinite(Number(s.close)) ? Number(s.close) : null,
    limitUp: Number.isFinite(Number(s.limitUp)) ? Number(s.limitUp) : null,
    limitDown: Number.isFinite(Number(s.limitDown)) ? Number(s.limitDown) : null,
    volumeShares: Number.isFinite(Number(s.volumeShares)) ? Number(s.volumeShares) : 0,
    tickCount: Number.isFinite(Number(s.tickCount)) ? Math.max(0, Math.round(Number(s.tickCount))) : 0,
    granularity: String(s.granularity || data.granularity || 'tick-l1-3s'),
    directionFidelity: String(s.directionFidelity || data.directionFidelity || 'exchange-side'),
    isFinal: s.isFinal !== false && s.dataMode !== 'live' && s.dataMode !== 'intraday',
    dataMode: String(s.dataMode || (s.isFinal === false ? 'live' : 'closed-final')),
    status: String(s.status || 'ok'),
    sessionPoc: Number.isFinite(Number(s.sessionPoc)) ? Number(s.sessionPoc) : null,
    sessionVah: Number.isFinite(Number(s.sessionVah)) ? Number(s.sessionVah) : null,
    sessionVal: Number.isFinite(Number(s.sessionVal)) ? Number(s.sessionVal) : null,
  })) : [];

  const availableDates = Array.isArray(data.availableDates)
    ? data.availableDates.map(String).filter(Boolean)
    : Array.isArray(data.availableTradeDates)
      ? data.availableTradeDates.map(String).filter(Boolean)
      : [];

  const latestSess = sessions.length ? sessions[sessions.length - 1] : null;
  const quote = {
    code: String(data.code || ''),
    symbol: String(data.symbol || ''),
    name: String(data.name || ''),
    tradeDate: String(data.tradeDate || latestSess?.tradeDate || ''),
    marketTime: String(data.marketTime || ''),
    dataMode: String(data.dataMode || latestSess?.dataMode || ''),
    granularity: String(data.granularity || latestSess?.granularity || ''),
    directionFidelity: String(data.directionFidelity || latestSess?.directionFidelity || 'exchange-side'),
    preClose: Number.isFinite(Number(data.preClose)) ? Number(data.preClose) : (latestSess?.preClose ?? null),
    open: Number.isFinite(Number(data.open)) ? Number(data.open) : (latestSess?.open ?? null),
    limitUp: Number.isFinite(Number(data.limitUp)) ? Number(data.limitUp) : (latestSess?.limitUp ?? null),
    limitDown: Number.isFinite(Number(data.limitDown)) ? Number(data.limitDown) : (latestSess?.limitDown ?? null),
    tickSize,
    lotSize,
    isFinal: data.isFinal ?? (latestSess ? latestSess.isFinal : undefined),
    isDelayedForNonMember: Boolean(data.isDelayedForNonMember),
    delayCutoffAt: data.delayCutoffAt || null,
  };

  // Web Base resolution === 'macro'（20日服务端无损聚合原语，直接交给 analyzeOrderFlowMacro 水合）
  if (data.resolution === 'macro' || Array.isArray(data.macroBars)) {
    return {
      resolution: 'macro',
      ticks: [],
      sessions,
      quote,
      keyLevels: data.keyLevels && typeof data.keyLevels === 'object' ? data.keyLevels : null,
      availableDates,
      macroData: data,
      meta: {
        resolution: 'macro',
        macroSchema: data.macroSchema || 'kpj-orderflow-macro-v1',
        macroPeriodMinutes: Number(data.macroPeriodMinutes) || 15,
        days: Number(data.days) || Math.max(1, Array.isArray(data.dailyLedgers) ? data.dailyLedgers.length : sessions.length),
        requestedTradeDate: data.requestedTradeDate || null,
        isDelayedForNonMember: Boolean(data.isDelayedForNonMember),
        delayCutoffAt: data.delayCutoffAt || null,
        isExDivAdjusted: Boolean(data.isExDivAdjusted),
        exDivDates: Array.isArray(data.exDivDates) ? data.exDivDates.map(String) : [],
        totalTicks: Number(data.totalTicks) || 0,
      },
    };
  }

  const priceScale = Number.isFinite(Number(data.priceScale)) && Number(data.priceScale) > 1 ? Number(data.priceScale) : 1;
  const schema = Array.isArray(data.itemSchema) ? data.itemSchema : null;
  const ticks = [];

  if (Array.isArray(data.compactItems) && data.compactItems.length) {
    const isSessionFirst = !schema || schema[0] === 'sessionIdx';
    const priceIsInt = Boolean(priceScale > 1 && (!schema || schema.includes('priceInt')));
    const hasSeparateSide = Boolean(schema && schema.includes('sideCode'));
    const useSessionCountPartition = !isSessionFirst && sessions.length > 0 && sessions.some(s => s.tickCount > 0);
    let cursorSessIdx = 0;
    let cursorRem = useSessionCountPartition ? (sessions[0]?.tickCount || 0) : 0;

    for (let i = 0; i < data.compactItems.length; i += 1) {
      const row = data.compactItems[i];
      if (!Array.isArray(row) || row.length < 5) continue;
      let sessionIdx = 0;
      let secOfDay = 0;
      let priceRaw = 0;
      let hands = 0;
      let side = 0;
      let isAuction = false;
      let sideInferred = false;

      if (isSessionFirst && !hasSeparateSide) {
        // 标准 5 元组: [sessionIdx, secOfDay, price|priceInt, volumeHands, flags]
        sessionIdx = Number(row[0]) || 0;
        secOfDay = Number(row[1]) || 0;
        priceRaw = Number(row[2]) || 0;
        hands = Number(row[3]) || 0;
        const flags = Number(row[4]) || 0;
        side = (flags & 3) - 1;
        isAuction = (flags & 4) !== 0;
        sideInferred = (flags & 8) !== 0;
      } else {
        // 紧凑 5 元组格式: [secOfDay, priceInt, hands, sideCode, flags] + priceScale（按 sessions[i].tickCount 严格分日）
        if (useSessionCountPartition) {
          while (cursorSessIdx < sessions.length - 1 && cursorRem <= 0) {
            cursorSessIdx += 1;
            cursorRem = sessions[cursorSessIdx]?.tickCount || 0;
          }
          sessionIdx = cursorSessIdx;
          cursorRem -= 1;
        }
        secOfDay = Number(row[0]) || 0;
        priceRaw = Number(row[1]) || 0;
        hands = Number(row[2]) || 0;
        const sc = Number(row[3]);
        side = sc === 1 || sc === -1 || sc === 0 ? sc : (sc === 2 ? 1 : 0);
        const flags = Number(row[4]) || 0;
        isAuction = (flags & 1) !== 0;
        sideInferred = (flags & 2) !== 0;
      }

      const sess = sessions[sessionIdx] || null;
      const tradeDate = sess?.tradeDate || String(data.tradeDate || '');
      const price = roundN(priceIsInt ? priceRaw / priceScale : priceRaw, decimals);
      const volumeHands = Math.max(0, Math.round(hands));
      if (!Number.isFinite(price) || price <= 0 || volumeHands <= 0) continue;

      ticks.push({
        tradeDate,
        sessionIdx,
        time: formatSecToTime(secOfDay, true),
        timestamp: tradeDateSecToEpochMs(tradeDate, secOfDay),
        price,
        volumeHands,
        volumeShares: volumeHands * lotSize,
        side: isAuction ? 0 : side,
        tradeSide: isAuction || side === 0 ? 'neutral' : (side === 1 ? 'buy' : 'sell'),
        isAuction,
        sideInferred: sideInferred || sess?.directionFidelity === 'tick-rule-inferred',
      });
    }
  } else if (Array.isArray(data.items) && data.items.length) {
    const defaultDate = String(data.tradeDate || sessions[sessions.length - 1]?.tradeDate || '');
    for (let i = 0; i < data.items.length; i += 1) {
      const it = data.items[i];
      if (!it || typeof it !== 'object') continue;
      ticks.push({
        ...it,
        tradeDate: String(it.tradeDate || defaultDate),
      });
    }
  } else if (Array.isArray(data.sessions)) {
    // 兼容分 session 内嵌 compactItems 或 items
    for (let si = 0; si < data.sessions.length; si += 1) {
      const s = data.sessions[si];
      const sScale = Number.isFinite(Number(s.priceScale)) && Number(s.priceScale) > 1 ? Number(s.priceScale) : priceScale;
      if (Array.isArray(s.compactItems)) {
        for (const row of s.compactItems) {
          if (!Array.isArray(row) || row.length < 5) continue;
          const secOfDay = Number(row[0]) || 0;
          const priceRaw = Number(row[1]) || 0;
          const volumeHands = Math.max(0, Math.round(Number(row[2]) || 0));
          const sc = Number(row[3]);
          const flags = Number(row[4]) || 0;
          const isAuction = (flags & 1) !== 0 || (flags & 4) !== 0;
          const sideInferred = (flags & 2) !== 0 || (flags & 8) !== 0 || s.directionFidelity === 'tick-rule-inferred';
          const side = isAuction ? 0 : (sc === 1 || sc === -1 || sc === 0 ? sc : (sc === 2 ? 1 : 0));
          const price = roundN(sScale > 1 ? priceRaw / sScale : priceRaw, decimals);
          if (!Number.isFinite(price) || price <= 0 || volumeHands <= 0) continue;
          ticks.push({
            tradeDate: String(s.tradeDate || ''),
            sessionIdx: si,
            time: formatSecToTime(secOfDay, true),
            timestamp: tradeDateSecToEpochMs(s.tradeDate, secOfDay),
            price,
            volumeHands,
            volumeShares: volumeHands * lotSize,
            side,
            tradeSide: side === 1 ? 'buy' : side === -1 ? 'sell' : 'neutral',
            isAuction,
            sideInferred,
          });
        }
      } else if (Array.isArray(s.items)) {
        for (const it of s.items) {
          if (!it || typeof it !== 'object') continue;
          ticks.push({ ...it, tradeDate: String(it.tradeDate || s.tradeDate || ''), sessionIdx: si });
        }
      }
    }
  }

  return {
    resolution: 'ticks',
    ticks,
    sessions,
    quote,
    keyLevels: data.keyLevels && typeof data.keyLevels === 'object' ? data.keyLevels : null,
    availableDates,
    macroData: null,
    meta: {
      resolution: 'ticks',
      days: Number(data.days) || Math.max(1, sessions.length),
      requestedTradeDate: data.requestedTradeDate || null,
      isDelayedForNonMember: Boolean(data.isDelayedForNonMember),
      delayCutoffAt: data.delayCutoffAt || null,
    },
  };
}

function normalizeTick(raw, idx, lotSize = 100, fallbackTradeDate = '', defaultSideInferred = false) {
  if (!raw || typeof raw !== 'object') return null;
  const price = Number(raw.price);
  if (!Number.isFinite(price) || price <= 0) return null;

  let volumeHands = null;
  if (raw.volumeHands != null && Number.isFinite(Number(raw.volumeHands))) {
    volumeHands = Math.max(0, Math.round(Number(raw.volumeHands)));
  } else if (raw.hands != null && Number.isFinite(Number(raw.hands))) {
    volumeHands = Math.max(0, Math.round(Number(raw.hands)));
  } else if (raw.volumeShares != null && Number.isFinite(Number(raw.volumeShares))) {
    volumeHands = Math.max(0, Math.round(Number(raw.volumeShares) / lotSize));
  } else if (raw.volume != null && Number.isFinite(Number(raw.volume))) {
    const v = Number(raw.volume);
    volumeHands = raw.volumeUnit === 'hands' ? Math.max(0, Math.round(v)) : Math.max(0, Math.round(v / lotSize));
  }
  if (!Number.isFinite(volumeHands) || volumeHands <= 0) return null;

  const timestamp = Number.isFinite(Number(raw.timestamp)) ? Number(raw.timestamp) : null;
  const secOfDay = parseTimeToSec(raw.time || raw.tradeTime, timestamp);
  const timeLabel = typeof raw.time === 'string' && /^\d{1,2}:\d{2}/.test(raw.time.trim())
    ? raw.time.trim()
    : (secOfDay != null ? formatSecToTime(secOfDay, true) : '');

  let tradeDate = typeof raw.tradeDate === 'string' && raw.tradeDate.trim()
    ? raw.tradeDate.trim()
    : fallbackTradeDate;
  if (!tradeDate && timestamp != null && timestamp > 1e11) {
    const d = new Date(timestamp + 8 * 3600 * 1000);
    tradeDate = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }

  const isAfterHours = secOfDay != null && secOfDay > SEC_AFTER_HOURS_CUTOFF;
  const isPreOpenTime = secOfDay != null && secOfDay >= SEC_AUCTION_START && secOfDay < SEC_MORNING_OPEN;
  const isCloseAuctionTime = secOfDay != null && secOfDay >= SEC_CLOSE_AUCTION && secOfDay <= SEC_AFTER_HOURS_CUTOFF;
  const isAuction = Boolean(raw.isAuction) || isPreOpenTime || isCloseAuctionTime;

  let side = 0;
  if (!isAuction) {
    if (raw.side === 1 || raw.side === -1 || raw.side === 0) {
      side = raw.side;
    } else if (typeof raw.tradeSide === 'string') {
      const ts = raw.tradeSide.trim().toLowerCase();
      if (ts === 'buy' || ts === 'b' || ts === 'ask') side = 1;
      else if (ts === 'sell' || ts === 's' || ts === 'bid') side = -1;
      else side = 0;
    }
    if (typeof raw.tradeSide === 'string' && ['neutral', 'n', 'm', 'auction'].includes(raw.tradeSide.trim().toLowerCase())) {
      side = 0;
    }
    if (raw.side === 0) side = 0;
  }

  return {
    seq: idx,
    tradeDate: tradeDate || 'session',
    time: timeLabel,
    timestamp,
    secOfDay,
    price,
    volumeHands,
    volumeShares: raw.volumeShares != null ? Math.round(Number(raw.volumeShares)) : volumeHands * lotSize,
    side,
    tradeSide: side === 1 ? 'buy' : side === -1 ? 'sell' : 'neutral',
    isAuction,
    sideInferred: Boolean(raw.sideInferred) || defaultSideInferred,
    isAfterHours,
    isPreOpenAuction: isPreOpenTime || (Boolean(raw.isAuction) && (secOfDay == null || secOfDay < SEC_MORNING_OPEN)),
    isCloseAuction: isCloseAuctionTime || (Boolean(raw.isAuction) && secOfDay != null && secOfDay >= SEC_CLOSE_AUCTION),
  };
}

function getTimeBucketInfo(secOfDay, periodMinutes, tradeDate = '') {
  const prefix = tradeDate ? `${tradeDate}:` : '';
  if (secOfDay == null) {
    return { key: `${prefix}session-0`, session: 'continuous', startSec: SEC_MORNING_OPEN, endSec: SEC_MORNING_OPEN + periodMinutes * 60, label: '09:30' };
  }
  const pSec = periodMinutes * 60;
  if (secOfDay < SEC_MORNING_OPEN) {
    return { key: `${prefix}auction-open`, session: 'auction', startSec: SEC_AUCTION_START, endSec: SEC_MORNING_OPEN, label: '09:25' };
  }
  if (secOfDay <= SEC_MORNING_CLOSE + 59) {
    const rel = Math.max(0, secOfDay - SEC_MORNING_OPEN);
    const maxSlot = Math.max(0, Math.floor((120 - 1) / periodMinutes));
    const slot = Math.min(maxSlot, Math.floor(rel / pSec));
    const startSec = SEC_MORNING_OPEN + slot * pSec;
    const endSec = Math.min(SEC_MORNING_CLOSE, startSec + pSec);
    return { key: `${prefix}am-${slot}`, session: 'morning', startSec, endSec, label: formatSecToTime(startSec, false) };
  }
  const effectiveSec = secOfDay < SEC_AFTERNOON_OPEN ? SEC_AFTERNOON_OPEN : secOfDay;
  const rel = Math.max(0, effectiveSec - SEC_AFTERNOON_OPEN);
  const maxSlot = Math.max(0, Math.floor((120 - 1) / periodMinutes));
  const slot = Math.min(maxSlot, Math.floor(rel / pSec));
  const startSec = SEC_AFTERNOON_OPEN + slot * pSec;
  const endSec = Math.min(SEC_DAY_CLOSE, startSec + pSec);
  return { key: `${prefix}pm-${slot}`, session: 'afternoon', startSec, endSec, label: formatSecToTime(startSec, false) };
}

function pickCleanStepCandidates(tickSize) {
  const ratio = tickSize / 0.01;
  const dec = priceDecimals(tickSize);
  return CLEAN_STEPS_BASE.map(s => roundN(s * ratio, dec)).filter(s => s >= tickSize - 1e-9);
}

// P1-2：动态量能步长（最高支持 8,000 万手 ETF/超级大盘股，按单日成交量中位数 / 18 匹配）
function chooseAutoVolumeThreshold(dayTickGroups, targetBarsPerDay = 18) {
  const dayTotals = dayTickGroups
    .map(g => g.barTicks.reduce((s, t) => s + t.volumeHands, 0))
    .filter(v => v > 0);
  if (!dayTotals.length) return 500;
  const medDayTotal = medianOf(dayTotals);
  const raw = Math.max(20, medDayTotal / Math.max(4, targetBarsPerDay));
  const candidates = [];
  for (let exp = 1; exp <= 7; exp += 1) {
    const base = Math.pow(10, exp);
    for (const m of [1, 1.5, 2, 3, 5, 8]) {
      candidates.push(Math.round(m * base));
    }
  }
  let best = candidates[0];
  let bestDist = Infinity;
  for (const s of candidates) {
    const dist = Math.abs(Math.log(s) - Math.log(raw));
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  }
  return best;
}

// 检测真实行情价位最小步进网格（防止 0.50 步进数据在 range 模式下选到 0.20 造成 42% 空档）
function detectEffectiveTickGrid(allTicks, tickSize) {
  const diffs = [];
  const sampleStep = Math.max(1, Math.floor(allTicks.length / 600));
  for (let i = sampleStep; i < allTicks.length; i += sampleStep) {
    const d = Math.abs(allTicks[i].price - allTicks[i - sampleStep].price);
    if (d > tickSize * 0.5) diffs.push(d);
  }
  if (!diffs.length) return tickSize;
  diffs.sort((a, b) => a - b);
  const p10 = quantile(diffs, 0.10);
  const dec = priceDecimals(tickSize);
  const rounded = roundN(p10, dec);
  // 仅当全部采样价位高度对齐某清晰倍数（如 0.50）时提升网格下限
  const cleanGrid = [0.05, 0.1, 0.2, 0.5, 1.0].map(v => roundN(v * (tickSize / 0.01), dec));
  for (let k = cleanGrid.length - 1; k >= 0; k -= 1) {
    const g = cleanGrid[k];
    if (rounded >= g - 1e-6) {
      let aligned = 0;
      let checked = 0;
      for (let i = 0; i < allTicks.length; i += sampleStep) {
        checked += 1;
        const rem = Math.abs(allTicks[i].price / g - Math.round(allTicks[i].price / g));
        if (rem < 1e-4) aligned += 1;
      }
      if (checked >= 10 && aligned / checked >= 0.96) return g;
    }
  }
  return tickSize;
}

function countRangeBarsForSpan(ticks, span) {
  if (!ticks.length) return 0;
  let count = 1;
  let hi = ticks[0].price;
  let lo = ticks[0].price;
  for (let i = 1; i < ticks.length; i += 1) {
    const p = ticks[i].price;
    const nHi = Math.max(hi, p);
    const nLo = Math.min(lo, p);
    if (nHi - nLo > span + 1e-9) {
      count += 1;
      hi = p;
      lo = p;
    } else {
      hi = nHi;
      lo = nLo;
    }
  }
  return count;
}

function chooseStepFromSpans(spans, sessionSpan, candidates, sessionCount, maxAutoRows = null) {
  const hasCap = Number.isFinite(Number(maxAutoRows)) && Number(maxAutoRows) >= 4;
  const rowCap = hasCap ? Math.max(4, Math.round(Number(maxAutoRows))) : null;
  const maxTypRows = rowCap ? Math.min(15, Math.max(4, Math.round(rowCap * 0.68))) : 15;
  const maxBarRows = rowCap ? Math.min(24, Math.max(5, Math.round(rowCap * 0.90))) : 24;
  const maxTotalRows = rowCap
    ? Math.max(maxBarRows + 2, Math.round(rowCap * (1.05 + 0.55 * Math.max(0, sessionCount - 1))))
    : Math.min(140, 64 + 18 * Math.max(0, sessionCount - 1));
  const sorted = spans.filter(s => s > 1e-9).sort((a, b) => a - b);
  const typSpan = sorted.length ? quantile(sorted, 0.65) : Math.max(candidates[0] * 6, sessionSpan * 0.25);
  const maxSpan = sorted.length ? sorted[sorted.length - 1] : sessionSpan;
  for (const step of candidates) {
    const typRows = typSpan / step + 1;
    const maxRows = maxSpan / step + 1;
    const totalRows = sessionSpan / step + 1;
    if (typRows <= maxTypRows && maxRows <= maxBarRows && totalRows <= maxTotalRows) {
      return step;
    }
  }
  return candidates[candidates.length - 1];
}

function buildRawBarGroupsForDay(ticks, chartMode, periodMinutes, rangeSpan, volumeThreshold, tradeDate) {
  const groups = [];
  if (!ticks.length) return groups;

  if (chartMode === 'time') {
    let current = null;
    for (const tick of ticks) {
      const info = getTimeBucketInfo(tick.secOfDay, periodMinutes, tradeDate);
      if (!current || current.bucketKey !== info.key) {
        current = {
          bucketKey: info.key,
          tradeDate,
          session: info.session,
          startSec: info.startSec,
          endSec: info.endSec,
          label: info.label,
          ticks: [tick],
        };
        groups.push(current);
      } else {
        current.ticks.push(tick);
      }
    }
    return groups;
  }

  if (chartMode === 'range') {
    const span = Math.max(1e-6, rangeSpan);
    let current = null;
    for (const tick of ticks) {
      if (!current) {
        current = { hi: tick.price, lo: tick.price, ticks: [tick] };
        groups.push(current);
      } else {
        const nextHi = Math.max(current.hi, tick.price);
        const nextLo = Math.min(current.lo, tick.price);
        if (nextHi - nextLo > span + 1e-9) {
          current = { hi: tick.price, lo: tick.price, ticks: [tick] };
          groups.push(current);
        } else {
          current.hi = nextHi;
          current.lo = nextLo;
          current.ticks.push(tick);
        }
      }
    }
    return groups.map((g, idx) => {
      const first = g.ticks[0];
      const last = g.ticks[g.ticks.length - 1];
      return {
        bucketKey: `${tradeDate}:range-${idx}`,
        tradeDate,
        session: first.secOfDay != null && first.secOfDay >= SEC_AFTERNOON_OPEN ? 'afternoon' : 'morning',
        startSec: first.secOfDay ?? SEC_MORNING_OPEN,
        endSec: last.secOfDay ?? first.secOfDay ?? SEC_MORNING_OPEN,
        label: first.time ? first.time.slice(0, 5) : `#${idx + 1}`,
        ticks: g.ticks,
      };
    });
  }

  // 'volume' 等量图（书内 p.67：整笔绝不跨柱拆分，且绝不跨日拼柱）
  const threshold = Math.max(1, volumeThreshold);
  let current = null;
  for (const tick of ticks) {
    if (!current) {
      current = { vol: 0, ticks: [] };
      groups.push(current);
    }
    current.ticks.push(tick);
    current.vol += tick.volumeHands;
    if (current.vol >= threshold) current = null;
  }
  return groups.map((g, idx) => {
    const first = g.ticks[0];
    const last = g.ticks[g.ticks.length - 1];
    return {
      bucketKey: `${tradeDate}:vol-${idx}`,
      tradeDate,
      session: first.secOfDay != null && first.secOfDay >= SEC_AFTERNOON_OPEN ? 'afternoon' : 'morning',
      startSec: first.secOfDay ?? SEC_MORNING_OPEN,
      endSec: last.secOfDay ?? first.secOfDay ?? SEC_MORNING_OPEN,
      label: first.time ? first.time.slice(0, 5) : `#${idx + 1}`,
      ticks: g.ticks,
    };
  });
}

function priceToBucketIndex(price, priceStep) {
  return Math.floor((price + priceStep * 1e-6) / priceStep);
}

function bucketIndexToPrice(bucketIdx, priceStep, decimals) {
  return roundN(bucketIdx * priceStep, decimals);
}

function computeVolumeProfile(bucketTotalsMap, priceStep, decimals, valueAreaPct = 0.70) {
  const entries = [];
  let totalVolume = 0;
  let maxBucketVol = 1;
  for (const [bIdx, rec] of bucketTotalsMap.entries()) {
    if (rec.totalVol <= 0) continue;
    totalVolume += rec.totalVol;
    if (rec.totalVol > maxBucketVol) maxBucketVol = rec.totalVol;
    entries.push({
      bucketIdx: bIdx,
      price: bucketIndexToPrice(bIdx, priceStep, decimals),
      bidVol: rec.bidVol,
      askVol: rec.askVol,
      neutralVol: rec.neutralVol,
      totalVol: rec.totalVol,
    });
  }
  if (!entries.length || totalVolume <= 0) return null;
  entries.sort((a, b) => a.bucketIdx - b.bucketIdx);

  let pocIdx = 0;
  for (let i = 1; i < entries.length; i += 1) {
    if (entries[i].totalVol > entries[pocIdx].totalVol) pocIdx = i;
  }

  const targetVol = totalVolume * valueAreaPct;
  let covered = entries[pocIdx].totalVol;
  let lo = pocIdx;
  let hi = pocIdx;

  while (covered < targetVol && (lo > 0 || hi < entries.length - 1)) {
    const up1 = hi + 1 < entries.length ? entries[hi + 1].totalVol : 0;
    const up2 = hi + 2 < entries.length ? entries[hi + 2].totalVol : 0;
    const dn1 = lo - 1 >= 0 ? entries[lo - 1].totalVol : 0;
    const dn2 = lo - 2 >= 0 ? entries[lo - 2].totalVol : 0;
    const upSum = up1 + up2;
    const dnSum = dn1 + dn2;

    if (upSum >= dnSum && hi < entries.length - 1) {
      hi += 1;
      covered += entries[hi].totalVol;
      if (covered < targetVol && hi < entries.length - 1 && up2 > 0) {
        hi += 1;
        covered += entries[hi].totalVol;
      }
    } else if (lo > 0) {
      lo -= 1;
      covered += entries[lo].totalVol;
      if (covered < targetVol && lo > 0 && dn2 > 0) {
        lo -= 1;
        covered += entries[lo].totalVol;
      }
    } else {
      break;
    }
  }

  const vah = entries[hi].price;
  const val = entries[lo].price;
  const pocPrice = entries[pocIdx].price;
  const buckets = entries.map((e, idx) => ({
    ...e,
    volNorm: roundN(e.totalVol / maxBucketVol, 4),
    buyRatio: roundN(e.askVol / Math.max(1, e.askVol + e.bidVol), 4),
    inValueArea: idx >= lo && idx <= hi,
    isVpoc: idx === pocIdx,
  }));

  return {
    pocPrice,
    pocVolume: entries[pocIdx].totalVol,
    vah,
    val,
    maxBucketVol,
    totalVolume,
    coveredVolume: covered,
    valueAreaPct: round2(covered / totalVolume),
    buckets,
    levels: buckets,
  };
}

// 导出纯函数：动态合并任意连续柱范围 [startIdx, endIdx] 的 Volume Profile（支持当日分布 <-> 可视区合并分布零延迟切换）
export function computeMergedVolumeProfile(bars, startIdx, endIdx, priceStep, decimals = 2, valueAreaPct = 0.70) {
  if (!Array.isArray(bars) || !bars.length) return null;
  const lo = Math.max(0, Number.isFinite(startIdx) ? Math.floor(startIdx) : 0);
  const hi = Math.min(bars.length - 1, Number.isFinite(endIdx) ? Math.floor(endIdx) : bars.length - 1);
  if (hi < lo) return null;
  const step = Number.isFinite(priceStep) && priceStep > 0 ? priceStep : 0.01;
  const map = new Map();
  for (let i = lo; i <= hi; i += 1) {
    for (const lv of bars[i]?.levels || []) {
      if (lv.totalVol <= 0) continue;
      const bIdx = Number.isInteger(lv.bucketIdx) ? lv.bucketIdx : priceToBucketIndex(lv.price, step);
      let rec = map.get(bIdx);
      if (!rec) {
        rec = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 };
        map.set(bIdx, rec);
      }
      rec.bidVol += lv.bidVol;
      rec.askVol += lv.askVol;
      rec.neutralVol += lv.neutralVol || 0;
      rec.totalVol += lv.totalVol;
    }
  }
  return computeVolumeProfile(map, step, decimals, valueAreaPct);
}

const BIG_ORDER_CLEAN_TIERS = [
  100_000, 200_000, 300_000, 500_000,
  1_000_000, 2_000_000, 3_000_000, 5_000_000,
  8_000_000, 10_000_000, 15_000_000, 20_000_000,
  30_000_000, 50_000_000, 80_000_000, 100_000_000,
];

const RESONANCE_META_INTERNAL = Object.freeze({
  breakout_sweep: { tag: 'buy_breakout', label: '大单吃货' },
  trapped_wall: { tag: 'buy_absorbed', label: '大单撞墙被吸' },
  absorb_support: { tag: 'sell_absorbed', label: '大单砸盘承接' },
  sell_breakdown: { tag: 'sell_breakdown', label: '大单砸盘破位' },
  normal_buy: { tag: 'standard', label: '大单主买' },
  normal_sell: { tag: 'standard', label: '大单主卖' },
});

function snapDownBigOrderTier(raw) {
  let picked = BIG_ORDER_CLEAN_TIERS[0];
  for (const tier of BIG_ORDER_CLEAN_TIERS) {
    if (raw >= tier) picked = tier;
    else break;
  }
  return picked;
}

// V3+ 融合 1 + 独家创新：基于真实 3 秒逐笔提取大单痕迹气泡并交叉校验订单流共振状态（防盲追受困大单）
export function extractBigOrderBubbles(barsArg, barTickGroupsArg = [], cfgArg = null, signalsByBarArg = null, lotSizeArg = 100, priceStepArg = 0.01, decimalsArg = 2) {
  let bars = barsArg;
  let barTickGroups = barTickGroupsArg;
  let cfg = cfgArg;
  let signalsByBar = signalsByBarArg;
  let lotSize = lotSizeArg;
  let priceStep = priceStepArg;
  let decimals = decimalsArg;
  if (barsArg && !Array.isArray(barsArg) && typeof barsArg === 'object') {
    bars = barsArg.bars || [];
    barTickGroups = barsArg.barTickGroups || [];
    cfg = barsArg.config || barsArg.cfg || null;
    signalsByBar = barsArg.signalsByBar || null;
    lotSize = barsArg.lotSize || 100;
    priceStep = barsArg.priceStep || 0.01;
    decimals = barsArg.decimals ?? 2;
  }
  if (!Array.isArray(bars) || !bars.length) return { bubbles: [], effectiveThresholdCny: 300_000 };

  const burstWin = Math.max(1, Number(cfg?.bigOrderBurstWindowSec) || 15);
  const step = Number.isFinite(priceStep) && priceStep > 0 ? priceStep : 0.01;
  const eps = step * 0.25;
  const rawClusters = [];

  for (let i = 0; i < bars.length; i += 1) {
    const bar = bars[i];
    const ticks = Array.isArray(barTickGroups?.[i]) ? barTickGroups[i] : [];
    if (!ticks.length) continue;

    // 建桶索引映射，快速校验封板锁板桶与单档失衡状态
    const levelByBucket = new Map();
    for (const lv of bar.levels || []) {
      const bIdx = Number.isInteger(lv.bucketIdx) ? lv.bucketIdx : priceToBucketIndex(lv.price, step);
      levelByBucket.set(bIdx, lv);
    }

    // 按 (bucketIdx, side) 分组做 <=15s 同价突发簇合并，严格排除集合竞价、中性笔与封板桶
    const openByKey = new Map();
    for (let k = 0; k < ticks.length; k += 1) {
      const t = ticks[k];
      if (!t || t.isAuction || (t.side !== 1 && t.side !== -1)) continue;
      const bIdx = priceToBucketIndex(t.price, step);
      const lv = levelByBucket.get(bIdx) || null;
      if (lv?.isLimitLocked) continue;

      const amt = t.price * t.volumeHands * lotSize;
      if (!Number.isFinite(amt) || amt <= 0) continue;
      const sec = t.secOfDay ?? bar.startSec ?? 0;
      const key = `${bIdx}:${t.side}`;
      const cur = openByKey.get(key);
      if (cur && (sec - cur.lastSec) <= burstWin && (sec - cur.firstSec) <= burstWin * 2) {
        cur.amountCny += amt;
        cur.volumeHands += t.volumeHands;
        cur.pvSum += t.price * t.volumeHands;
        cur.tickCount += 1;
        cur.lastSec = sec;
        cur.endTime = t.time || cur.endTime;
      } else {
        const next = {
          barIndex: i,
          sessionIndex: bar.sessionIndex ?? 0,
          tradeDate: bar.tradeDate || '',
          shortDate: bar.shortDate || '',
          barLabel: bar.label || '',
          bucketIdx: bIdx,
          bucketPrice: lv ? lv.price : bucketIndexToPrice(bIdx, step, decimals),
          side: t.side,
          direction: t.side === 1 ? 'buy' : 'sell',
          amountCny: amt,
          volumeHands: t.volumeHands,
          pvSum: t.price * t.volumeHands,
          tickCount: 1,
          firstSec: sec,
          lastSec: sec,
          time: t.time || bar.startTime || '',
          endTime: t.time || bar.endTime || '',
          level: lv,
        };
        openByKey.set(key, next);
        rawClusters.push(next);
      }
    }
  }

  // 自适应人民币阈值：仅基于 15s 逐笔突发簇金额分布标定（与等时/等量/等价柱尺寸彻底解耦，防止等量模式因巨型柱金额拉爆至1.00亿归零！）
  const explicitThresh = Number(cfg?.bigOrderThresholdCny);
  let effectiveThresholdCny;
  if (Number.isFinite(explicitThresh) && explicitThresh > 0) {
    effectiveThresholdCny = Math.round(explicitThresh);
  } else {
    const clusterAmts = rawClusters.map(c => c.amountCny).sort((a, b) => a - b);
    const p95Amt = quantile(clusterAmts, 0.95);
    const sessIds = new Set(bars.map(b => b.sessionIndex ?? 0));
    const sessCount = Math.max(1, sessIds.size);
    const targetCount = clamp(Math.round(28 * sessCount), 14, 140);
    const rankAmt = clusterAmts.length > targetCount
      ? clusterAmts[clusterAmts.length - targetCount]
      : (clusterAmts[0] || 100_000);
    // 保证 auto 门槛绝不高于所有实际突发簇（至少保留头部有效簇）
    const topSurvivalIdx = Math.max(0, clusterAmts.length - Math.min(clusterAmts.length, Math.max(3, sessCount * 2)));
    const maxSurvivalCap = clusterAmts.length > 0 ? Math.max(100_000, clusterAmts[topSurvivalIdx]) : 100_000;
    const rawThresh = clamp(
      Math.min(Math.max(1.10 * p95Amt, rankAmt), maxSurvivalCap),
      100_000,
      100_000_000,
    );
    let snapped = snapDownBigOrderTier(rawThresh);
    // 若向下取整后气泡数超出目标密度 1.5 倍，则自动升一档防止超大盘股气泡泛滥（但不超过 maxSurvivalCap）
    if (clusterAmts.length > targetCount) {
      let countAtSnapped = 0;
      for (let ci = clusterAmts.length - 1; ci >= 0 && clusterAmts[ci] >= snapped; ci -= 1) countAtSnapped += 1;
      if (countAtSnapped > Math.ceil(targetCount * 1.5)) {
        const nextTier = BIG_ORDER_CLEAN_TIERS.find(t => t > snapped);
        if (nextTier && nextTier <= 100_000_000 && nextTier <= maxSurvivalCap) snapped = nextTier;
      }
    }
    effectiveThresholdCny = snapped;
  }

  // Web Base P0-C：预计算每交易日与全窗口价位区间，为 absorb_support(底部承接) / trapped_wall(高位撞墙) 施加严格位置护栏
  const sessBoundsByIdx = new Map();
  let winHiAll = -Infinity;
  let winLoAll = Infinity;
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i];
    if (!b) continue;
    if (b.high > winHiAll) winHiAll = b.high;
    if (b.low < winLoAll) winLoAll = b.low;
    const sId = b.sessionIndex ?? 0;
    let sb = sessBoundsByIdx.get(sId);
    if (!sb) { sb = { hi: -Infinity, lo: Infinity }; sessBoundsByIdx.set(sId, sb); }
    if (b.high > sb.hi) sb.hi = b.high;
    if (b.low < sb.lo) sb.lo = b.lo;
  }
  const winSpanAll = winHiAll - winLoAll;
  const totalSessCount = Math.max(1, sessBoundsByIdx.size);

  const bubbles = [];
  let seq = 0;
  for (const cl of rawClusters) {
    if (cl.amountCny < effectiveThresholdCny) continue;
    const bar = bars[cl.barIndex];
    const lv = cl.level;
    const vwapPrice = cl.volumeHands > 0 ? roundN(cl.pvSum / cl.volumeHands, decimals) : cl.bucketPrice;
    const bSigs = signalsByBar instanceof Map ? (signalsByBar.get(cl.barIndex) || []) : [];

    const sb = sessBoundsByIdx.get(bar.sessionIndex ?? 0);
    const sessSpan = sb ? (sb.hi - sb.lo) : 0;
    const sessPos = sessSpan > eps ? clamp((vwapPrice - sb.lo) / sessSpan, 0, 1) : 0.5;
    const winPos = winSpanAll > eps ? clamp((vwapPrice - winLoAll) / winSpanAll, 0, 1) : 0.5;
    const barVwapStd = Math.max(bar.vwapStd || 0, vwapPrice * 0.002, step * 2);
    const inUpperZone = (!Number.isFinite(bar.vwap) || vwapPrice >= bar.vwap - 0.3 * barVwapStd)
      && sessPos >= 0.30
      && (totalSessCount <= 1 || winPos >= 0.30);
    const inLowerZone = (!Number.isFinite(bar.vwap) || vwapPrice <= bar.vwap + 0.3 * barVwapStd)
      && sessPos <= 0.70
      && (totalSessCount <= 1 || winPos <= 0.70);

    let resonanceType = 'normal';
    let resonanceTag = 'standard';
    let resonanceLabel = cl.side === 1 ? RESONANCE_META_INTERNAL.normal_buy.label : RESONANCE_META_INTERNAL.normal_sell.label;
    let reason = cl.side === 1
      ? `${cl.barLabel} 主买集中成交 ${cl.volumeHands} 手`
      : `${cl.barLabel} 主卖集中成交 ${cl.volumeHands} 手`;

    if (cl.side === 1) {
      const hasTopWall = bSigs.some(s => s.signalType === 'top_large_print' || s.signalType === 'trapped_buyers' || s.signalType === 'wick_imbalance_bear')
        || bar.topRatioFlag === 'large_print';
      const isTrappedWall = inUpperZone && (
        bar.isBear
        || bar.close < cl.bucketPrice - step + eps
        || hasTopWall
        || (bar.pocZone === 'top' && bar.close < bar.pocPrice - eps)
      );
      const isBreakoutSweep = !isTrappedWall
        && bar.close >= cl.bucketPrice - eps
        && bar.deltaRatio >= 0.15
        && (Boolean(lv?.buyImb) || Boolean(bar.hasStackedBuy) || bar.isBull);

      if (isTrappedWall) {
        resonanceType = 'trapped_wall';
        resonanceTag = RESONANCE_META_INTERNAL.trapped_wall.tag;
        resonanceLabel = RESONANCE_META_INTERNAL.trapped_wall.label;
        reason = '高位主买大单遭限价卖墙吸收或收盘回落，谨防受困追高';
      } else if (isBreakoutSweep) {
        resonanceType = 'breakout_sweep';
        resonanceTag = RESONANCE_META_INTERNAL.breakout_sweep.tag;
        resonanceLabel = RESONANCE_META_INTERNAL.breakout_sweep.label;
        reason = '主动买大单配合正向净买力与失衡推进，多头动能确认';
      }
    } else {
      const hasBotAbsorb = bSigs.some(s => s.signalType === 'bottom_large_print' || s.signalType === 'trapped_sellers' || s.signalType === 'wick_imbalance_bull')
        || bar.bottomRatioFlag === 'large_print';
      const isAbsorbSupport = inLowerZone && (
        bar.isBull
        || bar.close > cl.bucketPrice + step - eps
        || hasBotAbsorb
        || (bar.pocZone === 'bottom' && bar.close > bar.pocPrice + eps)
      );
      const isSellBreakdown = !isAbsorbSupport
        && bar.close <= cl.bucketPrice + eps
        && bar.deltaRatio <= -0.15
        && (Boolean(lv?.sellImb) || Boolean(bar.hasStackedSell) || bar.isBear);

      if (isAbsorbSupport) {
        resonanceType = 'absorb_support';
        resonanceTag = RESONANCE_META_INTERNAL.absorb_support.tag;
        resonanceLabel = RESONANCE_META_INTERNAL.absorb_support.label;
        reason = '低位主卖大单集中砸盘但获被动买盘承接并收回，留意隐蔽吸筹';
      } else if (isSellBreakdown) {
        resonanceType = 'sell_breakdown';
        resonanceTag = RESONANCE_META_INTERNAL.sell_breakdown.tag;
        resonanceLabel = RESONANCE_META_INTERNAL.sell_breakdown.label;
        reason = '主卖大单伴随负向净卖压与卖方失衡推进，谨防破位风险';
      }
    }

    const ratioToThresh = cl.amountCny / Math.max(1, effectiveThresholdCny);
    const sizeWeight = roundN(clamp(Math.sqrt(Math.max(0, Math.min(ratioToThresh, 12) - 1) / 11), 0, 1), 3);
    const isTrapOrAbsorb = resonanceType === 'trapped_wall' || resonanceType === 'absorb_support';
    const isResonant = resonanceType !== 'normal';

    bubbles.push({
      id: `bub-${cl.barIndex}-${++seq}`,
      barIndex: cl.barIndex,
      sessionIndex: cl.sessionIndex,
      tradeDate: cl.tradeDate,
      shortDate: cl.shortDate,
      barLabel: cl.barLabel,
      time: cl.time,
      endTime: cl.endTime,
      bucketIdx: cl.bucketIdx,
      price: cl.bucketPrice,
      vwapPrice,
      side: cl.side,
      direction: cl.direction,
      amountCny: Math.round(cl.amountCny),
      volumeHands: cl.volumeHands,
      tickCount: cl.tickCount,
      sizeWeight,
      resonanceType,
      resonanceTag,
      resonanceLabel,
      reason,
      isResonant,
      priorityScore: Math.round(cl.amountCny * (isTrapOrAbsorb ? 2.4 : isResonant ? 1.5 : 1.0)),
    });
  }

  bubbles.sort((a, b) => (a.barIndex - b.barIndex) || (b.amountCny - a.amountCny));
  return { bubbles, effectiveThresholdCny };
}

// V3+ 融合 2：全窗口 / 可见区筹码成本结构纯函数（<1.2ms，100% 确定性）
export function computeWindowCostStructure(bars, startIdx = 0, endIdx = null, currentPrice = null, priceStep = null, decimals = 2, valueAreaPct = 0.70, lotSize = 100) {
  if (!Array.isArray(bars) || !bars.length) return null;
  const lo = Math.max(0, Number.isFinite(startIdx) ? Math.floor(startIdx) : 0);
  const hi = Math.min(bars.length - 1, Number.isFinite(endIdx) && endIdx != null ? Math.floor(endIdx) : bars.length - 1);
  if (hi < lo) return null;

  let step = Number.isFinite(priceStep) && priceStep > 0 ? priceStep : null;
  if (step == null) {
    for (let i = lo; i <= hi; i += 1) {
      const lvs = bars[i]?.levels;
      if (lvs && lvs.length >= 2) {
        const diff = Math.abs(lvs[1].price - lvs[0].price);
        if (diff > 1e-6) { step = diff; break; }
      }
    }
    if (step == null) step = 0.01;
  }

  const close = Number.isFinite(Number(currentPrice)) && Number(currentPrice) > 0
    ? Number(currentPrice)
    : bars[hi].close;
  const map = new Map();
  let totalAmountCny = 0;

  for (let i = lo; i <= hi; i += 1) {
    const b = bars[i];
    if (Number.isFinite(b?.totalAmountCny) && b.totalAmountCny > 0) totalAmountCny += b.totalAmountCny;
    for (const lv of b?.levels || []) {
      if (lv.totalVol <= 0) continue;
      const bIdx = Number.isInteger(lv.bucketIdx) ? lv.bucketIdx : priceToBucketIndex(lv.price, step);
      let rec = map.get(bIdx);
      if (!rec) {
        rec = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 };
        map.set(bIdx, rec);
      }
      rec.bidVol += lv.bidVol;
      rec.askVol += lv.askVol;
      rec.neutralVol += lv.neutralVol || 0;
      rec.totalVol += lv.totalVol;
    }
  }

  const vp = computeVolumeProfile(map, step, decimals, valueAreaPct);
  if (!vp || vp.totalVolume <= 0) return null;

  const eps = step * 0.5;
  let pvSum = 0;
  let profitVol = 0;
  let trappedVol = 0;
  let nearVol = 0;
  let vaAsk = 0;
  let vaBid = 0;
  let estAmtCny = 0;

  for (const bk of vp.buckets) {
    pvSum += bk.price * bk.totalVol;
    estAmtCny += bk.price * bk.totalVol * lotSize;
    if (bk.inValueArea) {
      vaAsk += bk.askVol;
      vaBid += bk.bidVol;
    }
    if (bk.price < close - eps) {
      profitVol += bk.totalVol;
    } else if (bk.price > close + eps) {
      trappedVol += bk.totalVol;
    } else {
      profitVol += bk.totalVol * 0.5;
      trappedVol += bk.totalVol * 0.5;
    }
    if (Math.abs(bk.price - close) <= step + 1e-6) {
      nearVol += bk.totalVol;
    }
  }

  const weightedCost = roundN(pvSum / vp.totalVolume, decimals);
  const profitRatioPct = roundN((profitVol / vp.totalVolume) * 100, 1);
  const trappedRatioPct = roundN(Math.max(0, 100 - profitRatioPct), 1);
  const nearPriceRatioPct = roundN((nearVol / vp.totalVolume) * 100, 1);
  const vaBuyRatio = vaAsk + vaBid > 0 ? roundN(vaAsk / (vaAsk + vaBid), 4) : 0.5;
  const vaBuyRatioPct = roundN(vaBuyRatio * 100, 1);
  const costDeviationPct = weightedCost > 0 ? round2(((close - weightedCost) / weightedCost) * 100) : 0;
  const concentration70Pct = weightedCost > 0 ? round2(((vp.vah - vp.val) / weightedCost) * 100) : 0;

  let chipRegime;
  if (trappedRatioPct >= 60 && close < weightedCost) {
    chipRegime = {
      code: 'high_distribution',
      label: '高位套牢承压',
      tone: 'bear',
      summary: `上方套牢盘 ${trappedRatioPct.toFixed(1)}%，现价位于加权成本 ${fmtPrice(weightedCost, decimals)} 下方，反弹留意筹码峰压制。`,
    };
  } else if (profitRatioPct >= 65 && close >= weightedCost && vaBuyRatioPct >= 50) {
    chipRegime = {
      code: 'profit_trend',
      label: '获利盘顺势推进',
      tone: 'bull',
      summary: `短线获利盘 ${profitRatioPct.toFixed(1)}%，现价站稳加权成本 ${fmtPrice(weightedCost, decimals)} 上方且筹码区主买占优。`,
    };
  } else if (concentration70Pct <= 5.5 && Math.abs(costDeviationPct) <= 1.8 && vaBuyRatioPct >= 52) {
    chipRegime = {
      code: 'low_accumulation',
      label: '低位筹码锁定',
      tone: 'bull',
      summary: `70%筹码高度集中（${concentration70Pct.toFixed(1)}%），主买占比 ${vaBuyRatioPct.toFixed(1)}%，关注放量突破方向。`,
    };
  } else {
    chipRegime = {
      code: 'cost_tug',
      label: '成本密集博弈',
      tone: 'neutral',
      summary: `获利盘 ${profitRatioPct.toFixed(1)}% 与套牢盘 ${trappedRatioPct.toFixed(1)}% 贴近均衡，围绕成本 ${fmtPrice(weightedCost, decimals)} 博弈。`,
    };
  }

  return {
    scope: lo === 0 && hi === bars.length - 1 ? 'window' : 'visible',
    barRange: [lo, hi],
    currentPrice: close,
    totalVolume: vp.totalVolume,
    totalAmountCny: Math.round(totalAmountCny > 0 ? totalAmountCny : estAmtCny),
    weightedCost,
    weightedAvgCost: weightedCost,
    windowPoc: vp.pocPrice,
    windowVpoc: vp.pocPrice,
    vah: vp.vah,
    val: vp.val,
    windowVah: vp.vah,
    windowVal: vp.val,
    vaBuyRatio,
    vaBuyRatioPct,
    profitRatioPct,
    trappedRatioPct,
    nearPriceRatioPct,
    costDeviationPct,
    concentration70Pct,
    chipRegime,
    summary: chipRegime.summary,
    buckets: vp.buckets,
  };
}

// V3+ 融合 4B：星级关键位共振评分表（1–5★ BMP 字符，安全兼容 纯 ASCII/BMP 符号，避免 4 字节代理对截断
export function buildRankedKeyLevels(result, costStructureArg = null) {
  if (!result || !Array.isArray(result.bars) || !result.bars.length) return [];
  const bars = result.bars;
  const latestBar = bars[bars.length - 1];
  const close = latestBar.close;
  const tickSize = result.meta?.tickSize || 0.01;
  const priceStep = result.meta?.priceStep || tickSize;
  const decimals = priceDecimals(tickSize);
  const cost = costStructureArg || result.costStructure || computeWindowCostStructure(bars, 0, bars.length - 1, close, priceStep, decimals);

  const rawItems = [];
  const pushItem = (price, label, baseScore, sourceKey, annotationId = null, priceRange = null) => {
    const p = Number(price);
    if (!Number.isFinite(p) || p <= 0) return;
    rawItems.push({ price: roundN(p, decimals), label, baseScore, sourceKey, annotationId, priceRange });
  };

  if (cost) {
    pushItem(cost.windowPoc, '全窗口筹码峰', 38, 'window_poc', 'window_poc');
    pushItem(cost.weightedCost, '加权平均成本', 30, 'weighted_cost', 'weighted_cost');
    pushItem(cost.vah, '筹码价值上沿', 26, 'window_vah', 'vah');
    pushItem(cost.val, '筹码价值下沿', 26, 'window_val', 'val');
  }
  for (const z of result.stackedZones || []) {
    if (!z.active) continue;
    const mid = roundN((z.lowPrice + z.highPrice) / 2, decimals);
    const lbl = z.type === 'support' ? (z.isCarryOver ? '跨日买堆积' : '买方堆积带') : (z.isCarryOver ? '跨日卖堆积' : '卖方堆积带');
    pushItem(mid, lbl, z.quality === 'high' ? 38 : 34, `stack_${z.type}`, z.type === 'support' ? 'focus_zone' : 'target1', [z.lowPrice, z.highPrice]);
  }
  const refScoreMap = {
    priorPoc: 24, priorVah: 24, priorVal: 24,
    prevHigh: 20, prevLow: 20,
    prevMonthHigh: 18, prevMonthLow: 18,
    openingRangeHigh: 14, openingRangeLow: 14,
    limitUp: 22, limitDown: 22,
  };
  const refAnnMap = {
    prevHigh: 'prev_high', prevLow: 'prev_low',
    prevMonthHigh: 'range_high', prevMonthLow: 'range_low',
  };
  for (const r of result.referenceLevels || []) {
    const bs = refScoreMap[r.key];
    if (!bs) continue;
    if (r.isRealProfile === false) continue;
    pushItem(r.price, r.label, bs, `ref_${r.key}`, refAnnMap[r.key] || null);
  }

  // 共振合并容差：±max(2 * priceStep, 0.35% * close)
  const tol = Math.max(priceStep * 2, close * 0.0035);
  rawItems.sort((a, b) => b.baseScore - a.baseScore);
  const clusters = [];
  for (const it of rawItems) {
    let target = null;
    for (const c of clusters) {
      if (Math.abs(c.price - it.price) <= tol && !c.sourceKeys.has(it.sourceKey)) {
        target = c;
        break;
      }
    }
    if (target) {
      target.sourceKeys.add(it.sourceKey);
      if (!target.labels.includes(it.label)) target.labels.push(it.label);
      target.score += 18;
      if (!target.annotationId && it.annotationId) target.annotationId = it.annotationId;
      if (!target.priceRange && it.priceRange) target.priceRange = it.priceRange;
    } else {
      clusters.push({
        price: it.price,
        labels: [it.label],
        sourceKeys: new Set([it.sourceKey]),
        score: it.baseScore,
        annotationId: it.annotationId,
        priceRange: it.priceRange,
      });
    }
  }

  // 叠加筹码密度分（bucket.volNorm * 20）并映射 1★–5★（纯 BMP 字符）
  const buckets = cost?.buckets || [];
  const ranked = clusters.map((c, idx) => {
    let bestNorm = 0;
    for (const bk of buckets) {
      if (Math.abs(bk.price - c.price) <= Math.max(priceStep, tol * 0.5) && (bk.volNorm || 0) > bestNorm) {
        bestNorm = bk.volNorm || 0;
      }
    }
    const finalScore = Math.min(100, Math.round(c.score + bestNorm * 20));
    const stars = finalScore >= 82 ? 5 : finalScore >= 66 ? 4 : finalScore >= 50 ? 3 : finalScore >= 34 ? 2 : 1;
    const starText = '★'.repeat(stars) + '☆'.repeat(5 - stars);
    const distancePct = close > 0 ? round2(((c.price - close) / close) * 100) : 0;
    const side = distancePct <= -0.15 ? 'support' : distancePct >= 0.15 ? 'resistance' : 'pivot';
    const label = c.labels.length >= 2 ? `${c.labels[0]}·${c.labels[1]}共振` : c.labels[0];
    return {
      id: `kl-${idx + 1}`,
      price: c.price,
      priceRange: c.priceRange,
      label,
      sources: c.labels,
      confluenceCount: c.labels.length,
      score: finalScore,
      stars,
      starText,
      side,
      distancePct,
      annotationId: c.annotationId,
    };
  });

  ranked.sort((a, b) => (b.stars - a.stars) || (b.score - a.score) || (Math.abs(a.distancePct) - Math.abs(b.distancePct)));
  return ranked.slice(0, 8);
}

// 基础开源版保留客观关键位与窗口筹码结构，不生成交易操作计划。

function buildReferenceLevels(keyLevels, sessionMeta, openingRange, sessionProfile, dayHigh, dayLow, decimals, priorDayInfo = null) {
  const levels = [];
  const add = (key, label, price, category, priority, extra = {}) => {
    const p = Number(price);
    if (!Number.isFinite(p) || p <= 0) return;
    levels.push({ key, label, price: roundN(p, decimals), category, priority, ...extra });
  };

  const kl = keyLevels && typeof keyLevels === 'object' ? keyLevels : {};
  const priorEstimated = Boolean(kl.priorVaEstimated);
  // 若存在真实前日分笔统计（多日模式下 dailyProfiles[d-1]），因果覆盖昨日高低收与昨日 VAH/VAL/POC
  const prevHigh = priorDayInfo?.high ?? kl.prevHigh;
  const prevLow = priorDayInfo?.low ?? kl.prevLow;
  const prevClose = priorDayInfo?.close ?? sessionMeta?.preClose ?? kl.prevClose;
  const priorVah = priorDayInfo?.vah ?? kl.priorVah;
  const priorVal = priorDayInfo?.val ?? kl.priorVal;
  const priorPoc = priorDayInfo?.pocPrice ?? kl.priorPoc;
  const isRealPriorProfile = Boolean(priorDayInfo?.vah != null || (!priorEstimated && kl.priorVah != null));

  add('prevHigh', '昨高', prevHigh, 'daily', 10);
  add('prevLow', '昨低', prevLow, 'daily', 10);
  add('prevClose', '昨收', prevClose, 'daily', 9);
  add('priorVah', '昨VAH', priorVah, 'va', 9, { isRealProfile: isRealPriorProfile });
  add('priorVal', '昨VAL', priorVal, 'va', 9, { isRealProfile: isRealPriorProfile });
  add('priorPoc', '昨POC', priorPoc, 'va', 7, { isRealProfile: isRealPriorProfile });
  add('auctionOpen', '竞价开盘', sessionMeta?.open ?? kl.auctionOpen, 'intraday', 8);
  if (openingRange) {
    add('openingRangeHigh', '开盘区间高', openingRange.high, 'intraday', 8);
    add('openingRangeLow', '开盘区间低', openingRange.low, 'intraday', 8);
  }
  add('twoDayHigh', '两日高', kl.twoDayHigh, 'swing', 6);
  add('twoDayLow', '两日低', kl.twoDayLow, 'swing', 6);
  add('twoDayClose', '两日收', kl.twoDayClose, 'swing', 4);
  add('prevMonthHigh', '上月高', kl.prevMonthHigh, 'macro', 7);
  add('prevMonthLow', '上月低', kl.prevMonthLow, 'macro', 7);
  add('twoMonthHigh', '两月高', kl.twoMonthHigh, 'macro', 5);
  add('twoMonthLow', '两月低', kl.twoMonthLow, 'macro', 5);
  add('yearHigh', '年高', kl.yearHigh, 'macro', 6);
  add('yearLow', '年低', kl.yearLow, 'macro', 6);
  add('support', '关键支撑', kl.support, 'custom', 8);
  add('resistance', '关键阻力', kl.resistance, 'custom', 8);
  add('pivot', '关键转折', kl.pivot, 'custom', 7);
  if (sessionProfile) {
    add('sessionVah', '今日VAH', sessionProfile.vah, 'session_va', 7);
    add('sessionVal', '今日VAL', sessionProfile.val, 'session_va', 7);
    add('sessionPoc', '今日POC', sessionProfile.pocPrice, 'session_va', 7);
  }
  add('dayHigh', '今日高', dayHigh, 'extreme', 5);
  add('dayLow', '今日低', dayLow, 'extreme', 5);
  add('limitUp', '涨停价', sessionMeta?.limitUp, 'limit', 10);
  add('limitDown', '跌停价', sessionMeta?.limitDown, 'limit', 10);

  return levels;
}

function buildAShareSemantics(direction) {
  if (direction === 'bull') {
    return {
      actionBias: 'long_watch',
      shortAction: '低吸承接',
      aShareAction: '低吸/介入关注（持仓可作加仓或T+0接回参考）',
    };
  }
  return {
    actionBias: 'risk_warning',
    shortAction: '止盈预警',
    aShareAction: '止盈预警 / 逢高减仓 / 切忌追高（底仓可作T+0高抛参考）',
  };
}

function formatZoneRangeLabel(type, lo, hi, decimals, isCarryOver = false, shortDate = '') {
  let prefix;
  if (isCarryOver) {
    prefix = type === 'support' ? (shortDate ? `${shortDate} 买堆` : '昨买堆') : (shortDate ? `${shortDate} 卖堆` : '昨卖堆');
  } else {
    prefix = type === 'support' ? '买堆积支撑' : '卖堆积阻力';
  }
  if (Math.abs(hi - lo) < 1e-6) return `${prefix} ${fmtPrice(lo, decimals)}`;
  return `${prefix} ${fmtPrice(lo, decimals)}–${fmtPrice(hi, decimals)}`;
}

const PRIMARY_TRIGGER_COPY = Object.freeze({
  S4a_bull: { title: '吸收区间放量突破', shortTag: '吸筹突破', evidence: '非尾盘吸收区放量向上突破' },
  S4a_bear: { title: '吸收区间放量破位', shortTag: '吸收破位', evidence: '非尾盘吸收区放量向下破位' },
  S4b_bull: { title: '多头主动突破价值上沿', shortTag: '主动突破', evidence: '放量主动突破日内价值上沿' },
  S4b_bear: { title: '空头主动跌破价值下沿', shortTag: '主动破位', evidence: '放量主动跌破日内价值下沿' },
  S3_bull: { title: '大单托底+微单衰竭双测', shortTag: '双测企稳', evidence: '底部大单承接后二次测试现微单衰竭' },
  S3_bear: { title: '大单压制+微单衰竭双测', shortTag: '双测见顶', evidence: '顶部大单阻挡后二次测试现微单衰竭' },
  S1_bull: { title: '堆积支撑回踩企稳', shortTag: '堆积回踩', evidence: '回踩买方失衡堆积带企稳收阳' },
  S1_bear: { title: '堆积阻力反抽遇阻', shortTag: '阻力受阻', evidence: '反抽卖方失衡堆积带遇阻收阴' },
  S2_bull: { title: '底部空头受困反转', shortTag: '空头受困', evidence: '底部巨量主动卖盘被迅速反杀高收' },
  S2_bear: { title: '高位追涨受困回落', shortTag: '多头受困', evidence: '高位巨量主动买盘被压制低收' },
  S6_bull: { title: '摆动低点阳线底背离', shortTag: '底背离', evidence: '摆动新低录得正Delta且收阳确认' },
  S6_bear: { title: '摆动高点阴线顶背离', shortTag: '顶背离', evidence: '摆动新高录得负Delta且收阴确认' },
  S5_bull: { title: '关键低位扫损承接', shortTag: '扫低吸筹', evidence: '下影刺穿关键支撑扫出止损后收阳收回' },
  S5_bear: { title: '关键高位假突破回落', shortTag: '扫高回落', evidence: '上影刺穿关键阻力后遭压制收阴回落' },
  S7_bull: { title: '突破关键位缩量回踩', shortTag: '回踩确认', evidence: '放量突破后缩量回踩阻支互换确认' },
  S7_bear: { title: '跌破支撑缩量反抽遇阻', shortTag: '破位反抽', evidence: '跌破关键支撑后缩量反抽遇阻' },
});

function emptyResult(reason, cfg, quote, keyLevels, decimals, afterHoursFilteredTicks = 0) {
  const refLevels = buildReferenceLevels(keyLevels, quote, null, null, null, null, decimals);
  return {
    ok: false,
    emptyReason: reason,
    meta: {
      engineVersion: 'web-base-1.0',
      resolution: 'ticks',
      code: String(quote?.code || ''),
      symbol: String(quote?.symbol || ''),
      name: String(quote?.name || ''),
      tradeDate: String(quote?.tradeDate || ''),
      marketTime: String(quote?.marketTime || ''),
      dataMode: String(quote?.dataMode || ''),
      granularity: String(quote?.granularity || ''),
      directionFidelity: String(quote?.directionFidelity || 'exchange-side'),
      hasInferredDirection: quote?.directionFidelity === 'tick-rule-inferred',
      sessionIncomplete: false,
      sessionCount: 0,
      cvdMode: cfg.cvdMode,
      chartMode: cfg.chartMode,
      periodMinutes: cfg.periodMinutes,
      rangeTicks: cfg.rangeTicks,
      effectiveRangeTicks: cfg.rangeTicks,
      volumeThresholdHands: typeof cfg.volumeThresholdHands === 'number' ? cfg.volumeThresholdHands : null,
      tickSize: cfg.tickSize,
      priceStep: typeof cfg.stepFactor === 'number' ? cfg.stepFactor : cfg.tickSize,
      stepMode: cfg.stepFactor === 'auto' ? 'auto' : 'manual',
      imbalanceMode: cfg.imbalanceMode,
      imbalanceRatio: cfg.imbalanceRatio,
      minImbVolume: typeof cfg.minImbVolume === 'number' ? cfg.minImbVolume : 20,
      stackCount: cfg.stackCount,
      zoneInvalidationMode: cfg.zoneInvalidationMode,
      totalTicks: 0,
      continuousTicks: 0,
      auctionTicks: 0,
      neutralTicks: 0,
      afterHoursFilteredTicks,
      p50SideVol: 0,
      p75SideVol: 0,
      p95SideVol: 0,
      medianBarVolume: 0,
      medianBarRange: 0,
      barCount: 0,
      lotSize: Number.isFinite(Number(quote?.lotSize)) && Number(quote.lotSize) > 0 ? Number(quote.lotSize) : 100,
      effectiveBigOrderThresholdCny: null,
      isSessionComplete: quote?.dataMode === 'closed-final' || quote?.isFinal === true,
    },
    auction: { openPrice: null, openVolumeHands: 0, tickCount: 0, ticks: [] },
    sessionBreaks: [],
    dailyProfiles: [],
    sessionProfile: null,
    compositeProfile: null,
    mergedProfile: null,
    timelineBars: [],
    timelineBalls: [],
    timelineTurns: [],
    timelineMeta: null,
    valueAreaCue: null,
    vwap: null,
    limitBoard: {
      limitUp: Number.isFinite(Number(quote?.limitUp)) ? Number(quote.limitUp) : null,
      limitDown: Number.isFinite(Number(quote?.limitDown)) ? Number(quote.limitDown) : null,
      hasLimitUpTouch: false,
      hasLimitDownTouch: false,
      hasLimitUpBreak: false,
      limitUpBreakSellVol: 0,
      limitDownLiftBuyVol: 0,
      lockedBarIndices: [],
    },
    referenceLevels: refLevels,
    bars: [],
    stackedZones: [],
    absorptionZones: [],
    excludedAbsorptionZones: [],
    signals: [],
    opportunities: [],
    featuredSetups: [],
    setups: [],
    bigOrderBubbles: [],
    trendSegments: [],
    trendSummary: null,
    displayTrendBadge: null,
    sweeps: [],
    largePrints: [],
    signalSummary: {
      barCount: 0,
      totalBars: 0,
      absorptionCount: 0,
      deltaDivCount: 0,
      divergenceCount: 0,
      cvdDivBullCount: 0,
      cvdDivBearCount: 0,
      bullDivCount: 0,
      bearDivCount: 0,
      largePrintCount: 0,
      sweepCount: 0,
      buySweepCount: 0,
      sellSweepCount: 0,
      exhaustionSweepCount: 0,
      absorptionWallCount: 0,
      trappedWallCount: 0,
      opportunityCount: 0,
    },
    costStructure: null,
    rankedKeyLevels: [],
    structurePlan: null,
    chartAnnotations: [],
    decision: null,
    summary: null,
  };
}

function resolveDecisionWeights(cfg) {
  if (Array.isArray(cfg?.decisionWeights) && cfg.decisionWeights.length === 4) {
    const raw = cfg.decisionWeights.map(v => Math.max(0, Number(v) || 0));
    const sum = raw[0] + raw[1] + raw[2] + raw[3];
    if (sum > 0) return raw.map(v => roundN((v / sum) * 100, 2));
  }
  const obj = cfg?.decisionFactorWeights;
  if (obj && typeof obj === 'object') {
    const raw = [
      Math.max(0, Number(obj.delta_cvd) || 0),
      Math.max(0, Number(obj.imbalance_stack) || 0),
      Math.max(0, Number(obj.poc_migration) || 0),
      Math.max(0, Number(obj.vwap_va) || 0),
    ];
    const sum = raw[0] + raw[1] + raw[2] + raw[3];
    if (sum > 0) return raw.map(v => roundN((v / sum) * 100, 2));
  }
  return [25, 25, 25, 25];
}

function resolveTrendConfig(cfg, explicitConfig = null) {
  let presetKey = String(cfg?.trendPreset || 'auto');
  if (!ORDERFLOW_TREND_PRESETS[presetKey]) {
    if (cfg?.chartMode === 'range' || cfg?.chartMode === 'volume') presetKey = 'range_volume';
    else if ((cfg?.periodMinutes || 15) <= 10) presetKey = '5m';
    else if ((cfg?.periodMinutes || 15) >= 30) presetKey = '30m';
    else presetKey = '15m';
  }
  const base = ORDERFLOW_TREND_PRESETS[presetKey] || ORDERFLOW_TREND_PRESETS['15m'];
  const exp = explicitConfig && typeof explicitConfig === 'object' ? explicitConfig : {};
  const wSrc = exp.trendFeatureWeights && typeof exp.trendFeatureWeights === 'object'
    ? exp.trendFeatureWeights
    : base.weights;
  return {
    preset: presetKey,
    enabled: exp.trendColoringEnabled !== undefined ? Boolean(exp.trendColoringEnabled) : cfg.trendColoringEnabled !== false,
    deltaEmaSpan: exp.trendDeltaEmaSpan != null ? Math.max(1, Number(exp.trendDeltaEmaSpan)) : base.deltaEmaSpan,
    cvdSlopeWindow: exp.trendCvdSlopeWindow != null ? Math.max(1, Number(exp.trendCvdSlopeWindow)) : base.cvdSlopeWindow,
    scoreAlpha: exp.trendScoreAlpha != null ? clamp(Number(exp.trendScoreAlpha), 0.05, 1.0) : base.scoreAlpha,
    wDelta: Number(wSrc.deltaEma ?? base.weights.deltaEma),
    wCvd: Number(wSrc.cvdSlope ?? base.weights.cvdSlope),
    wVwapPoc: Number(wSrc.vwapPoc ?? base.weights.vwapPoc),
    wStack: Number(wSrc.imbalanceStack ?? base.weights.imbalanceStack),
    enterBullScore: exp.trendEnterBullScore != null ? Number(exp.trendEnterBullScore) : base.enterBullScore,
    exitBullScore: exp.trendExitBullScore != null ? Number(exp.trendExitBullScore) : base.exitBullScore,
    enterBearScore: exp.trendEnterBearScore != null ? Number(exp.trendEnterBearScore) : base.enterBearScore,
    exitBearScore: exp.trendExitBearScore != null ? Number(exp.trendExitBearScore) : base.exitBearScore,
    minHoldBars: exp.trendMinHoldBars != null ? Math.max(1, Math.round(Number(exp.trendMinHoldBars))) : base.minHoldBars,
    shockMultiplier: exp.trendShockMultiplier != null ? Math.max(1.0, Number(exp.trendShockMultiplier)) : base.shockMultiplier,
    boundaryMode: exp.trendBoundaryMode === 'reset' ? 'reset' : (base.boundaryMode || 'carry'),
    overnightGapResetPct: exp.trendOvernightGapResetPct != null ? Math.max(0.1, Number(exp.trendOvernightGapResetPct)) : base.overnightGapResetPct,
  };
}

// V4 算法 #1：严格因果订单流趋势段状态机（零未来函数，bar i 仅读取 bars[0..i] 与历史已完成交易日基线）
export function computeOrderFlowTrendRegimes(bars, {
  priceStep = 0.01,
  tickSize = 0.01,
  sessionCount = 1,
  config = null,
} = {}) {
  const n = Array.isArray(bars) ? bars.length : 0;
  if (!n) return { barStates: [], trendSegments: [], trendSummary: null };

  const cfg = config && config.wDelta != null ? config : resolveTrendConfig({ ...DEFAULT_ORDERFLOW_CONFIG, ...(config || {}) }, config);
  const eps = tickSize * 0.25;
  const deltaAlpha = 2 / (Math.max(1, cfg.deltaEmaSpan) + 1);
  const wSum = (cfg.wDelta + cfg.wCvd + cfg.wVwapPoc + cfg.wStack) || 1;
  const wD = cfg.wDelta / wSum;
  const wC = cfg.wCvd / wSum;
  const wV = cfg.wVwapPoc / wSum;
  const wS = cfg.wStack / wSum;

  const enterBull = cfg.enterBullScore / 100;
  const exitBull = cfg.exitBullScore / 100;
  const enterBear = cfg.enterBearScore / 100;
  const exitBear = cfg.exitBearScore / 100;
  const gapResetFrac = (cfg.overnightGapResetPct || 1.5) / 100;

  let priorDayMedVol = null;
  let priorDayMedRange = null;
  let curDayVols = [];
  let curDayRanges = [];
  let devBucketVol = new Map();
  let devPocPrice = bars[0].close;
  let devPocVol = 0;
  const causalZones = [];

  let state = 'neutral';
  let holdBars = 0;
  let runBars = 0;
  let deltaEma = 0;
  let smoothScore = 0;
  let sessionStartIdx = 0;
  let flipsCount = 0;
  let bullBars = 0;
  let bearBars = 0;
  let neutralBars = 0;

  const barStates = new Array(n);

  for (let i = 0; i < n; i += 1) {
    const bar = bars[i];
    const isNewSession = i === 0 || Boolean(bar.isSessionFirstBar) || bar.tradeDate !== bars[i - 1].tradeDate;

    if (isNewSession) {
      if (i > 0 && curDayVols.length >= 3) {
        const prevMedV = medianOf(curDayVols);
        const prevMedR = medianOf(curDayRanges.filter(r => r > 0));
        priorDayMedVol = priorDayMedVol != null ? (0.65 * prevMedV + 0.35 * priorDayMedVol) : prevMedV;
        if (prevMedR > 0) {
          priorDayMedRange = priorDayMedRange != null ? (0.65 * prevMedR + 0.35 * priorDayMedRange) : prevMedR;
        }
      }
      curDayVols = [];
      curDayRanges = [];
      devBucketVol = new Map();
      devPocPrice = bar.close;
      devPocVol = 0;
      sessionStartIdx = i;

      for (const z of causalZones) {
        if (!z.active) continue;
        if ((bar.sessionIndex ?? 0) - z.originSession > 4) { z.active = false; continue; }
        if (z.type === 'support' && bar.open < z.lowPrice - eps && bar.close < z.lowPrice - eps) z.active = false;
        if (z.type === 'resistance' && bar.open > z.highPrice + eps && bar.close > z.highPrice + eps) z.active = false;
      }

      if (cfg.boundaryMode === 'reset') {
        state = 'neutral';
        holdBars = 0;
        runBars = 0;
        deltaEma = 0;
        smoothScore = 0;
      } else if (i > 0) {
        const prevClose = bars[i - 1].close;
        const gapFrac = prevClose > 0 ? (bar.open - prevClose) / prevClose : 0;
        deltaEma *= 0.45;
        smoothScore *= 0.55;
        if ((state === 'bull_trend' && gapFrac <= -gapResetFrac) || (state === 'bear_trend' && gapFrac >= gapResetFrac)) {
          state = 'neutral';
          holdBars = 0;
          runBars = 0;
          smoothScore = 0;
        }
      }
    }

    curDayVols.push(bar.volume);
    if (bar.range > 0) curDayRanges.push(bar.range);
    const causalMedVol = priorDayMedVol != null
      ? (curDayVols.length >= 6 ? 0.5 * priorDayMedVol + 0.5 * medianOf(curDayVols) : priorDayMedVol)
      : Math.max(1, medianOf(curDayVols));
    const curMedR = medianOf(curDayRanges);
    const causalMedRange = priorDayMedRange != null
      ? (curDayRanges.length >= 6 ? 0.5 * priorDayMedRange + 0.5 * curMedR : priorDayMedRange)
      : Math.max(priceStep * 3, curMedR);

    for (const lv of bar.levels || []) {
      if (lv.totalVol <= 0) continue;
      const bKey = lv.bucketIdx != null ? lv.bucketIdx : Math.round(lv.price / Math.max(1e-6, priceStep));
      const nv = (devBucketVol.get(bKey) || 0) + lv.totalVol;
      devBucketVol.set(bKey, nv);
      if (nv > devPocVol) {
        devPocVol = nv;
        devPocPrice = lv.price;
      }
    }

    // Feature 1: Normalized Bar Delta EMA（Web Base P0-3：封涨停强制偏多、封跌停强制偏空，杜绝跌停翘板画成上升段、涨停砸盘画成下跌段）
    const volWeight = clamp(bar.volume / Math.max(1, causalMedVol), 0.35, 1.8);
    const sealedLimitUp = Boolean(bar.isLimitLocked && bar.hasLimitUpTouch && !bar.isLimitUpBreak);
    const sealedLimitDown = Boolean(bar.isLimitLocked && bar.hasLimitDownTouch && !sealedLimitUp);
    let effDr = clamp(bar.deltaRatio || 0, -1, 1);
    if (sealedLimitUp) effDr = Math.max(0.85, effDr);
    else if (sealedLimitDown) effDr = Math.min(-0.85, effDr);
    const weightedDr = clamp(effDr * Math.sqrt(volWeight), -1, 1);
    deltaEma = (i === 0 || (isNewSession && cfg.boundaryMode === 'reset'))
      ? weightedDr
      : (deltaAlpha * weightedDr + (1 - deltaAlpha) * deltaEma);
    const fDelta = sealedLimitUp ? 0.90 : sealedLimitDown ? -0.90 : Math.tanh(deltaEma / 0.20);

    // Feature 2: Rolling Causal CVD Slope（封板柱绕过反相成交方向失真）
    const cvdBackIdx = cfg.boundaryMode === 'carry'
      ? Math.max(0, i - cfg.cvdSlopeWindow)
      : Math.max(sessionStartIdx, i - cfg.cvdSlopeWindow);
    const spanBars = Math.max(1, i - cvdBackIdx);
    const cvdNow = cfg.boundaryMode === 'carry' ? (bar.cumDeltaContinuous ?? bar.cumDelta) : (bar.cumDeltaDaily ?? bar.cumDelta);
    const cvdPrev = i === cvdBackIdx
      ? (cfg.boundaryMode === 'carry' ? (bar.cvdOpenContinuous ?? bar.cvdOpen ?? 0) : (bar.cvdOpenDaily ?? bar.cvdOpen ?? 0))
      : (cfg.boundaryMode === 'carry' ? (bars[cvdBackIdx].cumDeltaContinuous ?? bars[cvdBackIdx].cumDelta) : (bars[cvdBackIdx].cumDeltaDaily ?? bars[cvdBackIdx].cumDelta));
    const cvdDiff = cvdNow - cvdPrev;
    const fCvd = sealedLimitUp ? 0.90 : sealedLimitDown ? -0.90 : Math.tanh(cvdDiff / Math.max(1, spanBars * causalMedVol * 0.22));

    // Feature 3: Price vs Session VWAP & Causal Developing POC
    const priceScale = Math.max(bar.vwapStd || 0, causalMedRange * 0.70, priceStep * 3);
    const vwapZ = Number.isFinite(bar.vwap) ? (bar.close - bar.vwap) / priceScale : 0;
    const pocZ = (bar.close - devPocPrice) / priceScale;
    const fVwapPoc = Math.tanh((0.60 * vwapZ + 0.40 * pocZ) / 1.15);

    // Feature 4: Rolling 3-bar Imbalance Tilt + Causal Stacked-Zone Hold/Breakout
    const imbStart = Math.max(sessionStartIdx, i - 2);
    let bImb = 0;
    let sImb = 0;
    for (let k = imbStart; k <= i; k += 1) {
      if (!bars[k].isLimitLocked) {
        bImb += bars[k].buyImbalanceCount || 0;
        sImb += bars[k].sellImbalanceCount || 0;
      }
    }
    const imbTilt = (bImb - sImb) / Math.max(2, bImb + sImb);

    let zoneSig = 0;
    for (const z of causalZones) {
      if (!z.active) continue;
      if (z.type === 'support') {
        if (bar.close < z.lowPrice - eps) {
          z.active = false;
          zoneSig -= 0.55;
        } else if (bar.close <= z.highPrice + causalMedRange * 1.5) {
          zoneSig += 0.35;
        }
      } else {
        if (bar.close > z.highPrice + eps) {
          z.active = false;
          zoneSig += 0.55;
        } else if (bar.close >= z.lowPrice - causalMedRange * 1.5) {
          zoneSig -= 0.35;
        }
      }
    }
    if (bar.hasStackedBuy) zoneSig += 0.40;
    if (bar.hasStackedSell) zoneSig -= 0.40;
    const fStack = clamp(0.55 * imbTilt + 0.45 * clamp(zoneSig, -1, 1), -1, 1);

    // Register stacked zones formed on bar i strictly for subsequent bars > i
    if (bar.hasStackedBuy || bar.hasStackedSell) {
      const lvs = bar.levels || [];
      if (bar.hasStackedBuy) {
        const sLvs = lvs.filter(l => l.isStackedBuy);
        if (sLvs.length) {
          causalZones.push({
            type: 'support',
            lowPrice: sLvs[0].price,
            highPrice: sLvs[sLvs.length - 1].price,
            originSession: bar.sessionIndex ?? 0,
            active: true,
          });
        }
      }
      if (bar.hasStackedSell) {
        const sLvs = lvs.filter(l => l.isStackedSell);
        if (sLvs.length) {
          causalZones.push({
            type: 'resistance',
            lowPrice: sLvs[0].price,
            highPrice: sLvs[sLvs.length - 1].price,
            originSession: bar.sessionIndex ?? 0,
            active: true,
          });
        }
      }
    }

    const rawScore = sealedLimitUp
      ? Math.max(0.65, clamp(wD * fDelta + wC * fCvd + wV * fVwapPoc + wS * fStack, -1, 1))
      : sealedLimitDown
        ? Math.min(-0.65, clamp(wD * fDelta + wC * fCvd + wV * fVwapPoc + wS * fStack, -1, 1))
        : clamp(wD * fDelta + wC * fCvd + wV * fVwapPoc + wS * fStack, -1, 1);
    smoothScore = (i === 0 || (isNewSession && cfg.boundaryMode === 'reset'))
      ? rawScore
      : (cfg.scoreAlpha * rawScore + (1 - cfg.scoreAlpha) * smoothScore);
    if (sealedLimitUp) smoothScore = Math.max(0.55, smoothScore);
    else if (sealedLimitDown) smoothScore = Math.min(-0.55, smoothScore);

    const prevState = state;
    if (sealedLimitUp) {
      state = 'bull_trend';
      holdBars = prevState === 'bull_trend' ? holdBars + 1 : 1;
    } else if (sealedLimitDown) {
      state = 'bear_trend';
      holdBars = prevState === 'bear_trend' ? holdBars + 1 : 1;
    } else if (state === 'neutral') {
      if (smoothScore >= enterBull) { state = 'bull_trend'; holdBars = 1; }
      else if (smoothScore <= enterBear) { state = 'bear_trend'; holdBars = 1; }
    } else if (state === 'bull_trend') {
      holdBars += 1;
      const shockBear = smoothScore <= enterBear * cfg.shockMultiplier;
      if (shockBear || (holdBars >= cfg.minHoldBars && smoothScore <= enterBear)) {
        state = 'bear_trend';
        holdBars = 1;
      } else if (holdBars >= cfg.minHoldBars && smoothScore <= exitBull) {
        state = 'neutral';
        holdBars = 0;
      }
    } else {
      holdBars += 1;
      const shockBull = smoothScore >= enterBull * cfg.shockMultiplier;
      if (shockBull || (holdBars >= cfg.minHoldBars && smoothScore >= enterBull)) {
        state = 'bull_trend';
        holdBars = 1;
      } else if (holdBars >= cfg.minHoldBars && smoothScore >= exitBear) {
        state = 'neutral';
        holdBars = 0;
      }
    }

    runBars = (i > 0 && state === prevState && !(isNewSession && cfg.boundaryMode === 'reset')) ? (runBars + 1) : 1;
    const rawTrendFlip = state !== prevState
      ? (state === 'bull_trend' ? 'to_bull' : state === 'bear_trend' ? 'to_bear' : null)
      : null;
    if (rawTrendFlip === 'to_bull' || rawTrendFlip === 'to_bear') flipsCount += 1;

    // Web Base P0-5：严格因果过伸转折微签抑制（已偏离 VWAP >= ±1.2σ 或已消耗 >60% 滚动波段时静音画布 转强/转弱，避免顶部追高/底部杀跌）
    let suppressFlipPill = false;
    if (rawTrendFlip === 'to_bull' || rawTrendFlip === 'to_bear') {
      const winStart = Math.max(0, i - 9);
      let winHi = -Infinity;
      let winLo = Infinity;
      for (let k = winStart; k <= i; k += 1) {
        if (bars[k].high > winHi) winHi = bars[k].high;
        if (bars[k].low < winLo) winLo = bars[k].low;
      }
      const winSpan = winHi - winLo;
      const hasMeaningfulSwing = winSpan >= Math.max(causalMedRange * 1.1, priceStep * 4);
      const swingPos = winSpan > eps ? (bar.close - winLo) / winSpan : 0.5;
      const barVwapZ = (Number.isFinite(bar.vwap) && bar.vwapStd > priceStep * 0.5)
        ? (bar.close - bar.vwap) / bar.vwapStd
        : vwapZ;
      if (rawTrendFlip === 'to_bull') {
        if (barVwapZ >= 1.2 || (hasMeaningfulSwing && swingPos > 0.60)) suppressFlipPill = true;
      } else if (barVwapZ <= -1.2 || (hasMeaningfulSwing && (1 - swingPos) > 0.60)) {
        suppressFlipPill = true;
      }
    }
    const trendFlip = suppressFlipPill ? null : rawTrendFlip;

    if (state === 'bull_trend') bullBars += 1;
    else if (state === 'bear_trend') bearBars += 1;
    else neutralBars += 1;

    const score100 = roundN(smoothScore * 100, 1);
    barStates[i] = {
      barIndex: i,
      trendRegime: state,
      trendScore: score100,
      trendFlip,
      rawTrendFlip,
      suppressFlipPill,
      trendRunBars: runBars,
    };
  }

  const trendSegments = [];
  let segStart = 0;
  for (let i = 1; i <= n; i += 1) {
    if (i === n || barStates[i].trendRegime !== barStates[segStart].trendRegime) {
      const endIdx = i - 1;
      const regime = barStates[segStart].trendRegime;
      const sBar = bars[segStart];
      const eBar = bars[endIdx];
      let netDelta = 0;
      let netAmountCny = 0;
      let scoreSum = 0;
      for (let k = segStart; k <= endIdx; k += 1) {
        netDelta += bars[k].delta || 0;
        netAmountCny += bars[k].netAmountCny || 0;
        scoreSum += barStates[k].trendScore || 0;
      }
      const chgPct = sBar.close > 0 ? round2(((eBar.close - sBar.close) / sBar.close) * 100) : 0;
      trendSegments.push({
        id: `ts-${sBar.sessionIndex ?? 0}-${segStart}`,
        regime,
        startBarIndex: segStart,
        endBarIndex: endIdx,
        barCount: endIdx - segStart + 1,
        startPrice: sBar.close,
        endPrice: eBar.close,
        changePct: chgPct,
        returnPct: chgPct,
        netDelta,
        netDeltaHands: netDelta,
        netAmountCny: round2(netAmountCny),
        avgScore: roundN(scoreSum / (endIdx - segStart + 1), 1),
        startDate: sBar.tradeDate || '',
        endDate: eBar.tradeDate || '',
        startLabel: sBar.shortDate ? `${sBar.shortDate} ${sBar.label}` : sBar.label,
        endLabel: eBar.shortDate ? `${eBar.shortDate} ${eBar.label}` : eBar.label,
      });
      segStart = i;
    }
  }

  const lastSt = barStates[n - 1];
  const effSessions = Math.max(1, sessionCount || 1);
  const currentLabel = TREND_REGIME_LABELS[lastSt.trendRegime] || '多空过渡';
  const currentTone = lastSt.trendRegime === 'bull_trend' ? 'bull' : lastSt.trendRegime === 'bear_trend' ? 'bear' : 'neutral';
  const trendSummary = {
    currentRegime: lastSt.trendRegime,
    rawRegime: lastSt.trendRegime,
    currentPhase: lastSt.trendRegime,
    label: currentLabel,
    currentLabel,
    currentRegimeLabel: currentLabel,
    tone: currentTone,
    reconciled: false,
    runBars: lastSt.trendRunBars,
    currentRunBars: lastSt.trendRunBars,
    flipsCount,
    flipCount: flipsCount,
    avgFlipsPerDay: round2(flipsCount / effSessions),
    score: lastSt.trendScore,
    currentScore: lastSt.trendScore,
    bullBars,
    bearBars,
    neutralBars,
    preset: cfg.preset || '15m',
  };

  return { barStates, trendSegments, trendSummary };
}

function resolveSweepConfig(cfg, explicitConfig = null) {
  const presetKey = ORDERFLOW_SWEEP_PRESETS[cfg?.sweepPreset] ? cfg.sweepPreset : 'institutional_strict';
  const base = ORDERFLOW_SWEEP_PRESETS[presetKey];
  const exp = explicitConfig && typeof explicitConfig === 'object' ? explicitConfig : {};
  const windowMs = exp.sweepWindowMs != null ? Math.max(3000, Number(exp.sweepWindowMs)) : base.windowMs;
  const cooldownMs = exp.sweepCooldownMs != null ? Math.max(1000, Number(exp.sweepCooldownMs)) : base.cooldownMs;
  return {
    preset: presetKey,
    windowMs,
    windowSec: windowMs / 1000,
    minLevels: exp.sweepMinLevels != null ? Math.max(2, Math.round(Number(exp.sweepMinLevels))) : base.minLevels,
    minMoveBps: exp.sweepMinMoveBps != null ? Math.max(0, Number(exp.sweepMinMoveBps)) : base.minMoveBps,
    minPriorRangeFrac: exp.sweepMinPriorRangeFrac != null ? Math.max(0, Number(exp.sweepMinPriorRangeFrac)) : base.minPriorRangeFrac,
    minPurity: exp.sweepMinPurity != null ? clamp(Number(exp.sweepMinPurity), 0.5, 1.0) : base.minPurity,
    minProgressRatio: exp.sweepMinProgressRatio != null ? clamp(Number(exp.sweepMinProgressRatio), 0.2, 1.0) : base.minProgressRatio,
    minAbsAmountCny: exp.sweepMinAbsAmountCny != null ? Math.max(0, Number(exp.sweepMinAbsAmountCny)) : base.minAbsAmountCny,
    p95TickAmtMult: exp.sweepP95TickAmtMult != null ? Math.max(0, Number(exp.sweepP95TickAmtMult)) : base.p95TickAmtMult,
    advFractionBps: exp.sweepAdvFractionBps != null ? Math.max(0, Number(exp.sweepAdvFractionBps)) : base.advFractionBps,
    cooldownMs,
    cooldownSec: cooldownMs / 1000,
    exhaustionVwapStd: exp.sweepExhaustionVwapStd != null ? Math.max(0.5, Number(exp.sweepExhaustionVwapStd)) : base.exhaustionVwapStd,
  };
}

function computeDayTickLiquidityBaseline(dayTicks, lotSize = 100) {
  const amts = [];
  let totalAmountCny = 0;
  let totalHands = 0;
  let dayHigh = -Infinity;
  let dayLow = Infinity;
  for (let i = 0; i < dayTicks.length; i += 1) {
    const t = dayTicks[i];
    if (!t || t.volumeHands <= 0) continue;
    const amt = t.price * t.volumeHands * lotSize;
    totalAmountCny += amt;
    totalHands += t.volumeHands;
    if (!t.isAuction) {
      amts.push(amt);
      if (t.price > dayHigh) dayHigh = t.price;
      if (t.price < dayLow) dayLow = t.price;
    }
  }
  amts.sort((a, b) => a - b);
  const dayRangePct = (Number.isFinite(dayHigh) && Number.isFinite(dayLow) && dayLow > 0)
    ? clamp((dayHigh - dayLow) / dayLow, 0.005, 0.22)
    : 0.025;
  return {
    totalAmountCny,
    totalHands,
    dayRangePct,
    p50TickAmt: amts.length ? quantile(amts, 0.50) : 50_000,
    p95TickAmt: amts.length ? quantile(amts, 0.95) : 100_000,
  };
}

// V4 算法 #2：严格因果波动率+流动性自适应连续扫单检测器（SWEEPS）
export function detectContinuousSweeps({
  sessionTicksWithBar = [],
  sessionIndex = 0,
  tradeDate = '',
  shortDate = '',
  tickSize = 0.01,
  lotSize = 100,
  limitUp = null,
  limitDown = null,
  priorBaseline = null,
  coldStartFloorCny = null,
  coldStartRangePct = 0.025,
  priorLevels = null,
  config = null,
} = {}) {
  const cfg = config && config.windowSec != null ? config : resolveSweepConfig({ ...DEFAULT_ORDERFLOW_CONFIG, ...(config || {}) }, config);
  const n = sessionTicksWithBar.length;
  const decimals = priceDecimals(tickSize);
  const eps = tickSize * 0.5;
  const priceScale = tickSize < 0.01 ? 1000 : 100;

  // 严格因果金额门槛：多日使用前已完成交易日基线；单日冷启动回退至大单门槛 0.65x
  let effectiveFloorCny;
  let priorRangePct;
  if (priorBaseline) {
    effectiveFloorCny = Math.round(Math.max(
      cfg.minAbsAmountCny,
      cfg.p95TickAmtMult * (priorBaseline.p95TickAmt || 0),
      (cfg.advFractionBps * 1e-4) * (priorBaseline.totalAmountCny || 0),
    ));
    priorRangePct = priorBaseline.dayRangePct || 0.025;
  } else {
    const coldMult = cfg.preset === 'institutional_strict' ? 0.65 : 0.45;
    effectiveFloorCny = Math.round(Math.max(
      cfg.minAbsAmountCny,
      coldStartFloorCny != null ? coldMult * coldStartFloorCny : 0,
    ));
    priorRangePct = clamp(Number(coldStartRangePct) || 0.025, 0.005, 0.22);
  }

  if (n < cfg.minLevels) return { sweeps: [], effectiveFloorCny };

  // 逐笔因果跟踪日内 VWAP / σ 与运行高低点
  const validIdx = [];
  let cumPV = 0;
  let cumP2V = 0;
  let cumVol = 0;
  let runHigh = -Infinity;
  let runLow = Infinity;
  const tickVwap = new Float64Array(n);
  const tickVwapStd = new Float64Array(n);
  const tickPrevHigh = new Float64Array(n);
  const tickPrevLow = new Float64Array(n);

  for (let i = 0; i < n; i += 1) {
    const { tick: t } = sessionTicksWithBar[i];
    const sec = t.secOfDay ?? SEC_MORNING_OPEN;
    const p = t.price;
    const h = t.volumeHands;
    const isAuc = Boolean(t.isAuction) || sec < SEC_MORNING_OPEN || sec >= SEC_CLOSE_AUCTION;

    tickPrevHigh[i] = runHigh;
    tickPrevLow[i] = runLow;

    if (!isAuc && h > 0) {
      cumVol += h;
      cumPV += p * h;
      cumP2V += p * p * h;
      if (p > runHigh) runHigh = p;
      if (p < runLow) runLow = p;
    }
    const vw = cumVol > 0 ? cumPV / cumVol : p;
    const vr = cumVol > 0 ? Math.max(0, cumP2V / cumVol - vw * vw) : 0;
    tickVwap[i] = vw;
    tickVwapStd[i] = Math.sqrt(vr);

    if (isAuc || h <= 0) continue;
    const isLockedUp = limitUp != null && p >= limitUp - eps;
    const isLockedDn = limitDown != null && p <= limitDown + eps;
    if (isLockedUp || isLockedDn) continue;
    validIdx.push(i);
  }

  const m = validIdx.length;
  if (m < cfg.minLevels) return { sweeps: [], effectiveFloorCny };

  const sweeps = [];
  let seq = 0;
  let lastBuySec = -1e9;
  let lastSellSec = -1e9;

  const priceCounts = new Map();
  let L = 0;
  let winBuyVol = 0;
  let winSellVol = 0;
  let winTotVol = 0;
  let winAmtCny = 0;

  const addTick = (ti) => {
    const t = sessionTicksWithBar[ti].tick;
    const pInt = Math.round(t.price * priceScale);
    const h = t.volumeHands;
    priceCounts.set(pInt, (priceCounts.get(pInt) || 0) + 1);
    winTotVol += h;
    winAmtCny += t.price * h * lotSize;
    if (t.side === 1) winBuyVol += h;
    else if (t.side === -1) winSellVol += h;
  };
  const removeTick = (ti) => {
    const t = sessionTicksWithBar[ti].tick;
    const pInt = Math.round(t.price * priceScale);
    const h = t.volumeHands;
    const cnt = (priceCounts.get(pInt) || 1) - 1;
    if (cnt <= 0) priceCounts.delete(pInt);
    else priceCounts.set(pInt, cnt);
    winTotVol -= h;
    winAmtCny -= t.price * h * lotSize;
    if (t.side === 1) winBuyVol -= h;
    else if (t.side === -1) winSellVol -= h;
  };

  for (let R = 0; R < m; R += 1) {
    const rTi = validIdx[R];
    const rItem = sessionTicksWithBar[rTi];
    const rSec = rItem.tick.secOfDay ?? SEC_MORNING_OPEN;
    addTick(rTi);

    while (L < R && (rSec - (sessionTicksWithBar[validIdx[L]].tick.secOfDay ?? SEC_MORNING_OPEN)) > cfg.windowSec) {
      removeTick(validIdx[L]);
      L += 1;
    }

    if (priceCounts.size < cfg.minLevels) continue;
    if (winAmtCny < effectiveFloorCny || winTotVol <= 0) continue;

    const lTi = validIdx[L];
    const lTick = sessionTicksWithBar[lTi].tick;
    const rTick = rItem.tick;
    const startPrice = lTick.price;
    const endPrice = rTick.price;
    const diff = endPrice - startPrice;
    if (Math.abs(diff) < (cfg.minLevels - 1) * tickSize - 1e-9) continue;

    const dir = diff > 0 ? 1 : -1;
    const minMoveAbs = Math.max(
      (cfg.minLevels - 1) * tickSize,
      startPrice * (cfg.minMoveBps / 10000),
      cfg.minPriorRangeFrac > 0 ? startPrice * priorRangePct * cfg.minPriorRangeFrac : 0,
    );
    if (Math.abs(diff) < minMoveAbs - 1e-9) continue;

    const purity = dir === 1 ? (winBuyVol / winTotVol) : (winSellVol / winTotVol);
    if (purity < cfg.minPurity) continue;

    let wMin = Infinity;
    let wMax = -Infinity;
    for (let k = L; k <= R; k += 1) {
      const pk = sessionTicksWithBar[validIdx[k]].tick.price;
      if (pk < wMin) wMin = pk;
      if (pk > wMax) wMax = pk;
    }
    const span = wMax - wMin;
    if (span <= 1e-9 || Math.abs(diff) / span < cfg.minProgressRatio) continue;

    if (dir === 1 && (rSec - lastBuySec) < cfg.cooldownSec) continue;
    if (dir === -1 && (rSec - lastSellSec) < cfg.cooldownSec) continue;

    // 严格因果语境标签（仅用 rTi 时刻及之前已知量）
    const vw = tickVwap[rTi];
    const vStd = Math.max(tickVwapStd[rTi], startPrice * 0.003);
    const pHi = tickPrevHigh[lTi];
    const pLo = tickPrevLow[lTi];
    const prevHigh = priorLevels?.prevHigh ?? null;
    const prevLow = priorLevels?.prevLow ?? null;
    const priorVah = priorLevels?.priorVah ?? null;
    const priorVal = priorLevels?.priorVal ?? null;

    let sweepTag = 'normal_sweep';
    if (dir === 1) {
      const isExtendedBuy = endPrice > vw + cfg.exhaustionVwapStd * vStd;
      const brokeKeyRes = (prevHigh != null && startPrice <= prevHigh + eps && endPrice > prevHigh + eps)
        || (priorVah != null && startPrice <= priorVah + eps && endPrice > priorVah + eps)
        || (Number.isFinite(pHi) && rSec >= 35100 && startPrice <= pHi + eps && endPrice > pHi + eps)
        || (startPrice <= vw + eps && endPrice > vw + eps);
      if (isExtendedBuy) sweepTag = 'exhaustion_sweep';
      else if (brokeKeyRes) sweepTag = 'breakout_sweep';
    } else {
      const isExtendedSell = endPrice < vw - cfg.exhaustionVwapStd * vStd;
      const brokeMajorSup = (prevLow != null && startPrice >= prevLow - eps && endPrice < prevLow - eps)
        || (priorVal != null && startPrice >= priorVal - eps && endPrice < priorVal - eps)
        || (Number.isFinite(pLo) && rSec >= 35100 && startPrice >= pLo - eps && endPrice < pLo - eps);
      const brokeVwap = startPrice >= vw - eps && endPrice < vw - eps;
      const nearRes = (startPrice >= vw + 0.5 * vStd)
        || (prevHigh != null && Math.abs(startPrice - prevHigh) / startPrice <= 0.006)
        || (priorVah != null && Math.abs(startPrice - priorVah) / startPrice <= 0.006)
        || (Number.isFinite(pHi) && rSec >= 35100 && Math.abs(startPrice - pHi) / startPrice <= 0.006);
      if (nearRes && !brokeMajorSup && !isExtendedSell) sweepTag = 'resistance_sell_sweep';
      else if (brokeMajorSup || brokeVwap) sweepTag = 'support_sell_sweep';
      else if (isExtendedSell) sweepTag = 'exhaustion_sweep';
      else if (nearRes) sweepTag = 'resistance_sell_sweep';
    }

    const durationMs = Math.max(0, (rSec - (lTick.secOfDay ?? rSec)) * 1000);
    const barIndex = rItem.barIndex;
    const sweepLabel = (sweepTag === 'exhaustion_sweep' && dir === -1)
      ? '低位急砸扫单·观察承接'
      : (SWEEP_TAG_LABELS_INTERNAL[sweepTag] || '连续扫单');
    sweeps.push({
      id: `sw-${tradeDate}-${barIndex}-${++seq}`,
      barIndex,
      sessionIndex,
      tradeDate,
      shortDate: shortDate || shortDateOf(tradeDate),
      time: rTick.time || formatSecToTime(rSec, true),
      secOfDay: rSec,
      side: dir,
      direction: dir === 1 ? 'buy' : 'sell',
      levelCount: priceCounts.size,
      startPrice: roundN(startPrice, decimals),
      endPrice: roundN(endPrice, decimals),
      moveBps: roundN(((diff / startPrice) * 10000), 1),
      volumeHands: winTotVol,
      amountCny: Math.round(winAmtCny),
      deltaHands: winBuyVol - winSellVol,
      purity: roundN(purity, 3),
      durationMs,
      sweepTag,
      sweepLabel,
      isExhaustionWarning: sweepTag === 'exhaustion_sweep' && dir === 1,
      effectiveFloorCny,
    });

    if (dir === 1) lastBuySec = rSec;
    else lastSellSec = rSec;

    while (L <= R) {
      removeTick(validIdx[L]);
      L += 1;
    }
  }

  return { sweeps, effectiveFloorCny };
}

function buildDecisionLayer({
  allBars,
  latestDayBars,
  stackedZones,
  absorptionZones,
  sessionProfile,
  dailyProfiles,
  sessionBreaks,
  referenceLevels,
  opportunities,
  limitBoard,
  medianBarRange,
  priceStep,
  tickSize,
  decimals,
  eps,
  decisionWeights = [25, 25, 25, 25],
  hasImbalanceData = null,
  profitRatio = null,
}) {
  const latest = latestDayBars[latestDayBars.length - 1];
  const unlockedBars = latestDayBars.filter(b => !b.isLimitLocked);
  const deltaBars = unlockedBars.length > 0 ? unlockedBars : latestDayBars;

  // Web Base P0-4：当视图缺乏逐档失衡与堆积带（如 分时球 与 20日宏观）时，剔除 40% 死权重并重分配至有效因子，恢复 0–100 完整动态区分度
  const imbAvailable = hasImbalanceData != null
    ? Boolean(hasImbalanceData)
    : (stackedZones.length > 0 || deltaBars.some(b => (b.buyImbalanceCount || 0) > 0 || (b.sellImbalanceCount || 0) > 0 || (Array.isArray(b.levels) && b.levels.length > 0)));

  const dw = Array.isArray(decisionWeights) && decisionWeights.length === 4 ? decisionWeights : [25, 25, 25, 25];
  let w1 = dw[0];
  let w2 = dw[1];
  let w3 = dw[2];
  let w4 = dw[3];
  if (!imbAvailable && w2 > 0) {
    w1 = 55;
    w2 = 0;
    w3 = 20;
    w4 = 25;
  }

  // 1. 主动买力因子 (默认 0–40，无失衡视图 0–55)：锚定最新交易日且剔除封板柱
  let effSumDelta = 0;
  let effSumVol = 0;
  for (const b of deltaBars) {
    effSumDelta += b.delta;
    effSumVol += b.volume;
  }
  const effCumDr = effSumVol > 0 ? effSumDelta / effSumVol : 0;
  const last4DeltaBars = deltaBars.slice(-4);
  let last4Delta = 0;
  let last4Vol = 0;
  for (const b of last4DeltaBars) {
    last4Delta += b.delta;
    last4Vol += b.volume;
  }
  const last4Dr = last4Vol > 0 ? last4Delta / last4Vol : 0;
  const u1 = 0.5 + 0.5 * Math.tanh((0.55 * effCumDr + 0.45 * last4Dr) / 0.18);
  const s1 = roundN(u1 * w1, 2);

  // 2. 失衡堆积优势因子 (默认 0–40，无失衡视图权重为 0 并移出因子列表)
  const actSupW = stackedZones
    .filter(z => z.active && z.type === 'support')
    .reduce((s, z) => s + (z.quality === 'high' ? 1.5 : 1.0) * (z.isCarryOver ? 0.85 : 1.0), 0);
  const actResW = stackedZones
    .filter(z => z.active && z.type === 'resistance')
    .reduce((s, z) => s + (z.quality === 'high' ? 1.5 : 1.0) * (z.isCarryOver ? 0.85 : 1.0), 0);
  const last6Unlocked = deltaBars.slice(-6);
  let buyImb6 = 0;
  let sellImb6 = 0;
  for (const b of last6Unlocked) {
    buyImb6 += b.buyImbalanceCount || 0;
    sellImb6 += b.sellImbalanceCount || 0;
  }
  const imbTilt = (buyImb6 - sellImb6) / Math.max(3, buyImb6 + sellImb6);
  const stackTilt = clamp((actSupW - actResW) / 2, -1, 1);
  const u2 = 0.5 + 0.5 * clamp(0.55 * stackTilt + 0.45 * imbTilt, -1, 1);
  const s2 = w2 > 0 ? roundN(u2 * w2, 2) : 0;

  // 3. POC 重心迁移因子 (默认 0–10，无失衡视图 0–20)
  const scaleDen = Math.max(latest.vwapStd || 0, medianBarRange || 0, priceStep * 4);
  const halfCut = Math.max(1, Math.floor(latestDayBars.length / 2));
  const earlyBars = latestDayBars.slice(0, halfCut);
  const recent4Bars = latestDayBars.slice(-Math.min(4, latestDayBars.length));
  const avgPocEarly = earlyBars.reduce((s, b) => s + b.pocPrice, 0) / earlyBars.length;
  const avgPocLast4 = recent4Bars.reduce((s, b) => s + b.pocPrice, 0) / recent4Bars.length;
  const pocSlope = (avgPocLast4 - avgPocEarly) / scaleDen;
  const sessionVpoc = sessionProfile?.pocPrice ?? latest.pocPrice;
  const closeVsVpoc = (latest.close - sessionVpoc) / scaleDen;
  const u3 = 0.5 + 0.5 * Math.tanh((0.55 * pocSlope + 0.45 * closeVsVpoc) / 1.2);
  const s3 = roundN(u3 * w3, 2);

  // 4. VWAP 与价值区位置因子 (默认 0–10，无失衡视图 0–25)
  const vwapZ = latest.vwapStd > 1e-6
    ? (latest.close - latest.vwap) / latest.vwapStd
    : (latest.close > latest.vwap + eps ? 0.6 : latest.close < latest.vwap - eps ? -0.6 : 0);
  const vah = sessionProfile?.vah ?? latest.high;
  const val = sessionProfile?.val ?? latest.low;
  const vaHalf = Math.max(priceStep, (vah - val) / 2);
  const vaPos = clamp((latest.close - (val + vah) / 2) / vaHalf, -2, 2);
  const u4 = 0.5 + 0.5 * Math.tanh((0.60 * vwapZ + 0.40 * vaPos) / 1.3);
  const s4 = roundN(u4 * w4, 2);

  const strengthScore = clamp(Math.round(s1 + s2 + s3 + s4), 0, 100);

  const factors = [
    {
      key: 'delta_cvd',
      label: '主动买力(Delta/CVD)',
      score: s1,
      maxScore: w1,
      tone: u1 >= 0.60 ? 'bull' : u1 <= 0.40 ? 'bear' : 'neutral',
      detail: `有效净买占比 ${(effCumDr * 100).toFixed(1)}%，近期动量 ${(last4Dr * 100).toFixed(1)}%`,
    },
    ...(w2 > 0 ? [{
      key: 'imbalance_stack',
      label: '失衡堆积优势',
      score: s2,
      maxScore: w2,
      tone: u2 >= 0.60 ? 'bull' : u2 <= 0.40 ? 'bear' : 'neutral',
      detail: `有效买堆 ${stackedZones.filter(z => z.active && z.type === 'support').length} 条 / 卖堆 ${stackedZones.filter(z => z.active && z.type === 'resistance').length} 条，近6柱失衡 ${buyImb6}:${sellImb6}`,
    }] : []),
    {
      key: 'poc_migration',
      label: 'POC重心迁移',
      score: s3,
      maxScore: w3,
      tone: u3 >= 0.60 ? 'bull' : u3 <= 0.40 ? 'bear' : 'neutral',
      detail: `日内VPOC ${fmtPrice(sessionVpoc, decimals)}，近期重心均值 ${fmtPrice(avgPocLast4, decimals)}`,
    },
    {
      key: 'vwap_va',
      label: 'VWAP与价值区位置',
      score: s4,
      maxScore: w4,
      tone: u4 >= 0.60 ? 'bull' : u4 <= 0.40 ? 'bear' : 'neutral',
      detail: `现价 ${fmtPrice(latest.close, decimals)}，VWAP ${fmtPrice(latest.vwap, decimals)}，价值区 ${fmtPrice(val, decimals)}–${fmtPrice(vah, decimals)}`,
    },
  ];

  // P1-5 修复：彻底消除 regime 在 last4Dr ∈ (0.02, 0.06) 的逻辑死区，并去掉文案中冗余的“（力道分 XX/100）”
  let dayHigh = -Infinity;
  let dayLow = Infinity;
  for (const b of latestDayBars) {
    if (b.high > dayHigh) dayHigh = b.high;
    if (b.low < dayLow) dayLow = b.low;
  }
  const daySpan = dayHigh - dayLow;
  const closeInDayPos = daySpan > eps ? clamp((latest.close - dayLow) / daySpan, 0, 1) : 0.5;
  const dayRangePosition = roundN(closeInDayPos, 3);

  const latestSessIdx = latest.sessionIndex;
  const recentWindowStart = Math.max(latestDayBars[0].index, latest.index - 4);
  const recentBullStrong = opportunities.some(o => o.barIndex >= recentWindowStart && o.direction === 'bull' && o.convictionScore >= 68);
  const recentBearStrong = opportunities.some(o => o.barIndex >= recentWindowStart && o.direction === 'bear' && o.convictionScore >= 68);
  const latestDayAbs = absorptionZones.filter(z => z.sessionIndex === latestSessIdx);
  const recentBottomAbs = latestDayAbs.some(z => z.absorptionContext === 'bottom_accumulation' && latest.index - z.endBarIndex <= 4);
  const recentTopAbs = latestDayAbs.some(z => z.absorptionContext === 'top_distribution' && latest.index - z.endBarIndex <= 4);
  const activeCoilAbs = latestDayAbs.some(z => z.status === 'active' && latest.index - z.endBarIndex <= 2);

  const bullExhausted = last4Dr <= -0.06 && latest.close > latest.vwap + 0.5 * (latest.vwapStd || 0);
  const bearBouncing = last4Dr >= 0.06 && latest.close < latest.vwap - 0.5 * (latest.vwapStd || 0);

  // Web Base P0-D：严禁在下半区或下跌日 (-0.3% 以下) 输出“高位滞涨派发”，必须真正处于日内上 35% (>=0.65) 且不低于均价线！
  const latestSessBreak = Array.isArray(sessionBreaks) && sessionBreaks.length > 0 ? sessionBreaks[sessionBreaks.length - 1] : null;
  const latestDayChgPct = (latestSessBreak?.preClose > 0 && Number.isFinite(latest.close))
    ? ((latest.close - latestSessBreak.preClose) / latestSessBreak.preClose) * 100
    : null;
  const isGenuineHighZone = closeInDayPos >= 0.65
    && latest.close >= latest.vwap - 0.1 * (latest.vwapStd || 0)
    && (latestDayChgPct == null || latestDayChgPct >= -0.3);

  let regime;
  if (limitBoard.limitUp != null && latest.hasLimitUpTouch && latest.close >= limitBoard.limitUp - eps) {
    regime = {
      code: 'limit_up_sealed',
      label: '涨停封板·监控抛压',
      tone: 'warn',
      summary: `封住涨停价 ${fmtPrice(limitBoard.limitUp, decimals)}，累计炸板抛压 ${limitBoard.limitUpBreakSellVol} 手，常规失衡已保护。`,
    };
  } else if (limitBoard.limitDown != null && latest.hasLimitDownTouch && latest.close <= limitBoard.limitDown + eps) {
    regime = {
      code: 'limit_down_sealed',
      label: '跌停封板·警惕流动风险',
      tone: 'bear',
      summary: `封住跌停价 ${fmtPrice(limitBoard.limitDown, decimals)}，累计翘板承接 ${limitBoard.limitDownLiftBuyVol} 手，切忌盲目抄底。`,
    };
  } else if (strengthScore >= 64 && latest.close >= latest.vwap - eps && !bullExhausted) {
    regime = {
      code: 'bull_initiative',
      label: '多头主动推进',
      tone: 'bull',
      summary: '主动买力与量能重心同步走强，现价站稳 VWAP 上方。',
    };
  } else if (strengthScore <= 38 && latest.close <= latest.vwap + eps && !bearBouncing) {
    regime = {
      code: 'bear_initiative',
      label: '空头主动打压',
      tone: 'bear',
      summary: '主动抛压占优且重心下移，现价受制于 VWAP 下方。',
    };
  } else if (
    (strengthScore <= 42 && bearBouncing)
    || ((recentBullStrong || recentBottomAbs) && closeInDayPos <= 0.55)
  ) {
    regime = {
      code: 'bottom_accumulation',
      label: '低位吸筹筑底',
      tone: 'bull',
      summary: '低位出现主动买盘承接与吸筹迹象，关注能否放量站稳均价线。',
    };
  } else if ((recentBearStrong || recentTopAbs) && isGenuineHighZone) {
    regime = {
      code: 'top_distribution',
      label: '高位滞涨派发',
      tone: 'bear',
      summary: '高位区出现派发与受困抛压信号，切忌情绪化追涨。',
    };
  } else if (activeCoilAbs) {
    regime = {
      code: 'absorption_coil',
      label: '窄幅吸收蓄势',
      tone: 'warn',
      summary: '盘面处于高量窄幅换手吸收阶段，静待放量带失衡突破方向。',
    };
  } else {
    regime = {
      code: 'balanced_wait',
      label: '均衡震荡·观望',
      tone: 'neutral',
      summary: '多空力量相对均衡，缺乏最小压力点，宜等待关键位放量表态。',
    };
  }

  // P0-2 修复：严格约束支撑锚点 <= latest.close、阻力锚点 >= latest.close，绝不倒置！
  const supportCandidates = [];
  const resistanceCandidates = [];
  const addLevelCand = (list, label, lo, hi, sourceType, prio, strength) => {
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return;
    const isSup = list === supportCandidates;
    let anchor;
    if (isSup) {
      if (lo > latest.close + eps) return;
      anchor = hi <= latest.close + eps ? Math.min(hi, latest.close) : lo;
      if (anchor > latest.close + eps) return;
    } else {
      if (hi < latest.close - eps) return;
      anchor = lo >= latest.close - eps ? Math.max(lo, latest.close) : hi;
      if (anchor < latest.close - eps) return;
    }
    const dist = anchor - latest.close;
    const rawPct = latest.close > 0 ? round2((dist / latest.close) * 100) : 0;
    const distPct = isSup ? Math.min(0, rawPct) : Math.max(0, rawPct);
    const distTicks = Math.round(Math.abs(dist) / tickSize);
    list.push({
      label,
      price: roundN(anchor, decimals),
      priceRange: [roundN(lo, decimals), roundN(hi, decimals)],
      sourceType,
      distancePct: distPct,
      distanceTicks: distTicks,
      strength,
      _prio: prio,
      _absPct: Math.abs(distPct),
    });
  };

  for (const z of stackedZones) {
    if (!z.active) continue;
    const zLabel = z.isCarryOver
      ? (z.type === 'support' ? '跨日买方堆积支撑' : '跨日卖方堆积阻力')
      : (z.type === 'support' ? '买方堆积支撑带' : '卖方堆积阻力带');
    if (z.type === 'support' && z.lowPrice <= latest.close + eps) {
      addLevelCand(supportCandidates, zLabel, z.lowPrice, Math.min(z.highPrice, latest.close), 'stacked', 1, z.quality === 'high' ? 'strong' : 'normal');
    } else if (z.type === 'resistance' && z.highPrice >= latest.close - eps) {
      addLevelCand(resistanceCandidates, zLabel, Math.max(z.lowPrice, latest.close), z.highPrice, 'stacked', 1, z.quality === 'high' ? 'strong' : 'normal');
    }
  }
  if (sessionProfile) {
    if (sessionProfile.val <= latest.close + eps) {
      addLevelCand(supportCandidates, '今日价值下沿(VAL)', sessionProfile.val, sessionProfile.val, 'value_area', 2, 'strong');
    }
    if (sessionProfile.vah >= latest.close - eps) {
      addLevelCand(resistanceCandidates, '今日价值上沿(VAH)', sessionProfile.vah, sessionProfile.vah, 'value_area', 2, 'strong');
    }
    if (sessionProfile.pocPrice <= latest.close - priceStep * 0.5) {
      addLevelCand(supportCandidates, '日内筹码重心(VPOC)', sessionProfile.pocPrice, sessionProfile.pocPrice, 'value_area', 2, 'strong');
    } else if (sessionProfile.pocPrice >= latest.close + priceStep * 0.5) {
      addLevelCand(resistanceCandidates, '日内筹码重心(VPOC)', sessionProfile.pocPrice, sessionProfile.pocPrice, 'value_area', 2, 'strong');
    }
  }
  if (Number.isFinite(latest.vwap)) {
    if (latest.vwap <= latest.close - priceStep * 0.5) {
      addLevelCand(supportCandidates, '日内VWAP均价线', latest.vwap, latest.vwap, 'vwap', 3, 'normal');
    } else if (latest.vwap >= latest.close + priceStep * 0.5) {
      addLevelCand(resistanceCandidates, '日内VWAP均价线', latest.vwap, latest.vwap, 'vwap', 3, 'normal');
    }
  }
  const keyWhitelist = new Set(['prevHigh', 'prevLow', 'prevClose', 'priorVah', 'priorVal', 'priorPoc', 'openingRangeHigh', 'openingRangeLow', 'support', 'resistance']);
  for (const r of referenceLevels) {
    if (!keyWhitelist.has(r.key)) continue;
    if (r.price <= latest.close - priceStep * 0.5) {
      addLevelCand(supportCandidates, `关键位·${r.label}`, r.price, r.price, 'key_level', 4, r.priority >= 9 ? 'strong' : 'normal');
    } else if (r.price >= latest.close + priceStep * 0.5) {
      addLevelCand(resistanceCandidates, `关键位·${r.label}`, r.price, r.price, 'key_level', 4, r.priority >= 9 ? 'strong' : 'normal');
    }
  }
  // P0-2 核心修复：吸收区下沿支撑仅传 (low, low)，上沿阻力仅传 (high, high)
  for (const az of latestDayAbs) {
    if (az.lowPrice <= latest.close - priceStep * 0.5) {
      addLevelCand(supportCandidates, `${az.contextLabel}区下沿`, az.lowPrice, az.lowPrice, 'absorption', 5, 'normal');
    }
    if (az.highPrice >= latest.close + priceStep * 0.5) {
      addLevelCand(resistanceCandidates, `${az.contextLabel}区上沿`, az.highPrice, az.highPrice, 'absorption', 5, 'normal');
    }
  }

  const pickNearest = list => {
    if (!list.length) return null;
    list.sort((a, b) => {
      if (Math.abs(a._absPct - b._absPct) <= 0.3) return (a._prio - b._prio) || (a._absPct - b._absPct);
      return a._absPct - b._absPct;
    });
    const { _prio, _absPct, ...clean } = list[0];
    return clean;
  };
  const nearestSupport = pickNearest(supportCandidates);
  const nearestResistance = pickNearest(resistanceCandidates);

  // 多日结构上下文（仅 sessions >= 2 时构建）
  let multiDayContext = null;
  if (sessionBreaks.length >= 2) {
    const priorIdx = sessionBreaks.length - 2;
    const priorProf = dailyProfiles[priorIdx] || null;
    const priorBreak = sessionBreaks[priorIdx];
    const pVah = priorProf?.vah ?? null;
    const pVal = priorProf?.val ?? null;
    const pPoc = priorProf?.pocPrice ?? null;
    let priceVsPriorVa = null;
    if (pVah != null && pVal != null) {
      if (latest.close > pVah + eps) priceVsPriorVa = 'above_prior_vah';
      else if (latest.close < pVal - eps) priceVsPriorVa = 'below_prior_val';
      else priceVsPriorVa = 'inside_prior_va';
    }
    const mdCvdNet = allBars[allBars.length - 1].cumDeltaContinuous;
    const mdVol = allBars.reduce((s, b) => s + b.volume, 0);
    const mdCvdRatio = mdVol > 0 ? mdCvdNet / mdVol : 0;
    multiDayContext = {
      sessionCount: sessionBreaks.length,
      dateRange: [sessionBreaks[0].tradeDate, sessionBreaks[sessionBreaks.length - 1].tradeDate],
      priorDayDate: priorBreak.tradeDate,
      priorVah: pVah,
      priorVal: pVal,
      priorPoc: pPoc,
      priceVsPriorVa,
      multiDayCvdNet: mdCvdNet,
      multiDayCvdTrend: mdCvdRatio >= 0.03 ? 'up' : mdCvdRatio <= -0.03 ? 'down' : 'flat',
      carryOverSupportCount: stackedZones.filter(z => z.active && z.isCarryOver && z.type === 'support').length,
      carryOverResistanceCount: stackedZones.filter(z => z.active && z.isCarryOver && z.type === 'resistance').length,
      hasInferredHistorySessions: sessionBreaks.some(sb => sb.directionFidelity !== 'exchange-side'),
    };
  }

  // 纯中文 A 股 T+1 客观状态描述（符合仅多头市场语义）
  const supText = nearestSupport ? `${fmtPrice(nearestSupport.price, decimals)}（${nearestSupport.label}，距现价 ${nearestSupport.distancePct.toFixed(2)}%）` : '日内低点一带';
  const resText = nearestResistance ? `${fmtPrice(nearestResistance.price, decimals)}（${nearestResistance.label}，距现价 +${nearestResistance.distancePct.toFixed(2)}%）` : '日内高点上方';
  const defensePrice = nearestSupport
    ? roundN(nearestSupport.priceRange[0] - 2 * tickSize, decimals)
    : roundN(latest.low - 2 * tickSize, decimals);

  let stance = regime.summary;
  if (multiDayContext?.priceVsPriorVa === 'above_prior_vah' && multiDayContext.priorVah != null) {
    stance = `${regime.summary} 现价站稳昨日价值上沿 ${fmtPrice(multiDayContext.priorVah, decimals)} 上方。`;
  } else if (multiDayContext?.priceVsPriorVa === 'below_prior_val' && multiDayContext.priorVal != null) {
    stance = `${regime.summary} 现价运行于昨日价值下沿 ${fmtPrice(multiDayContext.priorVal, decimals)} 下方。`;
  }

  let trigger;
  let defense;
  let riskNote;
  if (regime.code === 'limit_up_sealed') {
    trigger = `持续观察涨停封板区抛压变化；若炸板回踩 ${supText} 出现快速承接回封可保持跟踪。`;
    defense = `以封板价下方承接位 ${fmtPrice(defensePrice, decimals)} 为盘口转弱警戒线。`;
    riskNote = '涨停板常规失衡已屏蔽，谨防尾盘集中炸板引发的流动性回撤与 T+1 隔夜风险。';
  } else if (regime.code === 'limit_down_sealed') {
    trigger = '封跌停阶段切忌仅凭单笔翘板盲目抄底，需等待放量开板并在均价线上方重建承接结构。';
    defense = '未脱离跌停板且未形成有效买方堆积前，保持空仓或严控仓位。';
    riskNote = '跌停流动性受限且受 T+1 规则约束，当日介入无法当日止损。';
  } else if (regime.code === 'bull_initiative' || regime.code === 'bottom_accumulation') {
    trigger = `关注回踩 ${supText} 企稳承接机会，或放量有效站稳 ${resText} 后的顺势延续。`;
    defense = `以 ${fmtPrice(defensePrice, decimals)}（最近结构支撑外侧 2 跳）作为短期结构防守位，有效收破则转入观望。`;
    riskNote = latest.close > latest.vwap + (latest.vwapStd || 0)
      ? '现价已偏离 VWAP +1σ 上方，追高盈亏比偏低；A股 T+1 当日买入无法当日卖出，宜等回踩最小压力点。'
      : '坚持等 K 线收盘确认后再评估低吸，14:50 后尾盘竞价扰动不作为趋势突破依据。';
  } else if (regime.code === 'top_distribution' || regime.code === 'bear_initiative') {
    trigger = `高位承压或弱势打压阶段切忌追高，持仓留意反抽 ${resText} 无力时的逢高减仓/止盈窗口。`;
    defense = `若有效跌破 ${supText}（防守线 ${fmtPrice(defensePrice, decimals)}），须果断防范进一步下探。`;
    riskNote = 'A股 T+1 仅做多环境下，空头盘口仅用于止盈预警、减仓保护或底仓高抛参考，切勿逆势接飞刀。';
  } else if (regime.code === 'absorption_coil') {
    trigger = `盘面处于窄幅吸收蓄势，静待伴随放量与正向 Delta 突破 ${resText}；跌破 ${supText} 则防范下破风险。`;
    defense = `突破未确认前保持轻仓观望，突破后以吸收区另一侧 ${fmtPrice(defensePrice, decimals)} 为防守边界。`;
    riskNote = '吸收区间内部上下拉锯极易反复打脸，耐心等待方向选择后的首个最小压力点。';
  } else {
    trigger = `当前多空均衡拉锯，关注放量突破 ${resText} 或回踩 ${supText} 出现明确承接共振后再介入。`;
    defense = `以 ${fmtPrice(defensePrice, decimals)} 为下方关键防守参考，无明确优势时学会空仓等待。`;
    riskNote = '震荡无势时段切忌频繁操作；A股 T+1 制度下更应只在多信号共振的关键位出手。';
  }

  const topBullQuality = null;

  const direction = regime.code === 'limit_up_sealed'
    ? 'bull'
    : regime.code === 'limit_down_sealed'
      ? 'bear'
      : (regime.tone === 'bull' ? 'bull' : regime.tone === 'bear' ? 'bear' : 'neutral');

  return {
    regime,
    direction,
    strengthScore,
    dayRangePosition,
    profitRatio: Number.isFinite(Number(profitRatio)) ? roundN(clamp(Number(profitRatio), 0, 100), 1) : null,
    topBullQuality,
    factors,
    nearestSupport,
    nearestResistance,
    multiDayContext,
    playbook: {
      stance,
      trigger,
      defense,
      riskNote,
    },
    opportunityCount: opportunities.length,
    bullOpportunityCount: opportunities.filter(o => o.direction === 'bull').length,
    bearOpportunityCount: opportunities.filter(o => o.direction === 'bear').length,
  };
}

// Web Base P0-4：顶栏趋势徽标与决策研判同日合理性对账护栏（消除 -0.97% 显示红上升段 / +2.49% 显示绿空头打压 / 多日红绿左右互搏）
export function reconcileDisplayTrendBadge({
  decision = null,
  trendSummary = null,
  latestBar = null,
  dayChangePct = null,
  cumDeltaDaily = null,
  sessionCount = 1,
  hasBottomAbsorption = false,
  limitBoard = null,
} = {}) {
  if (!trendSummary && !decision) return null;
  const close = Number(latestBar?.close);
  const vwap = Number(latestBar?.vwap);
  const vwapStd = Math.max(Number(latestBar?.vwapStd) || 0, Number.isFinite(close) ? close * 0.002 : 0.01);
  const chg = Number.isFinite(Number(dayChangePct)) ? Number(dayChangePct) : null;
  const cvd = Number.isFinite(Number(cumDeltaDaily)) ? Number(cumDeltaDaily) : (Number.isFinite(Number(latestBar?.cumDeltaDaily)) ? Number(latestBar.cumDeltaDaily) : 0);
  const isMultiDay = Number(sessionCount) >= 2;

  const setTrend = (regime, phase, label, tone, reconciled = true) => {
    if (!trendSummary) return;
    trendSummary.currentRegime = regime;
    trendSummary.currentPhase = phase;
    trendSummary.label = label;
    trendSummary.currentLabel = label;
    trendSummary.currentRegimeLabel = label;
    trendSummary.tone = tone;
    trendSummary.reconciled = reconciled;
  };
  const syncDecisionDir = () => {
    if (!decision) return;
    decision.direction = decision.regime?.code === 'limit_up_sealed'
      ? 'bull'
      : decision.regime?.code === 'limit_down_sealed'
        ? 'bear'
        : (decision.regime?.tone === 'bull' ? 'bull' : decision.regime?.tone === 'bear' ? 'bear' : 'neutral');
  };

  // 1) 涨跌停封板绝对优先（杜绝封跌停显示红上升段 / 封涨停显示绿下跌段）
  const isSealedUp = decision?.regime?.code === 'limit_up_sealed'
    || (limitBoard?.limitUp != null && latestBar?.isLimitLocked && latestBar?.hasLimitUpTouch && !latestBar?.isLimitUpBreak);
  const isSealedDown = decision?.regime?.code === 'limit_down_sealed'
    || (limitBoard?.limitDown != null && latestBar?.isLimitLocked && latestBar?.hasLimitDownTouch && !isSealedUp);

  if (isSealedDown) {
    setTrend('bear_trend', 'limit_down', '跌停封板', 'bear', true);
    if (decision) {
      decision.direction = 'bear';
      if (decision.regime?.tone === 'bull') {
        decision.regime = {
          code: 'limit_down_sealed',
          label: '跌停封板·警惕流动风险',
          tone: 'bear',
          summary: '封住跌停价，流动性受限，切忌盲目抄底。',
        };
      }
    }
  } else if (isSealedUp) {
    setTrend('bull_trend', 'limit_up', '涨停封板', 'bull', true);
    if (decision) decision.direction = 'bull';
  } else {
    // 2) 当日真实涨跌 + 累计净买量 + VWAP 位置对账
    const isClearDownDay = chg != null && ((chg <= -0.50 && cvd < 0 && (!Number.isFinite(vwap) || close < vwap)) || (chg <= -0.80 && cvd <= 0));
    const isClearUpDay = chg != null && ((chg >= 0.50 && cvd > 0 && (!Number.isFinite(vwap) || close >= vwap - 0.35 * vwapStd)) || (chg >= 1.00 && cvd >= 0));

    if (isClearDownDay) {
      if (trendSummary?.currentRegime === 'bull_trend') {
        if (isMultiDay) {
          setTrend('neutral', 'multiday_bull_day_pullback', '多日偏强·当日走弱', 'warn', true);
        } else if (hasBottomAbsorption) {
          setTrend('neutral', 'low_stabilize', '低位企稳', 'warn', true);
        } else {
          setTrend('neutral', 'weak_rebound', '弱势反抽', 'neutral', true);
        }
      }
      if (decision?.regime?.code === 'bull_initiative') {
        decision.regime = {
          code: hasBottomAbsorption ? 'bottom_accumulation' : 'balanced_wait',
          label: hasBottomAbsorption ? '低位企稳·待确认' : '弱势反抽·观望',
          tone: 'neutral',
          summary: '当日仍处下跌且累计净买偏弱，短线反抽待放量站稳均价线确认。',
        };
        decision.strengthScore = Math.min(decision.strengthScore, 54);
      }
    } else if (isClearUpDay) {
      if (trendSummary?.currentRegime === 'bear_trend') {
        if (isMultiDay) {
          setTrend('neutral', 'multiday_bear_day_rebound', '多日偏弱·当日转强', 'warn', true);
        } else {
          setTrend('neutral', 'high_pullback', '冲高回踩', 'warn', true);
        }
      }
      if (decision?.regime?.code === 'bear_initiative') {
        decision.regime = {
          code: 'balanced_wait',
          label: '偏多震荡·冲高回踩',
          tone: 'neutral',
          summary: '当日涨幅与累计净买仍占优，短线出现获利回踩，关注均价线与下方支撑承接。',
        };
        decision.strengthScore = Math.max(decision.strengthScore, 48);
      }
    }

    // 3) 最终左右互搏防线：绝不允许 decision 与 trendSummary 同排显示完全相反的红/绿方向
    if (decision && trendSummary) {
      const decTone = decision.regime?.tone;
      const trRegime = trendSummary.currentRegime;
      if (decTone === 'bear' && trRegime === 'bull_trend') {
        if (isMultiDay) {
          setTrend('neutral', 'multiday_bull_day_pullback', '多日上升·当日走弱', 'warn', true);
        } else if (cvd < 0 || (chg != null && chg < 0)) {
          setTrend('neutral', 'weak_rebound', '弱势反抽', 'neutral', true);
        } else {
          decision.regime = {
            code: 'balanced_wait',
            label: '偏多震荡·短线回踩',
            tone: 'neutral',
            summary: '短线抛压扰动但整体承接尚在，宜待均价线附近重新企稳。',
          };
          decision.strengthScore = Math.max(decision.strengthScore, 46);
        }
      } else if (decTone === 'bull' && trRegime === 'bear_trend') {
        if (isMultiDay) {
          setTrend('neutral', 'multiday_bear_day_rebound', '多日偏弱·当日反抽', 'warn', true);
        } else if (cvd > 0 || (chg != null && chg > 0)) {
          setTrend('neutral', 'high_pullback', '冲高回踩', 'warn', true);
        } else {
          decision.regime = {
            code: 'balanced_wait',
            label: '弱势反抽·观望',
            tone: 'neutral',
            summary: '短线买力回暖但整体趋势仍偏弱，等待放量站稳均价线后再评估。',
          };
          decision.strengthScore = Math.min(decision.strengthScore, 54);
        }
      }
    }
    syncDecisionDir();
  }

  return trendSummary ? {
    phase: trendSummary.currentPhase || trendSummary.currentRegime,
    regime: trendSummary.currentRegime,
    label: trendSummary.label || trendSummary.currentLabel,
    tone: trendSummary.tone || (trendSummary.currentRegime === 'bull_trend' ? 'bull' : trendSummary.currentRegime === 'bear_trend' ? 'bear' : 'neutral'),
    runBars: trendSummary.runBars || 1,
    reconciled: Boolean(trendSummary.reconciled),
  } : null;
}

export function analyzeOrderFlow({ ticks = [], sessions = null, quote = null, keyLevels = null, config = null } = {}) {
  const cfg = { ...DEFAULT_ORDERFLOW_CONFIG, ...(config || {}) };
  cfg.chartMode = ['time', 'range', 'volume', 'timeline_balls'].includes(cfg.chartMode) ? cfg.chartMode : 'time';
  const isTimelineBallsMode = cfg.chartMode === 'timeline_balls';
  cfg.periodMinutes = isTimelineBallsMode ? 1 : parsePeriodMinutes(cfg.periodMinutes);
  cfg.rangeTicks = Math.max(1, Math.round(Number(cfg.rangeTicks) || 4));
  cfg.tickSize = Number.isFinite(Number(quote?.tickSize)) && Number(quote.tickSize) > 0
    ? Number(quote.tickSize)
    : (Number.isFinite(Number(cfg.tickSize)) && Number(cfg.tickSize) > 0 ? Number(cfg.tickSize) : 0.01);
  cfg.imbalanceMode = cfg.imbalanceMode === 'horizontal' ? 'horizontal' : 'diagonal';
  cfg.imbalanceRatio = Number.isFinite(Number(cfg.imbalanceRatio)) && Number(cfg.imbalanceRatio) > 1
    ? Number(cfg.imbalanceRatio)
    : 3.0;
  cfg.stackCount = Math.max(2, Math.round(Number(cfg.stackCount) || 3));
  cfg.zoneInvalidationMode = cfg.zoneInvalidationMode === 'extreme' ? 'extreme' : 'close';
  cfg.cvdMode = cfg.cvdMode === 'continuous' ? 'continuous' : 'daily';

  const lotSize = Number.isFinite(Number(quote?.lotSize)) && Number(quote.lotSize) > 0 ? Number(quote.lotSize) : 100;
  const decimals = priceDecimals(cfg.tickSize);
  const eps = cfg.tickSize * 0.25;

  let effectiveTicks = Array.isArray(ticks) ? ticks : [];
  if (effectiveTicks.length === 0 && Array.isArray(sessions) && sessions.length > 0) {
    const flattened = [];
    for (const s of sessions) {
      const sTicks = Array.isArray(s?.ticks) ? s.ticks : (Array.isArray(s?.items) ? s.items : null);
      if (!sTicks || !sTicks.length) continue;
      const td = String(s.tradeDate || '');
      for (const it of sTicks) {
        if (!it || typeof it !== 'object') continue;
        flattened.push(it.tradeDate ? it : { ...it, tradeDate: td });
      }
    }
    effectiveTicks = flattened;
  }

  if (effectiveTicks.length === 0) {
    return emptyResult('no_ticks', cfg, quote, keyLevels, decimals);
  }

  // 构建有序 sessions 列表（单日缺省兼容 V1/V2）
  const sessionMetaByDate = new Map();
  const orderedSessionMetas = [];
  if (Array.isArray(sessions) && sessions.length > 0) {
    for (const s of sessions) {
      const td = String(s?.tradeDate || '');
      if (!td || sessionMetaByDate.has(td)) continue;
      const metaObj = {
        tradeDate: td,
        preClose: Number.isFinite(Number(s.preClose)) ? Number(s.preClose) : null,
        open: Number.isFinite(Number(s.open)) ? Number(s.open) : null,
        limitUp: Number.isFinite(Number(s.limitUp)) ? Number(s.limitUp) : null,
        limitDown: Number.isFinite(Number(s.limitDown)) ? Number(s.limitDown) : null,
        granularity: String(s.granularity || quote?.granularity || 'tick-l1-3s'),
        directionFidelity: String(s.directionFidelity || quote?.directionFidelity || 'exchange-side'),
        isFinal: s.isFinal !== false && s.dataMode !== 'live' && s.dataMode !== 'intraday',
        dataMode: String(s.dataMode || (s.isFinal === false ? 'live' : 'closed-final')),
      };
      sessionMetaByDate.set(td, metaObj);
      orderedSessionMetas.push(metaObj);
    }
  }

  const defaultTradeDate = String(quote?.tradeDate || orderedSessionMetas[orderedSessionMetas.length - 1]?.tradeDate || 'session');
  const defaultFidelity = String(quote?.directionFidelity || 'exchange-side');

  const normalized = [];
  let afterHoursFilteredTicks = 0;
  for (let i = 0; i < effectiveTicks.length; i += 1) {
    const rawTd = typeof effectiveTicks[i]?.tradeDate === 'string' && effectiveTicks[i].tradeDate.trim() ? effectiveTicks[i].tradeDate.trim() : defaultTradeDate;
    const sMeta = sessionMetaByDate.get(rawTd);
    const t = normalizeTick(effectiveTicks[i], i, lotSize, rawTd, (sMeta?.directionFidelity || defaultFidelity) === 'tick-rule-inferred');
    if (!t) continue;
    if (t.isAfterHours) {
      afterHoursFilteredTicks += 1;
      continue;
    }
    normalized.push(t);
  }
  if (!normalized.length) {
    return emptyResult('no_valid_ticks', cfg, quote, keyLevels, decimals, afterHoursFilteredTicks);
  }

  // 按交易日严格分区（未传入 sessions 时按 tick 出现顺序自动发现每个 tradeDate）
  const ticksByDate = new Map();
  const discoveredDates = [];
  for (const t of normalized) {
    let arr = ticksByDate.get(t.tradeDate);
    if (!arr) {
      arr = [];
      ticksByDate.set(t.tradeDate, arr);
      discoveredDates.push(t.tradeDate);
    }
    arr.push(t);
  }

  const finalSessionDates = orderedSessionMetas.length
    ? orderedSessionMetas.map(s => s.tradeDate).filter(td => (ticksByDate.get(td)?.length || 0) > 0)
    : discoveredDates;
  // 若有额外未列在 sessions 里的日期也追加保证不丢笔
  for (const td of discoveredDates) {
    if (!finalSessionDates.includes(td)) finalSessionDates.push(td);
  }

  const dayTickGroups = [];
  let totalAuctionTicks = 0;
  let totalNeutralTicks = 0;
  let allBarTicks = [];

  for (let sIdx = 0; sIdx < finalSessionDates.length; sIdx += 1) {
    const td = finalSessionDates[sIdx];
    const dayRaw = ticksByDate.get(td) || [];
    const isLastSess = sIdx === finalSessionDates.length - 1;
    const baseMeta = sessionMetaByDate.get(td) || {
      tradeDate: td,
      preClose: isLastSess && Number.isFinite(Number(quote?.preClose)) ? Number(quote.preClose) : null,
      open: isLastSess && Number.isFinite(Number(quote?.open)) ? Number(quote.open) : null,
      limitUp: isLastSess && Number.isFinite(Number(quote?.limitUp)) ? Number(quote.limitUp) : null,
      limitDown: isLastSess && Number.isFinite(Number(quote?.limitDown)) ? Number(quote.limitDown) : null,
      granularity: String(quote?.granularity || 'tick-l1-3s'),
      directionFidelity: defaultFidelity,
      isFinal: isLastSess ? !(quote?.isFinal === false || quote?.forming === true || quote?.dataMode === 'live' || quote?.dataMode === 'intraday') : true,
      dataMode: isLastSess ? String(quote?.dataMode || 'closed-final') : 'closed-final',
    };

    const auctionTicks = [];
    const barTicks = [];
    for (const t of dayRaw) {
      if (t.side === 0) totalNeutralTicks += 1;
      if (t.isPreOpenAuction) {
        auctionTicks.push(t);
        if (cfg.includeAuctionInBars) barTicks.push(t);
      } else {
        barTicks.push(t);
      }
    }
    totalAuctionTicks += auctionTicks.length;
    if (!barTicks.length) continue;

    allBarTicks = allBarTicks.concat(barTicks);
    dayTickGroups.push({
      sessionIndex: dayTickGroups.length,
      tradeDate: td,
      shortDate: shortDateOf(td),
      meta: baseMeta,
      auctionTicks,
      barTicks,
    });
  }

  if (!dayTickGroups.length || !allBarTicks.length) {
    return emptyResult('auction_only', cfg, quote, keyLevels, decimals, afterHoursFilteredTicks);
  }

  // ==================== Web Base 分时 + 3S 大单球快速专属分支（chartMode === 'timeline_balls'） ====================
  if (isTimelineBallsMode) {
    return buildTimelineBallsFullResult({
      dayTickGroups,
      cfg,
      quote,
      keyLevels,
      lotSize,
      decimals,
      eps,
      totalTicks: normalized.length,
      totalAuctionTicks,
      totalNeutralTicks,
      afterHoursFilteredTicks,
      explicitConfig: config,
    });
  }

  // ==================== P1-2 修复：多日统一网格缩放（volume 先切柱，range 波动率自适应） ====================
  const sessionCount = dayTickGroups.length;
  const allPrices = allBarTicks.map(t => t.price).sort((a, b) => a - b);
  const globalSpan = allPrices[allPrices.length - 1] - allPrices[0];
  const rawCandidates = pickCleanStepCandidates(cfg.tickSize);
  const effectiveGrid = detectEffectiveTickGrid(allBarTicks, cfg.tickSize);
  const alignedCandidates = rawCandidates.filter(s => s >= effectiveGrid - 1e-9);
  const candidates = alignedCandidates.length ? alignedCandidates : rawCandidates;

  const volumeThreshold = (typeof cfg.volumeThresholdHands === 'number' && Number.isFinite(cfg.volumeThresholdHands) && cfg.volumeThresholdHands > 0)
    ? Math.round(cfg.volumeThresholdHands)
    : chooseAutoVolumeThreshold(dayTickGroups, 18);

  const explicitStep = Number(cfg.stepFactor);
  let priceStep;
  let effectiveRangeTicks = cfg.rangeTicks;

  if (Number.isFinite(explicitStep) && explicitStep > 0) {
    priceStep = roundN(Math.max(cfg.tickSize, explicitStep), decimals);
  } else if (cfg.chartMode === 'volume') {
    // volume 模式：先按 volumeThreshold 切真实等量柱，再基于真实等量柱振幅选 priceStep
    const volSpans = [];
    for (const dg of dayTickGroups) {
      const prelim = buildRawBarGroupsForDay(dg.barTicks, 'volume', cfg.periodMinutes, 0, volumeThreshold, dg.tradeDate);
      for (const g of prelim) {
        let hi = -Infinity;
        let lo = Infinity;
        for (const t of g.ticks) {
          if (t.price > hi) hi = t.price;
          if (t.price < lo) lo = t.price;
        }
        if (hi > lo) volSpans.push(hi - lo);
      }
    }
    priceStep = chooseStepFromSpans(volSpans, globalSpan, candidates, sessionCount, cfg.maxAutoRows);
  } else if (cfg.chartMode === 'range') {
    // range 模式：波动率自适应选步长，使单日柱数中位数落在 [12, 36]，兼顾 ETF 0.001 与高波股
    let picked = candidates[0];
    let bestScore = Infinity;
    for (const s of candidates) {
      const dayCounts = dayTickGroups.map(dg => countRangeBarsForSpan(dg.barTicks, cfg.rangeTicks * s));
      const medBars = medianOf(dayCounts);
      if (medBars >= 12 && medBars <= 36) {
        picked = s;
        bestScore = 0;
        break;
      }
      const dist = medBars < 12 ? (12 - medBars) * 2.5 : (medBars - 36);
      if (dist < bestScore) {
        bestScore = dist;
        picked = s;
      }
    }
    priceStep = picked;
    // 超窄低价股（如 <2元 振幅 0.04）：自动在最小 tickSize 下收缩 effectiveRangeTicks 以产出 4+ 可读柱
    if (priceStep <= cfg.tickSize + 1e-9 && cfg.rangeTicks > 2) {
      const medBarsAtMin = medianOf(dayTickGroups.map(dg => countRangeBarsForSpan(dg.barTicks, cfg.rangeTicks * priceStep)));
      if (medBarsAtMin <= 3) {
        const try2 = medianOf(dayTickGroups.map(dg => countRangeBarsForSpan(dg.barTicks, 2 * priceStep)));
        if (try2 > medBarsAtMin) effectiveRangeTicks = 2;
      }
    }
  } else {
    // time 模式：跨所有交易日等时柱合并求 65 分位振幅
    const timeSpans = [];
    for (const dg of dayTickGroups) {
      const bMap = new Map();
      for (const t of dg.barTicks) {
        const b = getTimeBucketInfo(t.secOfDay, cfg.periodMinutes, dg.tradeDate);
        let rec = bMap.get(b.key);
        if (!rec) {
          rec = { hi: t.price, lo: t.price };
          bMap.set(b.key, rec);
        } else {
          if (t.price > rec.hi) rec.hi = t.price;
          if (t.price < rec.lo) rec.lo = t.price;
        }
      }
      for (const rec of bMap.values()) if (rec.hi > rec.lo) timeSpans.push(rec.hi - rec.lo);
    }
    priceStep = chooseStepFromSpans(timeSpans, globalSpan, candidates, sessionCount, cfg.maxAutoRows);
  }

  const rangeSpan = roundN(effectiveRangeTicks * priceStep, decimals + 2);

  // ==================== LAYER A：逐日独立构建足迹柱、VWAP、Profile、双轨 CVD 与资金流 ====================
  const bars = [];
  const barTickGroups = [];
  const sessionBreaks = [];
  const dailyProfiles = [];
  const developingVaByBar = [];
  const dayStatsList = [];
  let continuousCumDelta = 0;
  let continuousCumVolume = 0;
  let continuousCumNetAmount = 0;
  let allLimitUpBreakSellVol = 0;
  let allLimitDownLiftBuyVol = 0;
  let anyLimitUpTouch = false;
  let anyLimitDownTouch = false;
  const lockedBarIndices = [];

  for (let sIdx = 0; sIdx < dayTickGroups.length; sIdx += 1) {
    const dg = dayTickGroups[sIdx];
    const isLastSess = sIdx === dayTickGroups.length - 1;
    const rawGroups = buildRawBarGroupsForDay(dg.barTicks, cfg.chartMode, cfg.periodMinutes, rangeSpan, volumeThreshold, dg.tradeDate);
    if (!rawGroups.length) continue;

    const limitUp = dg.meta.limitUp;
    const limitDown = dg.meta.limitDown;
    // P0-1 核心修复：使用 exact 桶索引判定涨跌停封板，兼顾非整倍步长（如 249.31/0.20->249.20）与整倍步长（如 240.00/2.00->240.00 绝不误锁 238.00）
    const limitUpBucket = limitUp != null ? priceToBucketIndex(limitUp, priceStep) : null;
    const limitDownBucket = limitDown != null ? priceToBucketIndex(limitDown, priceStep) : null;

    let sessionIsFinal = dg.meta.isFinal;
    if (isLastSess) {
      if (cfg.lastBarForming === true) sessionIsFinal = false;
      else if (cfg.lastBarForming === false) sessionIsFinal = true;
    }

    const dayBucketMap = new Map();
    const openingCutoffSec = SEC_MORNING_OPEN + cfg.openingRangeMinutes * 60;
    let dayCumDelta = 0;
    let dayCumVolume = 0;
    let dayCumBuyVol = 0;
    let dayCumSellVol = 0;
    let dayCumTotalAmount = 0;
    let dayCumNetAmount = 0;
    let dayCumPV = 0;
    let dayCumP2V = 0;
    let dayHigh = -Infinity;
    let dayLow = Infinity;
    let openRangeHigh = -Infinity;
    let openRangeLow = Infinity;
    let dayInferredTicks = 0;
    let dayInferredVol = 0;
    let dayLastTickSec = 0;
    const startBarIndex = bars.length;

    for (let bi = 0; bi < rawGroups.length; bi += 1) {
      const grp = rawGroups[bi];
      const barBucketMap = new Map();
      const firstTick = grp.ticks[0];
      const lastTick = grp.ticks[grp.ticks.length - 1];
      const open = roundN(firstTick.price, decimals);
      const close = roundN(lastTick.price, decimals);
      let high = -Infinity;
      let low = Infinity;
      let barVolume = 0;
      let barBuyVol = 0;
      let barSellVol = 0;
      let barNeutralVol = 0;
      let barInferredVol = 0;
      let barTotalAmountCny = 0;
      let barAskAmountCny = 0;
      let barBidAmountCny = 0;
      let barDelta = 0;
      let maxDelta = 0;
      let minDelta = 0;
      let closingVol = 0;
      let lastTickSec = firstTick.secOfDay ?? grp.startSec;
      let barLimitUpBreakSell = 0;
      let barLimitDownLiftBuy = 0;

      const cvdOpenDaily = dayCumDelta;
      let cvdHighDaily = dayCumDelta;
      let cvdLowDaily = dayCumDelta;
      const cvdOpenCont = continuousCumDelta;
      let cvdHighCont = continuousCumDelta;
      let cvdLowCont = continuousCumDelta;

      developingVaByBar.push(bi > 0 ? computeVolumeProfile(dayBucketMap, priceStep, decimals, cfg.valueAreaPct) : null);

      for (const t of grp.ticks) {
        if (t.price > high) high = t.price;
        if (t.price < low) low = t.price;
        if (t.price > dayHigh) dayHigh = t.price;
        if (t.price < dayLow) dayLow = t.price;
        if (t.secOfDay != null && t.secOfDay >= SEC_MORNING_OPEN && t.secOfDay < openingCutoffSec) {
          if (t.price > openRangeHigh) openRangeHigh = t.price;
          if (t.price < openRangeLow) openRangeLow = t.price;
        }
        if (t.secOfDay != null) {
          lastTickSec = Math.max(lastTickSec, t.secOfDay);
          dayLastTickSec = Math.max(dayLastTickSec, t.secOfDay);
          if (t.secOfDay >= SEC_CLOSING_WINDOW) closingVol += t.volumeHands;
        }
        if (t.sideInferred) {
          dayInferredTicks += 1;
          dayInferredVol += t.volumeHands;
          barInferredVol += t.volumeHands;
        }

        const bIdx = priceToBucketIndex(t.price, priceStep);
        let cell = barBucketMap.get(bIdx);
        if (!cell) {
          cell = { bucketIdx: bIdx, bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 };
          barBucketMap.set(bIdx, cell);
        }
        let sCell = dayBucketMap.get(bIdx);
        if (!sCell) {
          sCell = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 };
          dayBucketMap.set(bIdx, sCell);
        }

        const h = t.volumeHands;
        const tickAmt = t.price * h * lotSize;
        barVolume += h;
        barTotalAmountCny += tickAmt;
        dayCumVolume += h;
        continuousCumVolume += h;
        dayCumPV += t.price * h;
        dayCumP2V += t.price * t.price * h;

        cell.totalVol += h;
        sCell.totalVol += h;

        if (t.side === 1) {
          cell.askVol += h;
          sCell.askVol += h;
          barBuyVol += h;
          barAskAmountCny += tickAmt;
          barDelta += h;
          dayCumDelta += h;
          continuousCumDelta += h;
          if (limitDown != null && t.price <= limitDown + cfg.tickSize * 0.5) {
            barLimitDownLiftBuy += h;
            if (isLastSess) allLimitDownLiftBuyVol += h;
          }
        } else if (t.side === -1) {
          cell.bidVol += h;
          sCell.bidVol += h;
          barSellVol += h;
          barBidAmountCny += tickAmt;
          barDelta -= h;
          dayCumDelta -= h;
          continuousCumDelta -= h;
          if (limitUp != null && t.price >= limitUp - cfg.tickSize * 0.5) {
            barLimitUpBreakSell += h;
            if (isLastSess) allLimitUpBreakSellVol += h;
          }
        } else {
          cell.neutralVol += h;
          sCell.neutralVol += h;
          barNeutralVol += h;
        }

        if (barDelta > maxDelta) maxDelta = barDelta;
        if (barDelta < minDelta) minDelta = barDelta;
        if (dayCumDelta > cvdHighDaily) cvdHighDaily = dayCumDelta;
        if (dayCumDelta < cvdLowDaily) cvdLowDaily = dayCumDelta;
        if (continuousCumDelta > cvdHighCont) cvdHighCont = continuousCumDelta;
        if (continuousCumDelta < cvdLowCont) cvdLowCont = continuousCumDelta;
      }

      high = roundN(high, decimals);
      low = roundN(low, decimals);

      const loBucket = priceToBucketIndex(low, priceStep);
      const hiBucket = priceToBucketIndex(high, priceStep);
      const bucketSpan = hiBucket - loBucket;
      const levels = [];
      const makeLevel = (b, rec) => {
        const levelPrice = bucketIndexToPrice(b, priceStep, decimals);
        const isLimitUpLocked = limitUpBucket != null && b >= limitUpBucket;
        const isLimitDownLocked = limitDownBucket != null && b <= limitDownBucket;
        const bidVol = rec ? rec.bidVol : 0;
        const askVol = rec ? rec.askVol : 0;
        const neutralVol = rec ? rec.neutralVol : 0;
        const totalVol = rec ? rec.totalVol : 0;
        return {
          bucketIdx: b,
          price: levelPrice,
          bidVol,
          askVol,
          neutralVol,
          totalVol,
          netVol: askVol - bidVol,
          bidHeat: 0,
          askHeat: 0,
          volHeat: 0,
          buyImb: false,
          sellImb: false,
          buyRatio: null,
          sellRatio: null,
          diagBuyRatio: null,
          diagBuyPairPrice: null,
          diagSellRatio: null,
          diagSellPairPrice: null,
          isPoc: false,
          isStackedBuy: false,
          isStackedSell: false,
          isLimitUpLocked,
          isLimitDownLocked,
          isLimitLocked: isLimitUpLocked || isLimitDownLocked,
        };
      };

      if (bucketSpan <= 180) {
        for (let b = loBucket; b <= hiBucket; b += 1) levels.push(makeLevel(b, barBucketMap.get(b)));
      } else {
        const sortedKeys = Array.from(barBucketMap.keys()).sort((a, b) => a - b);
        for (const b of sortedKeys) levels.push(makeLevel(b, barBucketMap.get(b)));
      }

      // 单根 K 线 POC（P1-1：按桶索引归一化 pocPos，零向下取整偏移）
      const midPrice = (high + low) / 2;
      let pocLevelIdx = 0;
      for (let j = 1; j < levels.length; j += 1) {
        const cur = levels[j];
        const best = levels[pocLevelIdx];
        if (cur.totalVol > best.totalVol) pocLevelIdx = j;
        else if (cur.totalVol === best.totalVol && cur.totalVol > 0) {
          if (Math.abs(cur.price - midPrice) < Math.abs(best.price - midPrice)) pocLevelIdx = j;
        }
      }
      if (levels[pocLevelIdx]) levels[pocLevelIdx].isPoc = true;
      const pocPrice = levels[pocLevelIdx] ? levels[pocLevelIdx].price : close;
      const pocVolume = levels[pocLevelIdx] ? levels[pocLevelIdx].totalVol : barVolume;
      const barSpan = high - low;
      const pocPos = levels.length > 1 ? pocLevelIdx / (levels.length - 1) : 0.5;
      const pocZone = pocPos >= 0.75 ? 'top' : pocPos <= 0.25 ? 'bottom' : 'middle';

      // POC 迁移与连击每日归零
      const prevBarSameDay = bi > 0 ? bars[bars.length - 1] : null;
      const pocMigration = !prevBarSameDay
        ? 'flat'
        : (pocPrice > prevBarSameDay.pocPrice + eps ? 'up' : pocPrice < prevBarSameDay.pocPrice - eps ? 'down' : 'flat');
      const prevStreak = prevBarSameDay ? prevBarSameDay.pocStreak : 0;
      const pocStreak = pocMigration === 'up'
        ? (prevStreak > 0 ? prevStreak + 1 : 1)
        : pocMigration === 'down'
          ? (prevStreak < 0 ? prevStreak - 1 : -1)
          : 0;

      // 末端比率（Valtos 精确公式 + P1-1 相邻桶索引校验）
      let topRatio = null;
      let bottomRatio = null;
      let topClusterAskVol = 0;
      let bottomClusterBidVol = 0;
      if (levels.length >= 2) {
        const top = levels[levels.length - 1];
        const topPrev = levels[levels.length - 2];
        if (top.bucketIdx === topPrev.bucketIdx + 1) {
          topClusterAskVol = top.askVol + topPrev.askVol;
          if (top.askVol === 0 && topPrev.askVol === 0) topRatio = null;
          else if (top.askVol === 0 && topPrev.askVol > 0) topRatio = 999.0;
          else if (topPrev.askVol === 0 && top.askVol > 0) topRatio = 0.0;
          else topRatio = round2(topPrev.askVol / top.askVol);
        }
        const bot = levels[0];
        const botNext = levels[1];
        if (botNext.bucketIdx === bot.bucketIdx + 1) {
          bottomClusterBidVol = bot.bidVol + botNext.bidVol;
          if (bot.bidVol === 0 && botNext.bidVol === 0) bottomRatio = null;
          else if (bot.bidVol === 0 && botNext.bidVol > 0) bottomRatio = 999.0;
          else if (botNext.bidVol === 0 && bot.bidVol > 0) bottomRatio = 0.0;
          else bottomRatio = round2(botNext.bidVol / bot.bidVol);
        }
      }

      const vwap = dayCumVolume > 0 ? roundN(dayCumPV / dayCumVolume, decimals + 1) : close;
      const variance = dayCumVolume > 0 ? Math.max(0, dayCumP2V / dayCumVolume - (dayCumPV / dayCumVolume) ** 2) : 0;
      const vwapStd = roundN(Math.sqrt(variance), decimals + 1);

      const barHasLimitUp = limitUp != null && high >= limitUp - cfg.tickSize * 0.5;
      const barHasLimitDown = limitDown != null && low <= limitDown + cfg.tickSize * 0.5;
      if (isLastSess) {
        if (barHasLimitUp) anyLimitUpTouch = true;
        if (barHasLimitDown) anyLimitDownTouch = true;
      }
      if (barHasLimitUp || barHasLimitDown) lockedBarIndices.push(bars.length);

      const isDoji = Math.abs(close - open) < Math.max(cfg.tickSize * 0.5, barSpan * 0.08);
      const isBull = !isDoji && close > open;
      const isBear = !isDoji && close < open;
      const closingVolumeRatio = barVolume > 0 ? closingVol / barVolume : 0;
      const isClosingWindow = (grp.startSec >= SEC_CLOSING_WINDOW)
        || (closingVolumeRatio >= 0.5)
        || (grp.endSec >= SEC_DAY_CLOSE && lastTickSec >= SEC_CLOSING_WINDOW);
      const isFinal = bi < rawGroups.length - 1 ? true : sessionIsFinal;

      const inferredVolRatio = round2(barInferredVol / Math.max(1, barVolume));
      const barDirectionFidelity = inferredVolRatio === 0 ? 'exchange-side' : inferredVolRatio >= 0.99 ? 'tick-rule-inferred' : 'mixed';
      const useContCvd = cfg.cvdMode === 'continuous';
      const barNetAmountCny = barAskAmountCny - barBidAmountCny;
      dayCumBuyVol += barBuyVol;
      dayCumSellVol += barSellVol;
      dayCumTotalAmount += barTotalAmountCny;
      dayCumNetAmount += barNetAmountCny;
      continuousCumNetAmount += barNetAmountCny;

      barTickGroups.push(grp.ticks);
      bars.push({
        index: bars.length,
        sessionIndex: dg.sessionIndex,
        tradeDate: dg.tradeDate,
        shortDate: dg.shortDate,
        barIndexInSession: bi,
        isSessionFirstBar: bi === 0,
        isSessionLastBar: bi === rawGroups.length - 1,
        isDayStart: bi === 0,
        label: grp.label,
        session: grp.session,
        startTime: firstTick.time || formatSecToTime(grp.startSec, true),
        endTime: lastTick.time || formatSecToTime(grp.endSec, true),
        startSec: grp.startSec,
        endSec: grp.endSec,
        lastTickSec,
        tickCount: grp.ticks.length,
        open,
        high,
        low,
        close,
        range: roundN(barSpan, decimals),
        isBull,
        isBear,
        isDoji,
        volume: barVolume,
        buyVolume: barBuyVol,
        sellVolume: barSellVol,
        neutralVolume: barNeutralVol,
        totalAmountCny: round2(barTotalAmountCny),
        askAmountCny: round2(barAskAmountCny),
        bidAmountCny: round2(barBidAmountCny),
        netAmountCny: round2(barNetAmountCny),
        netCapitalFlowCny: round2(barNetAmountCny),
        cumNetAmountDaily: round2(dayCumNetAmount),
        cumCapitalFlowDailyCny: round2(dayCumNetAmount),
        cumNetAmountContinuous: round2(continuousCumNetAmount),
        cumCapitalFlowContinuousCny: round2(continuousCumNetAmount),
        volMa5: null,
        volMa10: null,
        priceMa5: null,
        priceMa10: null,
        delta: barDelta,
        deltaRatio: barVolume > 0 ? roundN(barDelta / barVolume, 4) : 0,
        maxDelta,
        minDelta,
        deltaFinishTop: maxDelta - barDelta,
        deltaFinishBot: barDelta - minDelta,
        // 双轨 CVD（默认 daily，可切 continuous）
        cvdOpenDaily,
        cvdHighDaily,
        cvdLowDaily,
        cumDeltaDaily: dayCumDelta,
        cvdOpenContinuous: cvdOpenCont,
        cvdHighContinuous: cvdHighCont,
        cvdLowContinuous: cvdLowCont,
        cumDeltaContinuous: continuousCumDelta,
        cvdOpen: useContCvd ? cvdOpenCont : cvdOpenDaily,
        cvdHigh: useContCvd ? cvdHighCont : cvdHighDaily,
        cvdLow: useContCvd ? cvdLowCont : cvdLowDaily,
        cumDelta: useContCvd ? continuousCumDelta : dayCumDelta,
        cumVolume: useContCvd ? continuousCumVolume : dayCumVolume,
        cumVolumeDaily: dayCumVolume,
        cumDeltaToVolRatio: dayCumVolume > 0 ? roundN(dayCumDelta / dayCumVolume, 4) : 0,
        volPctRank: 0.5,
        volRelMedian: 1,
        pocPrice,
        pocVolume,
        pocPos: roundN(pocPos, 3),
        pocZone,
        pocMigration,
        pocStreak,
        topRatio,
        bottomRatio,
        topRatioFlag: 'none',
        bottomRatioFlag: 'none',
        topClusterAskVol,
        bottomClusterBidVol,
        vwap,
        vwapStd,
        vwapUpper1: roundN(vwap + vwapStd, decimals),
        vwapLower1: roundN(vwap - vwapStd, decimals),
        vwapUpper2: roundN(vwap + 2 * vwapStd, decimals),
        vwapLower2: roundN(vwap - 2 * vwapStd, decimals),
        vwapUpper3: roundN(vwap + 3 * vwapStd, decimals),
        vwapLower3: roundN(vwap - 3 * vwapStd, decimals),
        hasLimitUpTouch: barHasLimitUp,
        hasLimitDownTouch: barHasLimitDown,
        isLimitUpBreak: Boolean(barHasLimitUp && dg.meta.limitUp != null && close < dg.meta.limitUp - cfg.tickSize * 0.5),
        isLimitLocked: Boolean(
          (barHasLimitUp && (dg.meta.limitUp == null || close >= dg.meta.limitUp - cfg.tickSize * 0.5))
          || (barHasLimitDown && (dg.meta.limitDown == null || close <= dg.meta.limitDown + cfg.tickSize * 0.5))
        ),
        limitUpBreakSellVol: barLimitUpBreakSell,
        limitDownLiftBuyVol: barLimitDownLiftBuy,
        closingVolumeRatio: round2(closingVolumeRatio),
        isClosingWindow,
        isFinal,
        directionFidelity: barDirectionFidelity,
        inferredVolRatio,
        granularity: dg.meta.granularity,
        isLocalSwingHigh: false,
        isLocalSwingLow: false,
        isSessionHigh: false,
        isSessionLow: false,
        contested: false,
        opportunityId: null,
        levels,
        buyImbalanceCount: 0,
        sellImbalanceCount: 0,
        hasStackedBuy: false,
        hasStackedSell: false,
        dojiFilteredRatios: isDoji && (
          (topRatio != null && (topRatio >= cfg.smallPrintThreshold || topRatio <= cfg.largePrintThreshold)) ||
          (bottomRatio != null && (bottomRatio >= cfg.smallPrintThreshold || bottomRatio <= cfg.largePrintThreshold))
        ),
        masterGate: null,
        signalIds: [],
      });
    }

    const endBarIndex = bars.length - 1;
    const dayProfile = computeVolumeProfile(dayBucketMap, priceStep, decimals, cfg.valueAreaPct);
    dailyProfiles.push(dayProfile ? { tradeDate: dg.tradeDate, shortDate: dg.shortDate, ...dayProfile } : null);

    const prevBreak = sessionBreaks.length ? sessionBreaks[sessionBreaks.length - 1] : null;
    const dayOpen = bars[startBarIndex].open;
    const dayClose = bars[endBarIndex].close;
    const effPreClose = dg.meta.preClose ?? prevBreak?.close ?? null;
    const dayChangePct = effPreClose && effPreClose > 0 ? round2(((dayClose - effPreClose) / effPreClose) * 100) : null;
    const gapPct = prevBreak?.close && prevBreak.close > 0 ? round2(((dayOpen - prevBreak.close) / prevBreak.close) * 100) : null;
    // 除权日检测：sessions[i].preClose 与前日 close 偏差 > 1%
    const isExDividend = Boolean(prevBreak?.close && dg.meta.preClose && Math.abs(dg.meta.preClose - prevBreak.close) / prevBreak.close > 0.01);
    const inferredTickRatio = round2(dayInferredTicks / Math.max(1, dg.barTicks.length));
    const inferredVolRatioDay = round2(dayInferredVol / Math.max(1, dayCumVolume));
    const dayFidelity = inferredVolRatioDay === 0 ? 'exchange-side' : inferredVolRatioDay >= 0.99 ? 'tick-rule-inferred' : 'mixed';
    const isIncomplete = Boolean(sessionIsFinal && dayLastTickSec > 0 && dayLastTickSec < SEC_INCOMPLETE_CUTOFF);

    const auctionObj = {
      openPrice: dg.auctionTicks.length ? roundN(dg.auctionTicks[dg.auctionTicks.length - 1].price, decimals) : null,
      openVolumeHands: dg.auctionTicks.reduce((s, t) => s + t.volumeHands, 0),
      tickCount: dg.auctionTicks.length,
      ticks: dg.auctionTicks,
    };

    sessionBreaks.push({
      sessionIndex: dg.sessionIndex,
      tradeDate: dg.tradeDate,
      shortDate: dg.shortDate,
      startBarIndex,
      endBarIndex,
      barCount: endBarIndex - startBarIndex + 1,
      preClose: effPreClose,
      open: dayOpen,
      high: roundN(dayHigh, decimals),
      low: roundN(dayLow, decimals),
      close: dayClose,
      closePrice: dayClose,
      changePct: dayChangePct,
      gapPct,
      isExDividend,
      totalVolume: dayCumVolume,
      buyVolume: dayCumBuyVol,
      sellVolume: dayCumSellVol,
      totalAmountCny: round2(dayCumTotalAmount),
      netAmountCny: round2(dayCumNetAmount),
      cumDeltaDaily: dayCumDelta,
      cvdHands: dayCumDelta,
      sweepCount: 0,
      largePrintCount: 0,
      limitUp,
      limitDown,
      openingRange: Number.isFinite(openRangeHigh) && Number.isFinite(openRangeLow) && openRangeHigh >= openRangeLow
        ? { high: roundN(openRangeHigh, decimals), low: roundN(openRangeLow, decimals) }
        : null,
      auction: auctionObj,
      granularity: dg.meta.granularity,
      directionFidelity: dayFidelity,
      inferredTickRatio,
      inferredVolRatio: inferredVolRatioDay,
      isFinal: sessionIsFinal,
      dataMode: dg.meta.dataMode,
      isIncomplete,
    });
  }

  // ==================== 滚动均量 (volMa5 / volMa10) 与宏观均价 (priceMa5 / priceMa10) ====================
  {
    let volSum5 = 0;
    let volSum10 = 0;
    let prSum5 = 0;
    let prSum10 = 0;
    for (let i = 0; i < bars.length; i += 1) {
      volSum5 += bars[i].volume;
      volSum10 += bars[i].volume;
      prSum5 += bars[i].close;
      prSum10 += bars[i].close;
      if (i >= 5) { volSum5 -= bars[i - 5].volume; prSum5 -= bars[i - 5].close; }
      if (i >= 10) { volSum10 -= bars[i - 10].volume; prSum10 -= bars[i - 10].close; }
      const n5 = Math.min(5, i + 1);
      const n10 = Math.min(10, i + 1);
      bars[i].volMa5 = Math.round(volSum5 / n5);
      bars[i].volMa10 = Math.round(volSum10 / n10);
      bars[i].priceMa5 = roundN(prSum5 / n5, decimals);
      bars[i].priceMa10 = roundN(prSum10 / n10, decimals);
    }
  }

  // ==================== 分日计算统计量基线（含早盘冷启动融合，防爆量日淹没正常日） ====================
  const globalSideVols = [];
  const globalTotVols = [];
  for (const bar of bars) {
    for (const lv of bar.levels) {
      if (lv.askVol > 0) globalSideVols.push(lv.askVol);
      if (lv.bidVol > 0) globalSideVols.push(lv.bidVol);
      if (lv.totalVol > 0) globalTotVols.push(lv.totalVol);
    }
  }
  globalSideVols.sort((a, b) => a - b);
  globalTotVols.sort((a, b) => a - b);
  const globalP95SideVol = Math.max(1, quantile(globalSideVols, 0.95));
  const globalP95TotVol = Math.max(1, quantile(globalTotVols, 0.95));

  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    const dayBars = bars.slice(sb.startBarIndex, sb.endBarIndex + 1);
    const dSideVols = [];
    const dBarVols = [];
    const dBarRanges = [];
    for (const b of dayBars) {
      dBarVols.push(b.volume);
      if (b.range > 0) dBarRanges.push(b.range);
      for (const lv of b.levels) {
        if (lv.askVol > 0) dSideVols.push(lv.askVol);
        if (lv.bidVol > 0) dSideVols.push(lv.bidVol);
      }
    }
    dSideVols.sort((a, b) => a - b);
    dBarVols.sort((a, b) => a - b);
    dBarRanges.sort((a, b) => a - b);

    // 盘中早盘冷启动保护：最新日若 <4 柱且存在前置已完成交易日，采用前日基线中位数作为稳定先验
    const isColdLiveStart = sIdx === sessionBreaks.length - 1 && !sb.isFinal && dayBars.length < 4 && dayStatsList.length > 0;
    const priorStats = dayStatsList.slice(-4);
    const pickPriorOrSelf = (selfVal, key) => isColdLiveStart ? medianOf(priorStats.map(p => p[key])) : selfVal;

    const imbQ = Number.isFinite(Number(cfg.minImbVolumePct)) ? clamp(Number(cfg.minImbVolumePct), 0.10, 0.95) : 0.55;
    const p50Side = pickPriorOrSelf(quantile(dSideVols, 0.50), 'p50Side');
    const p55Side = pickPriorOrSelf(quantile(dSideVols, imbQ), 'p55Side');
    const p65Side = pickPriorOrSelf(quantile(dSideVols, 0.65), 'p65Side');
    const p75Side = pickPriorOrSelf(quantile(dSideVols, 0.75), 'p75Side');
    const p90Side = pickPriorOrSelf(quantile(dSideVols, 0.90), 'p90Side');
    const p95Side = Math.max(1, pickPriorOrSelf(quantile(dSideVols, 0.95), 'p95Side'));
    const p15Vol = pickPriorOrSelf(quantile(dBarVols, 0.15) || 1, 'p15Vol');
    const medVol = pickPriorOrSelf(quantile(dBarVols, 0.50) || 1, 'medVol');
    const avgVol = pickPriorOrSelf(dBarVols.reduce((s, v) => s + v, 0) / Math.max(1, dBarVols.length), 'avgVol');
    const medRange = pickPriorOrSelf(quantile(dBarRanges, 0.50) || priceStep * 4, 'medRange');

    const minImbVol = (typeof cfg.minImbVolume === 'number' && Number.isFinite(cfg.minImbVolume) && cfg.minImbVolume >= 0)
      ? cfg.minImbVolume
      : Math.max(20, Math.round(p55Side));
    const minSmallFloor = (typeof cfg.minSmallPrintAdjVolume === 'number' && Number.isFinite(cfg.minSmallPrintAdjVolume))
      ? cfg.minSmallPrintAdjVolume
      : Math.max(20, Math.round(p65Side));
    const minLargeFloor = (typeof cfg.minLargePrintVolume === 'number' && Number.isFinite(cfg.minLargePrintVolume))
      ? cfg.minLargePrintVolume
      : Math.max(30, Math.round(p75Side));

    dayStatsList.push({
      p50Side, p55Side, p65Side, p75Side, p90Side, p95Side,
      p15Vol, medVol, avgVol, medRange,
      minImbVol, minSmallFloor, minLargeFloor,
      sortedBarVols: dBarVols,
    });
  }

  // ==================== 回填热力权重、比率标志、斜对角失衡与堆积带（严格 bucketIdx 相邻校验） ====================
  const stackedZones = [];
  const latestSessIdx = sessionBreaks.length - 1;
  const minCarrySess = Math.max(0, latestSessIdx - cfg.maxCarryOverSessions);

  for (const bar of bars) {
    const ds = dayStatsList[bar.sessionIndex];
    let rankBelow = 0;
    for (const v of ds.sortedBarVols) if (v <= bar.volume) rankBelow += 1;
    bar.volPctRank = roundN(rankBelow / Math.max(1, ds.sortedBarVols.length), 3);
    bar.volRelMedian = round2(bar.volume / Math.max(1, ds.medVol));

    const lvs = bar.levels;
    const m = lvs.length;
    const barSideList = [];
    for (const lv of lvs) {
      lv.bidHeat = roundN(clamp(lv.bidVol / globalP95SideVol, 0, 1), 3);
      lv.askHeat = roundN(clamp(lv.askVol / globalP95SideVol, 0, 1), 3);
      lv.volHeat = roundN(clamp(lv.totalVol / globalP95TotVol, 0, 1), 3);
      if (lv.bidVol > 0) barSideList.push(lv.bidVol);
      if (lv.askVol > 0) barSideList.push(lv.askVol);
    }
    const barMedSide = medianOf(barSideList);

    // 极端末端比率净化（P1-3：硬门槛 m>=3，零档 m>=4；P2-1：光头趋势柱提门槛；P1-6：午盘局部微单下限；推算粗粒度屏蔽）
    const isCoarseInferred = bar.granularity === 'history-1m' && bar.tickCount < 6 && bar.inferredVolRatio >= 0.5;
    if (!bar.isDoji && !isCoarseInferred && m >= 3) {
      const topLv = lvs[m - 1];
      const topPrevLv = lvs[m - 2];
      const botLv = lvs[0];
      const botNextLv = lvs[1];
      const topAdjacent = topLv.bucketIdx === topPrevLv.bucketIdx + 1;
      const botAdjacent = botNextLv.bucketIdx === botLv.bucketIdx + 1;

      const effSmallFloor = Math.max(20, Math.min(ds.minSmallFloor, Math.round(Math.max(20, barMedSide * 1.4))));
      const baseLargeFloor = Math.max(30, ds.minLargeFloor, Math.round(barMedSide * 1.8));
      // P2-1：光头趋势推进柱（收盘即最高/最低）提高大单墙门槛，减少顺势吃单误标阻力墙
      const topLargeFloor = (bar.isBull && bar.close >= bar.high - cfg.tickSize)
        ? Math.max(baseLargeFloor, Math.round(ds.p90Side), Math.round(barMedSide * 2.4))
        : baseLargeFloor;
      const botLargeFloor = (bar.isBear && bar.close <= bar.low + cfg.tickSize)
        ? Math.max(baseLargeFloor, Math.round(ds.p90Side), Math.round(barMedSide * 2.4))
        : baseLargeFloor;

      if (topAdjacent && !topLv.isLimitLocked && bar.topRatio != null) {
        const zeroGateSmall = topLv.askVol > 0 || (m >= 4 && topPrevLv.askVol >= Math.max(20, ds.p75Side) && bar.high > bar.open + eps);
        const zeroGateLarge = topPrevLv.askVol > 0 || (m >= 4 && topLv.askVol >= Math.max(30, ds.p90Side));
        if (bar.topRatio >= cfg.smallPrintThreshold && topPrevLv.askVol >= effSmallFloor && zeroGateSmall) {
          bar.topRatioFlag = 'small_print';
        } else if (bar.topRatio <= cfg.largePrintThreshold && topLv.askVol >= topLargeFloor && zeroGateLarge) {
          bar.topRatioFlag = 'large_print';
        }
      }

      if (botAdjacent && !botLv.isLimitLocked && bar.bottomRatio != null) {
        const zeroGateSmall = botLv.bidVol > 0 || (m >= 4 && botNextLv.bidVol >= Math.max(20, ds.p75Side) && bar.low < bar.open - eps);
        const zeroGateLarge = botNextLv.bidVol > 0 || (m >= 4 && botLv.bidVol >= Math.max(30, ds.p90Side));
        if (bar.bottomRatio >= cfg.smallPrintThreshold && botNextLv.bidVol >= effSmallFloor && zeroGateSmall) {
          bar.bottomRatioFlag = 'small_print';
        } else if (bar.bottomRatio <= cfg.largePrintThreshold && botLv.bidVol >= botLargeFloor && zeroGateLarge) {
          bar.bottomRatioFlag = 'large_print';
        }
      }
    }

    // 失衡与斜对角配对（P1-1：强制校验 bucketIdx 相邻，禁止稀疏跨跳误配）
    for (let j = 0; j < m; j += 1) {
      const lv = lvs[j];
      if (lv.isLimitLocked) continue;

      if (cfg.imbalanceMode === 'horizontal') {
        lv.diagBuyPairPrice = lv.price;
        lv.diagSellPairPrice = lv.price;
        lv.diagBuyRatio = lv.bidVol === 0 ? (lv.askVol > 0 ? 999 : null) : round2(lv.askVol / lv.bidVol);
        lv.diagSellRatio = lv.askVol === 0 ? (lv.bidVol > 0 ? 999 : null) : round2(lv.bidVol / lv.askVol);
        lv.buyRatio = lv.diagBuyRatio;
        lv.sellRatio = lv.diagSellRatio;
        if (lv.askVol >= ds.minImbVol && (lv.bidVol === 0 || lv.askVol / lv.bidVol >= cfg.imbalanceRatio)) {
          lv.buyImb = true;
          bar.buyImbalanceCount += 1;
        }
        if (lv.bidVol >= ds.minImbVol && (lv.askVol === 0 || lv.bidVol / lv.askVol >= cfg.imbalanceRatio)) {
          lv.sellImb = true;
          bar.sellImbalanceCount += 1;
        }
      } else {
        if (j >= 1) {
          const prev = lvs[j - 1];
          if (lv.bucketIdx === prev.bucketIdx + 1) {
            lv.diagBuyPairPrice = prev.price;
            if (!prev.isLimitLocked && prev.totalVol > 0) {
              const ratio = prev.bidVol === 0 ? (lv.askVol > 0 ? 999 : null) : round2(lv.askVol / prev.bidVol);
              lv.buyRatio = ratio;
              lv.diagBuyRatio = ratio;
              if (lv.askVol >= ds.minImbVol && (prev.bidVol === 0 || lv.askVol / prev.bidVol >= cfg.imbalanceRatio)) {
                lv.buyImb = true;
                bar.buyImbalanceCount += 1;
              }
            }
          }
        }
        if (j <= m - 2) {
          const next = lvs[j + 1];
          if (next.bucketIdx === lv.bucketIdx + 1) {
            lv.diagSellPairPrice = next.price;
            if (!next.isLimitLocked && next.totalVol > 0) {
              const ratio = next.askVol === 0 ? (lv.bidVol > 0 ? 999 : null) : round2(lv.bidVol / next.askVol);
              lv.sellRatio = ratio;
              lv.diagSellRatio = ratio;
              if (lv.bidVol >= ds.minImbVol && (next.askVol === 0 || lv.bidVol / next.askVol >= cfg.imbalanceRatio)) {
                lv.sellImb = true;
                bar.sellImbalanceCount += 1;
              }
            }
          }
        }
      }
    }

    // 连续 >= stackCount 档失衡堆积（强制 bucketIdx 连续无空洞）
    const scanStacks = (isBuy) => {
      let j = 0;
      while (j < m) {
        const flag = isBuy ? lvs[j].buyImb : lvs[j].sellImb;
        if (flag && lvs[j].totalVol > 0) {
          const startJ = j;
          let imbVol = isBuy ? lvs[j].askVol : lvs[j].bidVol;
          j += 1;
          while (j < m && (isBuy ? lvs[j].buyImb : lvs[j].sellImb) && lvs[j].totalVol > 0 && lvs[j].bucketIdx === lvs[j - 1].bucketIdx + 1) {
            imbVol += isBuy ? lvs[j].askVol : lvs[j].bidVol;
            j += 1;
          }
          const runLen = j - startJ;
          if (runLen >= cfg.stackCount) {
            if (isBuy) bar.hasStackedBuy = true;
            else bar.hasStackedSell = true;
            for (let k = startJ; k < j; k += 1) {
              if (isBuy) lvs[k].isStackedBuy = true;
              else lvs[k].isStackedSell = true;
            }
            const isInferredBar = bar.inferredVolRatio >= 0.5;
            const quality = (!isInferredBar && bar.volume >= ds.avgVol * 1.05 && (isBuy ? (bar.isBull || bar.delta > 0) : (bar.isBear || bar.delta < 0)))
              ? 'high'
              : 'normal';
            const loP = lvs[startJ].price;
            const hiP = lvs[j - 1].price;
            const isCarryOver = bar.sessionIndex < latestSessIdx;
            const type = isBuy ? 'support' : 'resistance';
            stackedZones.push({
              id: `${isBuy ? 'sup' : 'res'}-${bar.index}-${startJ}`,
              type,
              direction: isBuy ? 'bull' : 'bear',
              label: formatZoneRangeLabel(type, loP, hiP, decimals, isCarryOver, bar.shortDate),
              originSessionIndex: bar.sessionIndex,
              originTradeDate: bar.tradeDate,
              originShortDate: bar.shortDate,
              isCarryOver,
              brokenByGap: false,
              directionFidelity: isInferredBar ? 'inferred' : 'exchange-side',
              startBarIndex: bar.index,
              endBarIndex: bars.length - 1,
              lowPrice: loP,
              highPrice: hiP,
              count: runLen,
              totalImbVolume: imbVol,
              active: true,
              brokenAtBarIndex: null,
              quality,
              isPrimary: false,
              relevanceRank: 99,
              testedBarIndices: [],
            });
          }
        } else {
          j += 1;
        }
      }
    };
    scanStacks(true);
    scanStacks(false);
  }

  // 评估堆积带跨日生命周期（含隔夜跳空击穿失效与除权日断开）
  for (const zone of stackedZones) {
    if (!cfg.carryOverStackedZones && zone.isCarryOver) {
      zone.active = false;
      zone.endBarIndex = sessionBreaks[zone.originSessionIndex].endBarIndex;
      continue;
    }
    if (zone.originSessionIndex < minCarrySess) {
      zone.active = false;
      zone.endBarIndex = sessionBreaks[zone.originSessionIndex].endBarIndex;
      continue;
    }
    for (let k = zone.startBarIndex + 1; k < bars.length; k += 1) {
      const b = bars[k];
      // 除权日断开跨日堆积带（不跨除权缺口延续）
      if (b.isSessionFirstBar && b.sessionIndex > zone.originSessionIndex && sessionBreaks[b.sessionIndex]?.isExDividend) {
        zone.active = false;
        zone.brokenByGap = true;
        zone.brokenAtBarIndex = k;
        zone.endBarIndex = k - 1;
        break;
      }
      if (zone.type === 'support') {
        const gapBroken = b.isSessionFirstBar && b.sessionIndex > zone.originSessionIndex && b.open < zone.lowPrice - eps && b.close < zone.lowPrice - eps;
        const broken = gapBroken || (cfg.zoneInvalidationMode === 'extreme'
          ? (b.low < zone.lowPrice - eps)
          : (b.isFinal && b.close < zone.lowPrice - eps));
        if (broken) {
          zone.active = false;
          zone.brokenByGap = gapBroken;
          zone.brokenAtBarIndex = k;
          zone.endBarIndex = k;
          break;
        }
        if (b.low <= zone.highPrice + priceStep + eps && b.close >= zone.lowPrice - eps) {
          zone.testedBarIndices.push(k);
        }
      } else {
        const gapBroken = b.isSessionFirstBar && b.sessionIndex > zone.originSessionIndex && b.open > zone.highPrice + eps && b.close > zone.highPrice + eps;
        const broken = gapBroken || (cfg.zoneInvalidationMode === 'extreme'
          ? (b.high > zone.highPrice + eps)
          : (b.isFinal && b.close > zone.highPrice + eps));
        if (broken) {
          zone.active = false;
          zone.brokenByGap = gapBroken;
          zone.brokenAtBarIndex = k;
          zone.endBarIndex = k;
          break;
        }
        if (b.high >= zone.lowPrice - priceStep - eps && b.close <= zone.highPrice + eps) {
          zone.testedBarIndices.push(k);
        }
      }
    }
  }

  const latestClose = bars[bars.length - 1].close;
  const latestDayStats = dayStatsList[latestSessIdx];
  const rankActiveZones = type => {
    const actives = stackedZones.filter(z => z.active && z.type === type);
    actives.sort((a, b) => {
      const distA = Math.abs((a.lowPrice + a.highPrice) / 2 - latestClose) / Math.max(priceStep, latestDayStats.medRange);
      const distB = Math.abs((b.lowPrice + b.highPrice) / 2 - latestClose) / Math.max(priceStep, latestDayStats.medRange);
      const agePenaltyA = (latestSessIdx - a.originSessionIndex) * 0.25;
      const agePenaltyB = (latestSessIdx - b.originSessionIndex) * 0.25;
      const scoreA = distA + agePenaltyA - (a.quality === 'high' ? 0.6 : 0);
      const scoreB = distB + agePenaltyB - (b.quality === 'high' ? 0.6 : 0);
      return scoreA - scoreB;
    });
    actives.forEach((z, idx) => {
      z.relevanceRank = idx + 1;
      z.isPrimary = idx < 2;
    });
  };
  rankActiveZones('support');
  rankActiveZones('resistance');

  // 逐日构建因果 referenceLevels（Day d >= 1 使用真实 dailyProfiles[d-1] 与 sessionBreaks[d-1]）
  const dayReferenceLevels = [];
  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    const priorProf = sIdx > 0 ? dailyProfiles[sIdx - 1] : null;
    const priorSb = sIdx > 0 ? sessionBreaks[sIdx - 1] : null;
    const priorInfo = sIdx > 0 ? {
      high: priorSb.high,
      low: priorSb.low,
      close: priorSb.close,
      vah: priorProf?.vah ?? null,
      val: priorProf?.val ?? null,
      pocPrice: priorProf?.pocPrice ?? null,
    } : null;
    const sessionKeyInput = sIdx === latestSessIdx ? keyLevels : { prevClose: sb.preClose };
    dayReferenceLevels.push(buildReferenceLevels(
      sessionKeyInput,
      { preClose: sb.preClose, open: sb.open, limitUp: sb.limitUp, limitDown: sb.limitDown },
      sb.openingRange,
      dailyProfiles[sIdx],
      sb.high,
      sb.low,
      decimals,
      priorInfo,
    ));
  }
  const referenceLevels = dayReferenceLevels[latestSessIdx];

  // ==================== V4 吸收区间检测（基础默认参数
  const absorptionZones = [];
  const excludedAbsorptionZones = [];
  {
    const absMaxDr = Number.isFinite(Number(cfg.absMaxDeltaRatio)) ? Number(cfg.absMaxDeltaRatio) : 0.15;
    const absMinBars = Math.max(2, Math.round(Number(cfg.absMinBars) || 4));
    const absVolFloor = Number.isFinite(Number(cfg.absVolFloor)) ? Number(cfg.absVolFloor) : 0.85;
    const absNetDrCap = config?.absNetDeltaRatioCap != null
      ? Number(config.absNetDeltaRatioCap)
      : (Math.abs(absMaxDr - 0.15) < 1e-6 ? Number(cfg.absNetDeltaRatioCap ?? 0.10) : Math.min(0.20, absMaxDr * 0.64));
    let i = 0;
    while (i < bars.length) {
      const b0 = bars[i];
      const ds = dayStatsList[b0.sessionIndex];
      const narrowBarMax = Math.max(ds.medRange * 1.20, priceStep * 6);
      const maxBandSpan = Math.max(ds.medRange * 1.60, priceStep * 8);
      if (b0.isLimitLocked || b0.volume < ds.medVol * 0.60 || b0.range > narrowBarMax || Math.abs(b0.deltaRatio) > absMaxDr) {
        i += 1;
        continue;
      }
      let runHigh = b0.high;
      let runLow = b0.low;
      let runVol = 0;
      let runDelta = 0;
      let hasClosingTouch = false;
      let j = i;
      while (j < bars.length) {
        const b = bars[j];
        if (b.sessionIndex !== b0.sessionIndex) break; // 严禁跨日拼接吸收区！
        if (b.isLimitLocked || b.volume < ds.medVol * 0.60 || b.range > narrowBarMax || Math.abs(b.deltaRatio) > absMaxDr) break;
        const nextHi = Math.max(runHigh, b.high);
        const nextLo = Math.min(runLow, b.low);
        if (nextHi - nextLo > maxBandSpan + eps) break;
        runHigh = nextHi;
        runLow = nextLo;
        runVol += b.volume;
        runDelta += b.delta;
        if (b.isClosingWindow || b.startSec >= SEC_CLOSING_ABS_START) hasClosingTouch = true;
        j += 1;
      }
      const count = j - i;
      const avgVol = count > 0 ? runVol / count : 0;
      const netDr = runVol > 0 ? Math.abs(runDelta) / runVol : 1;
      if (count >= absMinBars && netDr <= absNetDrCap) {
        const sb = sessionBreaks[b0.sessionIndex];
        const minDispDay = Math.max(ds.medRange * 1.0, priceStep * 4);
        let absorptionContext = 'mid_trend_pause';
        let contextLabel = '横盘蓄势';
        if (b0.barIndexInSession === 0) {
          // P1-5 修复：开盘首柱起形成的高量平衡区标为开盘平衡，绝不误标低位吸筹
          absorptionContext = 'opening_balance';
          contextLabel = '开盘平衡';
        } else {
          const preStart = Math.max(sb.startBarIndex, i - 3);
          const priorMove = bars[i - 1].close - bars[preStart].open;
          const midBand = (runHigh + runLow) / 2;
          const refVwap = bars[j - 1].vwap;
          if (priorMove <= -minDispDay * 0.5 && midBand <= refVwap + ds.medRange * 0.5) {
            absorptionContext = 'bottom_accumulation';
            contextLabel = '低位吸筹';
          } else if (priorMove >= minDispDay * 0.5 && midBand >= refVwap - ds.medRange * 0.5) {
            absorptionContext = 'top_distribution';
            contextLabel = '高位滞涨';
          }
        }

        const zoneObj = {
          id: `${hasClosingTouch && cfg.excludeClosingWindowAbsorption ? 'abs-excl' : 'abs'}-${i}-${j - 1}`,
          sessionIndex: b0.sessionIndex,
          tradeDate: b0.tradeDate,
          startBarIndex: i,
          endBarIndex: j - 1,
          lowPrice: roundN(runLow, decimals),
          highPrice: roundN(runHigh, decimals),
          barCount: count,
          totalVolume: runVol,
          netDelta: runDelta,
          deltaRatio: roundN(runVol > 0 ? runDelta / runVol : 0, 4),
          avgBarVolume: Math.round(avgVol),
          absorptionContext,
          contextLabel,
          status: hasClosingTouch && cfg.excludeClosingWindowAbsorption ? 'excluded' : 'active',
          excludedReason: hasClosingTouch && cfg.excludeClosingWindowAbsorption ? 'closing_window' : null,
          breakoutBarIndex: null,
          breakoutDirection: null,
        };

        if (hasClosingTouch && cfg.excludeClosingWindowAbsorption) {
          if (avgVol >= ds.medVol * 0.68) excludedAbsorptionZones.push(zoneObj);
        } else if (avgVol >= ds.medVol * absVolFloor) {
          absorptionZones.push(zoneObj);
        }
        i = j;
      } else {
        i += 1;
      }
    }
  }

  // ==================== 因果市场结构上下文（每日开盘重置，严禁跨夜比较） ====================
  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    const ds = dayStatsList[sIdx];
    const minDisp = Math.max(ds.medRange * 1.0, priceStep * 4);
    let runningHigh = -Infinity;
    let runningLow = Infinity;
    for (let i = sb.startBarIndex; i <= sb.endBarIndex; i += 1) {
      const bar = bars[i];
      if (bar.barIndexInSession >= 1) {
        bar.isSessionHigh = bar.high > runningHigh - eps;
        bar.isSessionLow = bar.low < runningLow + eps;
      }
      if (bar.barIndexInSession >= 2) {
        const w5Start = Math.max(sb.startBarIndex, i - 5);
        const w4Start = Math.max(sb.startBarIndex, i - 4);
        let prev5Hi = -Infinity;
        let prev5Lo = Infinity;
        for (let k = w5Start; k < i; k += 1) {
          if (bars[k].high > prev5Hi) prev5Hi = bars[k].high;
          if (bars[k].low < prev5Lo) prev5Lo = bars[k].low;
        }
        let prev4Hi = -Infinity;
        let prev4Lo = Infinity;
        for (let k = w4Start; k < i; k += 1) {
          if (bars[k].high > prev4Hi) prev4Hi = bars[k].high;
          if (bars[k].low < prev4Lo) prev4Lo = bars[k].low;
        }
        bar.isLocalSwingHigh = bar.high >= prev5Hi - priceStep - eps && (bar.high - prev4Lo) >= minDisp - eps;
        bar.isLocalSwingLow = bar.low <= prev5Lo + priceStep + eps && (prev4Hi - bar.low) >= minDisp - eps;
      }
      if (bar.high > runningHigh) runningHigh = bar.high;
      if (bar.low < runningLow) runningLow = bar.low;
    }
  }

  // ==================== 逐柱原子信号 + Layer B 高置信机会检测 ====================
  const signals = [];
  const signalsByBar = new Map();
  let signalSeq = 0;
  const pushSignal = (bar, payload) => {
    const id = `sig-${bar.index}-${++signalSeq}`;
    const semantics = buildAShareSemantics(payload.direction || 'neutral');
    const item = {
      id,
      barIndex: bar.index,
      sessionIndex: bar.sessionIndex,
      tradeDate: bar.tradeDate,
      barLabel: bar.label,
      barTime: bar.endTime || bar.startTime,
      isFinal: bar.isFinal,
      ...(payload.direction === 'bull' || payload.direction === 'bear'
        ? semantics
        : { actionBias: 'info', shortAction: '封板监控', aShareAction: '结合关键价位持续观察' }),
      ...payload,
    };
    signals.push(item);
    bar.signalIds.push(id);
    let list = signalsByBar.get(bar.index);
    if (!list) {
      list = [];
      signalsByBar.set(bar.index, list);
    }
    list.push(item);
    return item;
  };

  const perBarCandidates = new Map();
  const addTrigger = (barIdx, dir, trigger) => {
    let rec = perBarCandidates.get(barIdx);
    if (!rec) {
      rec = { bull: [], bear: [] };
      perBarCandidates.set(barIdx, rec);
    }
    rec[dir].push(trigger);
  };

  const usedS1ZoneIds = new Set(); // 堆积带首次回踩去重跨日保留

  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    const ds = dayStatsList[sIdx];
    const dayRefs = dayReferenceLevels[sIdx];
    const proxTol = Math.max(priceStep * 2, ds.medRange * 0.35);
    const majorSupportRefs = dayRefs.filter(l => ['prevLow', 'priorVal', 'prevMonthLow', 'prevClose', 'openingRangeLow', 'support'].includes(l.key));
    const majorResistanceRefs = dayRefs.filter(l => ['prevHigh', 'priorVah', 'prevMonthHigh', 'prevClose', 'openingRangeHigh', 'resistance'].includes(l.key));
    const s7ResistanceRefs = dayRefs.filter(l => ['prevHigh', 'priorVah', 'prevMonthHigh', 'resistance'].includes(l.key));
    const usedS5LevelDir = new Set();
    const usedS4bDir = new Set();

    const isNearSupport = (bar, i) => {
      for (const r of majorSupportRefs) {
        if (r.key === 'openingRangeLow' && bar.barIndexInSession < 2) continue;
        if (Math.abs(bar.low - r.price) <= proxTol) return true;
      }
      if (bar.barIndexInSession >= 3 && developingVaByBar[i]?.val != null && Math.abs(bar.low - developingVaByBar[i].val) <= proxTol) return true;
      for (const z of stackedZones) {
        if (z.type === 'support' && z.startBarIndex < i && (z.brokenAtBarIndex == null || z.brokenAtBarIndex >= i)) {
          if (bar.low <= z.highPrice + proxTol && bar.low >= z.lowPrice - proxTol) return true;
        }
      }
      return false;
    };

    const isNearResistance = (bar, i) => {
      for (const r of majorResistanceRefs) {
        if (r.key === 'openingRangeHigh' && bar.barIndexInSession < 2) continue;
        if (Math.abs(bar.high - r.price) <= proxTol) return true;
      }
      if (bar.barIndexInSession >= 3 && developingVaByBar[i]?.vah != null && Math.abs(bar.high - developingVaByBar[i].vah) <= proxTol) return true;
      for (const z of stackedZones) {
        if (z.type === 'resistance' && z.startBarIndex < i && (z.brokenAtBarIndex == null || z.brokenAtBarIndex >= i)) {
          if (bar.high >= z.lowPrice - proxTol && bar.high <= z.highPrice + proxTol) return true;
        }
      }
      return false;
    };

    for (let i = sb.startBarIndex; i <= sb.endBarIndex; i += 1) {
      const bar = bars[i];
      const lvs = bar.levels;
      const m = lvs.length;
      const topLv = m > 0 ? lvs[m - 1] : null;
      const topPrevLv = m > 1 ? lvs[m - 2] : null;
      const botLv = m > 0 ? lvs[0] : null;
      const botNextLv = m > 1 ? lvs[1] : null;
      const closePos = bar.range > 1e-9 ? (bar.close - bar.low) / bar.range : 0.5;
      const barSideVols = [];
      for (const lv of lvs) {
        if (lv.bidVol > 0) barSideVols.push(lv.bidVol);
        if (lv.askVol > 0) barSideVols.push(lv.askVol);
      }
      const barMedSide = medianOf(barSideVols);

      // Master 4-Condition Gate
      const bullGate = {
        c1Delta: bar.delta > 0,
        c2Candle: bar.isBull,
        c3Initiative: bar.buyImbalanceCount > 0 || bar.hasStackedBuy || bar.pocMigration === 'up' || closePos >= 0.65,
        c4Imbalance: bar.buyImbalanceCount > 0 || bar.hasStackedBuy || (bar.buyVolume > bar.sellVolume * 1.35 && bar.buyVolume >= ds.minImbVol),
      };
      bullGate.passedCount = Number(bullGate.c1Delta) + Number(bullGate.c2Candle) + Number(bullGate.c3Initiative) + Number(bullGate.c4Imbalance);
      bullGate.passed = bullGate.passedCount === 4;

      const bearGate = {
        c1Delta: bar.delta < 0,
        c2Candle: bar.isBear,
        c3Initiative: bar.sellImbalanceCount > 0 || bar.hasStackedSell || bar.pocMigration === 'down' || closePos <= 0.35,
        c4Imbalance: bar.sellImbalanceCount > 0 || bar.hasStackedSell || (bar.sellVolume > bar.buyVolume * 1.35 && bar.sellVolume >= ds.minImbVol),
      };
      bearGate.passedCount = Number(bearGate.c1Delta) + Number(bearGate.c2Candle) + Number(bearGate.c3Initiative) + Number(bearGate.c4Imbalance);
      bearGate.passed = bearGate.passedCount === 4;
      bar.masterGate = { bull: bullGate, bear: bearGate };

      // Web Base P1-6：区分真正 涨停封板 与 触板炸板（收盘回落低于涨停价 1 跳以上时严禁标黄色 涨停封板！）
      if (bar.hasLimitUpTouch) {
        const isBroken = Boolean(sb.limitUp != null && bar.close < sb.limitUp - cfg.tickSize * 0.5);
        if (isBroken) {
          pushSignal(bar, {
            signalType: 'limit_up_break',
            kind: 'limit_up_break',
            direction: 'bear',
            confidence: 'high',
            shortAction: '触板炸板',
            shortTag: '触板炸板',
            isLimitUpBreak: true,
            price: sb.limitUp,
            priceZone: [bar.close, sb.limitUp],
            metrics: { limitUp: sb.limitUp, close: bar.close, breakSellVol: bar.limitUpBreakSellVol, barVolume: bar.volume },
            aShareAction: `盘中触及涨停 ${fmtPrice(sb.limitUp, decimals)} 后开板回落收于 ${fmtPrice(bar.close, decimals)}（触板炸板），警惕高位派发与回撤风险`,
          });
        } else {
          pushSignal(bar, {
            signalType: 'limit_up_lock',
            kind: 'limit_up_lock',
            direction: 'neutral',
            confidence: 'high',
            shortAction: '封板监控',
            shortTag: '涨停封板',
            isLimitUpBreak: false,
            price: sb.limitUp,
            priceZone: [sb.limitUp, sb.limitUp],
            metrics: { limitUp: sb.limitUp, breakSellVol: bar.limitUpBreakSellVol, barVolume: bar.volume },
            aShareAction: bar.limitUpBreakSellVol > 0
              ? `涨停封板区出现 ${bar.limitUpBreakSellVol} 手炸板抛压，常规失衡与比率已自动屏蔽`
              : '触及涨停板封单区，常规斜对角失衡与末端比率已自动屏蔽',
          });
        }
      }
      if (bar.hasLimitDownTouch) {
        pushSignal(bar, {
          signalType: 'limit_down_lock',
          kind: 'limit_down_lock',
          direction: 'neutral',
          confidence: 'high',
          shortAction: '封板监控',
          price: sb.limitDown,
          priceZone: [sb.limitDown, sb.limitDown],
          metrics: { limitDown: sb.limitDown, liftBuyVol: bar.limitDownLiftBuyVol, barVolume: bar.volume },
          aShareAction: bar.limitDownLiftBuyVol > 0
            ? `跌停封板区出现 ${bar.limitDownLiftBuyVol} 手翘板承接，常规失衡与比率已自动屏蔽`
            : '触及跌停板封单区，常规斜对角失衡与末端比率已自动屏蔽',
        });
      }

      // 末端比率信号
      if (bar.topRatioFlag === 'small_print') {
        pushSignal(bar, {
          signalType: 'top_small_print', direction: 'bear', confidence: bar.topRatio >= 100 ? 'high' : 'medium',
          price: topLv.price, priceZone: [topPrevLv.price, topLv.price], invalidationPrice: roundN(bar.high + 2 * cfg.tickSize, decimals),
          metrics: { topRatio: bar.topRatio, topAsk: topLv.askVol, topPrevAsk: topPrevLv.askVol },
        });
      } else if (bar.topRatioFlag === 'large_print') {
        pushSignal(bar, {
          signalType: 'top_large_print', direction: 'bear', confidence: bar.topRatio < cfg.largePrintIdealThreshold ? 'high' : 'medium',
          price: topLv.price, priceZone: [topPrevLv.price, topLv.price], invalidationPrice: roundN(bar.high + 2 * cfg.tickSize, decimals),
          metrics: { topRatio: bar.topRatio, topAsk: topLv.askVol, topPrevAsk: topPrevLv.askVol, ideal: bar.topRatio < cfg.largePrintIdealThreshold, clusterVol: bar.topClusterAskVol },
        });
      }
      if (bar.bottomRatioFlag === 'small_print') {
        pushSignal(bar, {
          signalType: 'bottom_small_print', direction: 'bull', confidence: bar.bottomRatio >= 100 ? 'high' : 'medium',
          price: botLv.price, priceZone: [botLv.price, botNextLv.price], invalidationPrice: roundN(bar.low - 2 * cfg.tickSize, decimals),
          metrics: { bottomRatio: bar.bottomRatio, botBid: botLv.bidVol, botNextBid: botNextLv.bidVol },
        });
      } else if (bar.bottomRatioFlag === 'large_print') {
        pushSignal(bar, {
          signalType: 'bottom_large_print', direction: 'bull', confidence: bar.bottomRatio < cfg.largePrintIdealThreshold ? 'high' : 'medium',
          price: botLv.price, priceZone: [botLv.price, botNextLv.price], invalidationPrice: roundN(bar.low - 2 * cfg.tickSize, decimals),
          metrics: { bottomRatio: bar.bottomRatio, botBid: botLv.bidVol, botNextBid: botNextLv.bidVol, ideal: bar.bottomRatio < cfg.largePrintIdealThreshold, clusterVol: bar.bottomClusterBidVol },
        });
      }

      // 影线反向失衡
      if (bar.isBear && bar.high > bar.open + eps) {
        const upperWickBuyImbs = lvs.filter(lv => lv.price > bar.open + eps && lv.buyImb && !lv.isLimitLocked);
        if (upperWickBuyImbs.length > 0) {
          pushSignal(bar, {
            signalType: 'wick_imbalance_bear', direction: 'bear', confidence: bar.hasStackedSell || upperWickBuyImbs.length >= 2 ? 'high' : 'medium',
            price: upperWickBuyImbs[upperWickBuyImbs.length - 1].price, priceZone: [bar.open, bar.high], invalidationPrice: roundN(bar.high + 2 * cfg.tickSize, decimals),
            metrics: { wickImbCount: upperWickBuyImbs.length, wickAskVol: upperWickBuyImbs.reduce((s, l) => s + l.askVol, 0) },
          });
        }
      }
      if (bar.isBull && bar.low < bar.open - eps) {
        const lowerWickSellImbs = lvs.filter(lv => lv.price < bar.open - eps && lv.sellImb && !lv.isLimitLocked);
        if (lowerWickSellImbs.length > 0) {
          pushSignal(bar, {
            signalType: 'wick_imbalance_bull', direction: 'bull', confidence: bar.hasStackedBuy || lowerWickSellImbs.length >= 2 ? 'high' : 'medium',
            price: lowerWickSellImbs[0].price, priceZone: [bar.low, bar.open], invalidationPrice: roundN(bar.low - 2 * cfg.tickSize, decimals),
            metrics: { wickImbCount: lowerWickSellImbs.length, wickBidVol: lowerWickSellImbs.reduce((s, l) => s + l.bidVol, 0) },
          });
        }
      }

      // 极值 POC
      if (bar.pocZone === 'top' && bar.close < bar.pocPrice - eps && (bar.isBear || closePos <= 0.42) && !topLv?.isLimitLocked) {
        pushSignal(bar, {
          signalType: 'top_poc_rejection', direction: 'bear', confidence: bar.isBear && bar.delta < 0 ? 'high' : 'medium',
          price: bar.pocPrice, priceZone: [bar.pocPrice, bar.high], invalidationPrice: roundN(bar.high + 2 * cfg.tickSize, decimals),
          metrics: { pocPrice: bar.pocPrice, pocVolume: bar.pocVolume, pocPos: bar.pocPos, pocMigration: bar.pocMigration },
        });
      } else if (bar.pocZone === 'bottom' && bar.close > bar.pocPrice + eps && (bar.isBull || closePos >= 0.58) && !botLv?.isLimitLocked) {
        pushSignal(bar, {
          signalType: 'bottom_poc_support', direction: 'bull', confidence: bar.isBull && bar.delta > 0 ? 'high' : 'medium',
          price: bar.pocPrice, priceZone: [bar.low, bar.pocPrice], invalidationPrice: roundN(bar.low - 2 * cfg.tickSize, decimals),
          metrics: { pocPrice: bar.pocPrice, pocVolume: bar.pocVolume, pocPos: bar.pocPos, pocMigration: bar.pocMigration },
        });
      }

      // 软背离早期预警（P0-4：消除与底/顶 POC 承接反杀的同柱自相矛盾）
      if (bar.barIndexInSession >= 1) {
        if (bar.isBull && bar.delta < 0 && Math.abs(bar.deltaRatio) >= 0.14 && bar.volume >= ds.medVol * 0.7 && !topLv?.isLimitLocked
          && !(bar.pocZone === 'bottom' && closePos >= 0.65)) {
          pushSignal(bar, {
            signalType: 'soft_bear_divergence', direction: 'bear', confidence: 'low',
            price: bar.high, priceZone: [bar.open, bar.high], invalidationPrice: roundN(bar.high + 2 * cfg.tickSize, decimals),
            metrics: { delta: bar.delta, deltaRatio: bar.deltaRatio, sellVolume: bar.sellVolume },
          });
        } else if (bar.isBear && bar.delta > 0 && bar.deltaRatio >= 0.14 && bar.volume >= ds.medVol * 0.7 && !botLv?.isLimitLocked
          && !(bar.pocZone === 'top' && closePos <= 0.35)) {
          pushSignal(bar, {
            signalType: 'soft_bull_divergence', direction: 'bull', confidence: 'low',
            price: bar.low, priceZone: [bar.low, bar.open], invalidationPrice: roundN(bar.low - 2 * cfg.tickSize, decimals),
            metrics: { delta: bar.delta, deltaRatio: bar.deltaRatio, buyVolume: bar.buyVolume },
          });
        }
      }

      // -------------------- Layer B 硬闸门（P1-6：午盘 U 型校准 + 尾盘/首柱屏蔽） --------------------
      if (bar.isLimitLocked) continue;
      if (bar.barIndexInSession === 0) continue; // P1-6：无前置结构上下文的首柱不发主推机会
      if (bar.startSec >= SEC_CLOSING_WINDOW || bar.closingVolumeRatio >= 0.45) continue; // P1-6：屏蔽 14:50+ 尾盘竞价扰动

      const localSlice = bars.slice(Math.max(sb.startBarIndex, i - 3), i + 1).map(b => b.volume);
      const localMed = medianOf(localSlice);
      const baseVolFloor = Math.min(0.65 * ds.medVol, Math.max(ds.p15Vol, 0.68 * localMed));
      const strongDeltaVolFloor = Math.min(0.55 * ds.medVol, Math.max(ds.p15Vol, 0.55 * localMed));
      const effVolFloor = Math.abs(bar.deltaRatio) >= 0.35 ? strongDeltaVolFloor : baseVolFloor;
      const minActiveRange = Math.max(priceStep * 2, ds.medRange * 0.45);
      if (bar.range < minActiveRange) continue;

      const nearSup = isNearSupport(bar, i);
      const nearRes = isNearResistance(bar, i);
      const bullStructureOk = bar.isLocalSwingLow || bar.isSessionLow || nearSup;
      const bearStructureOk = bar.isLocalSwingHigh || bar.isSessionHigh || nearRes;

      // 1) S1：有效堆积带首次回踩（对高确定性回踩放宽至 strongDeltaVolFloor，支持跨日延续带回踩）
      if (bar.volume >= strongDeltaVolFloor) {
        for (const zone of stackedZones) {
          if (usedS1ZoneIds.has(zone.id) || zone.startBarIndex >= i) continue;
          if (zone.brokenAtBarIndex != null && zone.brokenAtBarIndex <= i) continue;
          if (!zone.testedBarIndices.includes(i)) continue;
          if (zone.type === 'support' && bar.isBull && bar.deltaRatio >= 0.06 && bar.close >= zone.lowPrice - eps) {
            usedS1ZoneIds.add(zone.id);
            const inv = zone.lowPrice - 2 * cfg.tickSize;
            addTrigger(i, 'bull', {
              code: 'S1', copyKey: 'S1_bull', pts: 34, invalidationPrice: inv,
              invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（买方堆积带下沿外2跳）则支撑失效`,
              priceZone: [zone.lowPrice, zone.highPrice],
              detail: `首次回踩${zone.isCarryOver ? '跨日' : ''}买方堆积带 ${fmtPrice(zone.lowPrice, decimals)}–${fmtPrice(zone.highPrice, decimals)} 未破并收阳承接`,
              atKeyLevel: true,
            });
            break;
          }
          if (zone.type === 'resistance' && bar.isBear && bar.deltaRatio <= -0.06 && bar.close <= zone.highPrice + eps) {
            usedS1ZoneIds.add(zone.id);
            const inv = zone.highPrice + 2 * cfg.tickSize;
            addTrigger(i, 'bear', {
              code: 'S1', copyKey: 'S1_bear', pts: 34, invalidationPrice: inv,
              invalidationReason: `收盘有效站上 ${fmtPrice(inv, decimals)}（卖方堆积带上沿外2跳）则阻力化解`,
              priceZone: [zone.lowPrice, zone.highPrice],
              detail: `首次反抽${zone.isCarryOver ? '跨日' : ''}卖方堆积带 ${fmtPrice(zone.lowPrice, decimals)}–${fmtPrice(zone.highPrice, decimals)} 遇阻收阴`,
              atKeyLevel: true,
            });
            break;
          }
        }
      }

      if (bar.volume < effVolFloor) continue;

      // 2) S4a：同日非尾盘吸收区放量突破（严格同日，绝不把隔夜跳空算作盘中吸收突破）
      let s4aFiredBull = false;
      let s4aFiredBear = false;
      for (const az of absorptionZones) {
        if (az.sessionIndex !== sIdx || az.status !== 'active' || i <= az.endBarIndex || i > az.endBarIndex + 3) continue;
        if (bar.close > az.highPrice + eps && bar.isBull && bar.deltaRatio >= 0.14 && bar.volume >= az.avgBarVolume * 1.10) {
          az.status = 'broken_up';
          az.breakoutBarIndex = i;
          az.breakoutDirection = 'bull';
          s4aFiredBull = true;
          const inv = Math.max(az.lowPrice, bar.low) - 2 * cfg.tickSize;
          pushSignal(bar, {
            signalType: 'initiative_buying', direction: 'bull', confidence: 'high',
            price: az.highPrice, priceZone: [az.lowPrice, az.highPrice], invalidationPrice: roundN(inv, decimals),
            metrics: { anchor: 'absorption', zoneId: az.id, delta: bar.delta, deltaRatio: bar.deltaRatio, volume: bar.volume },
          });
          addTrigger(i, 'bull', {
            code: 'S4', copyKey: 'S4a_bull', pts: 36, invalidationPrice: inv,
            invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（吸收区突破防守位）则突破逻辑失效`,
            priceZone: [az.lowPrice, az.highPrice],
            detail: `向上放量突破 ${az.barCount} 柱${az.contextLabel}区上沿 ${fmtPrice(az.highPrice, decimals)}，净买占比 +${(bar.deltaRatio * 100).toFixed(1)}%`,
            atKeyLevel: true,
          });
        } else if (bar.close < az.lowPrice - eps && bar.isBear && bar.deltaRatio <= -0.14 && bar.volume >= az.avgBarVolume * 1.10) {
          az.status = 'broken_down';
          az.breakoutBarIndex = i;
          az.breakoutDirection = 'bear';
          s4aFiredBear = true;
          const inv = Math.min(az.highPrice, bar.high) + 2 * cfg.tickSize;
          pushSignal(bar, {
            signalType: 'initiative_selling', direction: 'bear', confidence: 'high',
            price: az.lowPrice, priceZone: [az.lowPrice, az.highPrice], invalidationPrice: roundN(inv, decimals),
            metrics: { anchor: 'absorption', zoneId: az.id, delta: bar.delta, deltaRatio: bar.deltaRatio, volume: bar.volume },
          });
          addTrigger(i, 'bear', {
            code: 'S4', copyKey: 'S4a_bear', pts: 36, invalidationPrice: inv,
            invalidationReason: `收盘有效收复 ${fmtPrice(inv, decimals)}（吸收区上沿外2跳）则破位警示解除`,
            priceZone: [az.lowPrice, az.highPrice],
            detail: `向下放量跌破 ${az.barCount} 柱${az.contextLabel}区下沿 ${fmtPrice(az.lowPrice, decimals)}，净卖占比 ${(bar.deltaRatio * 100).toFixed(1)}%`,
            atKeyLevel: true,
          });
        }
      }

      // 3) S4b：同日 developing Value Area 主动突破（每交易日每方向最多 1 次）
      const devVa = developingVaByBar[i];
      if (bar.barIndexInSession >= 4 && devVa && devVa.vah > devVa.val) {
        const prev = bars[i - 1];
        const volExp = bar.volume >= Math.max(ds.medVol * 1.10, localMed * 1.25);
        if (!s4aFiredBull && !usedS4bDir.has('bull')
          && prev.close <= devVa.vah + eps && bar.close >= devVa.vah + priceStep - eps
          && bar.isBull && closePos >= 0.70 && bar.deltaRatio >= 0.16 && volExp
          && (bar.buyImbalanceCount >= 2 || bar.hasStackedBuy || bullGate.passed)) {
          usedS4bDir.add('bull');
          const inv = Math.max(devVa.vah - 2 * priceStep, bar.low - 2 * cfg.tickSize);
          pushSignal(bar, {
            signalType: 'initiative_buying', direction: 'bull', confidence: 'high',
            price: devVa.vah, priceZone: [devVa.val, devVa.vah], invalidationPrice: roundN(inv, decimals),
            metrics: { anchor: 'value_area', vah: devVa.vah, val: devVa.val, delta: bar.delta, deltaRatio: bar.deltaRatio },
          });
          addTrigger(i, 'bull', {
            code: 'S4', copyKey: 'S4b_bull', pts: 34, invalidationPrice: inv,
            invalidationReason: `收盘回落跌破 ${fmtPrice(inv, decimals)}（原价值上沿下方）则主动突破失效`,
            priceZone: [devVa.val, devVa.vah],
            detail: `放量站稳日内价值上沿 ${fmtPrice(devVa.vah, decimals)}，主动买力 +${(bar.deltaRatio * 100).toFixed(1)}%`,
            atKeyLevel: true,
          });
        }
        if (!s4aFiredBear && !usedS4bDir.has('bear')
          && prev.close >= devVa.val - eps && bar.close <= devVa.val - priceStep + eps
          && bar.isBear && closePos <= 0.30 && bar.deltaRatio <= -0.16 && volExp
          && (bar.sellImbalanceCount >= 2 || bar.hasStackedSell || bearGate.passed)) {
          usedS4bDir.add('bear');
          const inv = Math.min(devVa.val + 2 * priceStep, bar.high + 2 * cfg.tickSize);
          pushSignal(bar, {
            signalType: 'initiative_selling', direction: 'bear', confidence: 'high',
            price: devVa.val, priceZone: [devVa.val, devVa.vah], invalidationPrice: roundN(inv, decimals),
            metrics: { anchor: 'value_area', vah: devVa.vah, val: devVa.val, delta: bar.delta, deltaRatio: bar.deltaRatio },
          });
          addTrigger(i, 'bear', {
            code: 'S4', copyKey: 'S4b_bear', pts: 34, invalidationPrice: inv,
            invalidationReason: `收盘重新站回 ${fmtPrice(inv, decimals)}（原价值下沿上方）则破位警示解除`,
            priceZone: [devVa.val, devVa.vah],
            detail: `放量跌破日内价值下沿 ${fmtPrice(devVa.val, decimals)}，主动卖压 ${(bar.deltaRatio * 100).toFixed(1)}%`,
            atKeyLevel: true,
          });
        }
      }

      // 4) S3：同日大单阻挡 -> 微单衰竭二次测试（P2-2：5m 放宽至 10 柱 + 支持次柱确认变体）
      const s3Lookback = cfg.chartMode === 'time' && cfg.periodMinutes <= 5 ? 10 : 6;
      const checkS3 = (dir) => {
        const isBull = dir === 'bull';
        const directOk = isBull
          ? (bar.bottomRatioFlag === 'small_print' && bullStructureOk && bar.isBull && bar.deltaRatio >= 0.05)
          : (bar.topRatioFlag === 'small_print' && bearStructureOk && bar.isBear && bar.deltaRatio <= -0.05);
        const prevBar = bars[i - 1];
        const nextBarConfirmOk = !directOk && prevBar && prevBar.sessionIndex === sIdx && (isBull
          ? (prevBar.bottomRatioFlag === 'small_print' && prevBar.deltaRatio >= -0.05 && bar.isBull && bar.deltaRatio >= 0.08 && bar.close >= (prevBar.high + prevBar.low) / 2 && bullStructureOk)
          : (prevBar.topRatioFlag === 'small_print' && prevBar.deltaRatio <= 0.05 && bar.isBear && bar.deltaRatio <= -0.08 && bar.close <= (prevBar.high + prevBar.low) / 2 && bearStructureOk));
        if (!directOk && !nextBarConfirmOk) return;

        const testBar = directOk ? bar : prevBar;
        const searchEnd = testBar.index;
        const searchStart = Math.max(sb.startBarIndex, searchEnd - s3Lookback);
        for (let prevIdx = searchStart; prevIdx < searchEnd; prevIdx += 1) {
          const pBar = bars[prevIdx];
          if (isBull) {
            if (pBar.bottomRatioFlag === 'large_print' && testBar.low >= pBar.low - 2 * priceStep - eps && testBar.low <= pBar.low + 4 * priceStep + eps) {
              const extLow = Math.min(testBar.low, pBar.low);
              const inv = extLow - 2 * cfg.tickSize;
              addTrigger(i, 'bull', {
                code: 'S3', copyKey: 'S3_bull', pts: 36, invalidationPrice: inv,
                invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（双测低点外2跳）则承接结构失效`,
                priceZone: [extLow, bar.close],
                detail: `前柱底部大单(${pBar.bottomRatio})承接，二次回踩不破现底微单(${testBar.bottomRatio})并收阳确认`,
                atKeyLevel: nearSup,
              });
              break;
            }
          } else if (pBar.topRatioFlag === 'large_print' && testBar.high <= pBar.high + 2 * priceStep + eps && testBar.high >= pBar.high - 4 * priceStep - eps) {
            const extHigh = Math.max(testBar.high, pBar.high);
            const inv = extHigh + 2 * cfg.tickSize;
            addTrigger(i, 'bear', {
              code: 'S3', copyKey: 'S3_bear', pts: 36, invalidationPrice: inv,
              invalidationReason: `收盘有效突破 ${fmtPrice(inv, decimals)}（双测高点外2跳）则压制警示解除`,
              priceZone: [bar.close, extHigh],
              detail: `前柱顶部大单(${pBar.topRatio})阻挡，二次上攻现顶微单(${testBar.topRatio})并收阴确认`,
              atKeyLevel: nearRes,
            });
            break;
          }
        }
      };
      checkS3('bull');
      checkS3('bear');

      // 5) S2：受困交易者反转（P0-4：m>=3 + 反向通道增设实质反击量下限与 deltaRatio >= -0.35 / <= 0.35）
      if (m >= 3 && bar.volume >= Math.min(ds.medVol * 0.85, localMed * 0.85)) {
        const spikeGate = Math.max(ds.p75Side * 1.15, barMedSide * 1.90, ds.minImbVol);
        const botPeakBid = Math.max(botLv.bidVol, botNextLv.bidVol);
        let aboveBotAskVol = 0;
        for (let k = 2; k < m; k += 1) aboveBotAskVol += lvs[k].askVol;
        const bullDeltaOk = bar.delta >= 0 || (
          bar.pocZone === 'bottom' && closePos >= 0.68 && bar.deltaRatio >= -0.35
          && aboveBotAskVol >= Math.max(ds.minImbVol * 0.6, bar.volume * 0.15)
        );
        if (bullStructureOk && !botLv.isLimitLocked && botPeakBid >= spikeGate && bar.isBull && closePos >= 0.58 && bullDeltaOk) {
          const inv = bar.low - 2 * cfg.tickSize;
          pushSignal(bar, {
            signalType: 'trapped_sellers', direction: 'bull',
            confidence: (bar.bottomRatioFlag === 'small_print' || bar.hasStackedBuy || bar.pocZone === 'bottom') ? 'high' : 'medium',
            price: botLv.bidVol >= botNextLv.bidVol ? botLv.price : botNextLv.price,
            priceZone: [botLv.price, botNextLv.price], invalidationPrice: roundN(inv, decimals),
            metrics: { botPeakBid, botBid: botLv.bidVol, botNextBid: botNextLv.bidVol, bottomRatio: bar.bottomRatio, hasSmallPrintCombo: bar.bottomRatioFlag === 'small_print', pocZone: bar.pocZone },
          });
          addTrigger(i, 'bull', {
            code: 'S2', copyKey: 'S2_bull', pts: 30, invalidationPrice: inv,
            invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（受困空头底端外2跳）则反转结构失效`,
            priceZone: [botLv.price, botNextLv.price],
            detail: `低位单档出现 ${botPeakBid} 手集中抛压后获实质买盘反杀收阳（收盘位 ${(closePos * 100).toFixed(0)}%）`,
            atKeyLevel: nearSup,
          });
        }

        const topPeakAsk = Math.max(topLv.askVol, topPrevLv.askVol);
        let belowTopBidVol = 0;
        for (let k = 0; k <= m - 3; k += 1) belowTopBidVol += lvs[k].bidVol;
        const bearDeltaOk = bar.delta <= 0 || (
          bar.pocZone === 'top' && closePos <= 0.32 && bar.deltaRatio <= 0.35
          && belowTopBidVol >= Math.max(ds.minImbVol * 0.6, bar.volume * 0.15)
        );
        if (bearStructureOk && !topLv.isLimitLocked && topPeakAsk >= spikeGate && bar.isBear && closePos <= 0.42 && bearDeltaOk) {
          const inv = bar.high + 2 * cfg.tickSize;
          pushSignal(bar, {
            signalType: 'trapped_buyers', direction: 'bear',
            confidence: (bar.topRatioFlag === 'small_print' || bar.hasStackedSell || bar.pocZone === 'top') ? 'high' : 'medium',
            price: topLv.askVol >= topPrevLv.askVol ? topLv.price : topPrevLv.price,
            priceZone: [topPrevLv.price, topLv.price], invalidationPrice: roundN(inv, decimals),
            metrics: { topPeakAsk, topAsk: topLv.askVol, topPrevAsk: topPrevLv.askVol, topRatio: bar.topRatio, hasSmallPrintCombo: bar.topRatioFlag === 'small_print', pocZone: bar.pocZone },
          });
          addTrigger(i, 'bear', {
            code: 'S2', copyKey: 'S2_bear', pts: 30, invalidationPrice: inv,
            invalidationReason: `收盘有效突破 ${fmtPrice(inv, decimals)}（受困多头顶端外2跳）则上方压力解除`,
            priceZone: [topPrevLv.price, topLv.price],
            detail: `高位单档出现 ${topPeakAsk} 手追涨买盘后遭实质卖盘打压收阴（收盘位 ${(closePos * 100).toFixed(0)}%）`,
            atKeyLevel: nearRes,
          });
        }
      }

      // 6) S6：同日摆动极值确认型订单流背离（Valtos 阴阳线强制过滤）
      if (bar.barIndexInSession >= 2) {
        const prev4 = bars.slice(Math.max(sb.startBarIndex, i - 4), i);
        const hadDownLeg = prev4.some(b => b.isBear || b.delta < 0);
        const hadUpLeg = prev4.some(b => b.isBull || b.delta > 0);
        if (bar.isLocalSwingLow && hadDownLeg && bar.isBull && bar.deltaRatio >= 0.08 && !botLv?.isLimitLocked) {
          const inv = bar.low - 2 * cfg.tickSize;
          pushSignal(bar, {
            signalType: 'bull_divergence', direction: 'bull', confidence: bar.deltaRatio >= 0.14 ? 'high' : 'medium',
            price: bar.low, priceZone: [bar.low, bar.close], invalidationPrice: roundN(inv, decimals),
            metrics: { low: bar.low, delta: bar.delta, deltaRatio: bar.deltaRatio, candle: 'bull' },
          });
          addTrigger(i, 'bull', {
            code: 'S6', copyKey: 'S6_bull', pts: 30, invalidationPrice: inv,
            invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（背离柱低点外2跳）则底背离失效`,
            priceZone: [bar.low, bar.close],
            detail: `摆动低点 ${fmtPrice(bar.low, decimals)} 录得正 Delta (+${bar.delta}手 / +${(bar.deltaRatio * 100).toFixed(1)}%) 且收阳确认`,
            atKeyLevel: nearSup,
          });
        }
        if (bar.isLocalSwingHigh && hadUpLeg && bar.isBear && bar.deltaRatio <= -0.08 && !topLv?.isLimitLocked) {
          const inv = bar.high + 2 * cfg.tickSize;
          pushSignal(bar, {
            signalType: 'bear_divergence', direction: 'bear', confidence: Math.abs(bar.deltaRatio) >= 0.14 ? 'high' : 'medium',
            price: bar.high, priceZone: [bar.close, bar.high], invalidationPrice: roundN(inv, decimals),
            metrics: { high: bar.high, delta: bar.delta, deltaRatio: bar.deltaRatio, candle: 'bear' },
          });
          addTrigger(i, 'bear', {
            code: 'S6', copyKey: 'S6_bear', pts: 30, invalidationPrice: inv,
            invalidationReason: `收盘有效突破 ${fmtPrice(inv, decimals)}（背离柱高点外2跳）则顶背离警示解除`,
            priceZone: [bar.close, bar.high],
            detail: `摆动高点 ${fmtPrice(bar.high, decimals)} 录得负 Delta (${bar.delta}手 / ${(bar.deltaRatio * 100).toFixed(1)}%) 且收阴确认`,
            atKeyLevel: nearRes,
          });
        }
      }

      // 7) S5：关键位扫损反转（P0-3：强制前置来向 + 实质拒绝影线 >= max(step, 0.28*range) + 仅真实关键位）
      const prevBarSameDay = bars[i - 1];
      const lowerWick = Math.min(bar.open, bar.close) - bar.low;
      const upperWick = bar.high - Math.max(bar.open, bar.close);
      const minRejectionWick = Math.max(priceStep, bar.range * 0.28);
      const minReclaim = Math.max(cfg.tickSize, bar.range * 0.20);

      if (bar.isBull && bar.deltaRatio >= 0.08 && lowerWick >= minRejectionWick - eps) {
        for (const ref of majorSupportRefs) {
          if (ref.key === 'prevClose' || ref.isRealProfile === false) continue;
          if (ref.key === 'openingRangeLow' && bar.barIndexInSession < 2) continue;
          const dedupKey = `${ref.key}:bull`;
          if (usedS5LevelDir.has(dedupKey)) continue;
          const cameFromAbove = bar.open >= ref.price - eps || (prevBarSameDay && prevBarSameDay.close >= ref.price - eps);
          if (cameFromAbove && bar.low <= ref.price - cfg.tickSize + eps && bar.close >= ref.price + minReclaim - eps) {
            usedS5LevelDir.add(dedupKey);
            const inv = bar.low - 2 * cfg.tickSize;
            pushSignal(bar, {
              signalType: 'stop_run_bull', direction: 'bull', confidence: 'high',
              price: ref.price, priceZone: [bar.low, ref.price], invalidationPrice: roundN(inv, decimals),
              metrics: { levelKey: ref.key, levelLabel: ref.label, levelPrice: ref.price, sweepLow: bar.low, lowerWick: roundN(lowerWick, decimals), delta: bar.delta, deltaRatio: bar.deltaRatio },
            });
            addTrigger(i, 'bull', {
              code: 'S5', copyKey: 'S5_bull', pts: 30, invalidationPrice: inv,
              invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（假跌破下影低点外2跳）则扫损承接失效`,
              priceZone: [bar.low, ref.price],
              detail: `下影刺穿${ref.label} ${fmtPrice(ref.price, decimals)} 至 ${fmtPrice(bar.low, decimals)} 后收阳收回，净买 +${(bar.deltaRatio * 100).toFixed(1)}%`,
              atKeyLevel: true,
            });
            break;
          }
        }
      }
      if (bar.isBear && bar.deltaRatio <= -0.08 && upperWick >= minRejectionWick - eps) {
        for (const ref of majorResistanceRefs) {
          if (ref.key === 'prevClose' || ref.isRealProfile === false) continue;
          if (ref.key === 'openingRangeHigh' && bar.barIndexInSession < 2) continue;
          const dedupKey = `${ref.key}:bear`;
          if (usedS5LevelDir.has(dedupKey)) continue;
          const cameFromBelow = bar.open <= ref.price + eps || (prevBarSameDay && prevBarSameDay.close <= ref.price + eps);
          if (cameFromBelow && bar.high >= ref.price + cfg.tickSize - eps && bar.close <= ref.price - minReclaim + eps) {
            usedS5LevelDir.add(dedupKey);
            const inv = bar.high + 2 * cfg.tickSize;
            pushSignal(bar, {
              signalType: 'stop_run_bear', direction: 'bear', confidence: 'high',
              price: ref.price, priceZone: [ref.price, bar.high], invalidationPrice: roundN(inv, decimals),
              metrics: { levelKey: ref.key, levelLabel: ref.label, levelPrice: ref.price, sweepHigh: bar.high, upperWick: roundN(upperWick, decimals), delta: bar.delta, deltaRatio: bar.deltaRatio },
            });
            addTrigger(i, 'bear', {
              code: 'S5', copyKey: 'S5_bear', pts: 30, invalidationPrice: inv,
              invalidationReason: `收盘有效突破 ${fmtPrice(inv, decimals)}（假突破上影高点外2跳）则压制警示解除`,
              priceZone: [ref.price, bar.high],
              detail: `上影刺穿${ref.label} ${fmtPrice(ref.price, decimals)} 至 ${fmtPrice(bar.high, decimals)} 后收阴回落，净卖 ${(bar.deltaRatio * 100).toFixed(1)}%`,
              atKeyLevel: true,
            });
            break;
          }
        }
      }

      // 8) S7：放量突破重大阻力后缩量回踩（P1-4：改为 volContracted && botSellContracted）
      if (bar.barIndexInSession >= 2 && bar.isBull && bar.deltaRatio >= 0.06) {
        for (const ref of s7ResistanceRefs) {
          if (ref.isRealProfile === false) continue;
          let breakoutIdx = -1;
          for (let k = Math.max(sb.startBarIndex + 1, i - 4); k < i; k += 1) {
            if (bars[k - 1].close <= ref.price + eps && bars[k].close >= ref.price + priceStep - eps
              && bars[k].isBull && bars[k].volume >= ds.medVol * 1.15 && bars[k].deltaRatio >= 0.12) {
              breakoutIdx = k;
              break;
            }
          }
          if (breakoutIdx < 0) continue;
          const touchedLevel = bar.open >= ref.price - eps && bar.low <= ref.price + 2 * priceStep + eps && bar.close > ref.price + eps;
          const botSellContracted = botLv ? botLv.bidVol <= Math.max(ds.minImbVol, ds.p50Side * 0.8) : true;
          const volContracted = bar.volume <= bars[breakoutIdx].volume * 0.85;
          if (touchedLevel && volContracted && botSellContracted) {
            const inv = Math.min(bar.low, ref.price) - 2 * cfg.tickSize;
            addTrigger(i, 'bull', {
              code: 'S7', copyKey: 'S7_bull', pts: 30, invalidationPrice: inv,
              invalidationReason: `收盘有效跌破 ${fmtPrice(inv, decimals)}（原阻力转支撑位外2跳）则阻支互换失效`,
              priceZone: [Math.min(bar.low, ref.price), bar.close],
              detail: `突破${ref.label} ${fmtPrice(ref.price, decimals)} 后缩量回踩未破，底部抛压枯竭并收阳确认`,
              atKeyLevel: true,
            });
            break;
          }
        }
      }
    }
  }

  // ==================== 单柱共振合并、递减评分、同柱冲突双杀、按日冷却与保真度降权 ====================
  const scoreSide = (bar, dir, triggers) => {
    if (!triggers.length) return null;
    const ds = dayStatsList[bar.sessionIndex];
    triggers.sort((a, b) => b.pts - a.pts);
    const primary = triggers[0];
    const primaryCopy = PRIMARY_TRIGGER_COPY[primary.copyKey] || { title: '盘口结构共振', shortTag: dir === 'bull' ? '低吸共振' : '承压警示', evidence: primary.detail };

    const confirmItems = [];
    const evidenceLabels = [primaryCopy.title];
    const evidenceDetails = [{ label: primaryCopy.title, detail: primary.detail }];

    for (let k = 1; k < triggers.length; k += 1) {
      const extra = triggers[k];
      const extraCopy = PRIMARY_TRIGGER_COPY[extra.copyKey];
      confirmItems.push(Math.round(extra.pts * 0.65));
      if (extraCopy) {
        evidenceLabels.push(extraCopy.title);
        evidenceDetails.push({ label: extraCopy.title, detail: extra.detail });
      }
    }

    const bSigs = signalsByBar.get(bar.index) || [];
    if (dir === 'bull') {
      if (bar.hasStackedBuy) {
        confirmItems.push(18);
        evidenceLabels.push('买方失衡堆积');
        evidenceDetails.push({ label: '买方失衡堆积', detail: `本柱形成连续 ${cfg.stackCount}+ 档买方失衡支撑带` });
      }
      if (bSigs.some(s => s.signalType === 'wick_imbalance_bull')) {
        confirmItems.push(16);
        evidenceLabels.push('下影供应被吸收');
        evidenceDetails.push({ label: '下影供应被吸收', detail: '下影线主动抛压被迅速消化并收阳' });
      }
      if (bSigs.some(s => s.signalType === 'bottom_poc_support')) {
        confirmItems.push(14);
        evidenceLabels.push('底POC重心托底');
        evidenceDetails.push({ label: '底POC重心托底', detail: `单柱最大成交密集区落在底部 ${fmtPrice(bar.pocPrice, decimals)}` });
      }
      if (bar.bottomRatioFlag === 'small_print' || bar.bottomRatioFlag === 'large_print') {
        confirmItems.push(14);
        const rLabel = bar.bottomRatioFlag === 'small_print' ? `底微单衰竭(${bar.bottomRatio})` : `底大单托底(${bar.bottomRatio})`;
        evidenceLabels.push(rLabel);
        evidenceDetails.push({ label: rLabel, detail: '底端相邻档位成交比值触发极端信号' });
      }
      if (bar.masterGate?.bull?.passed) {
        confirmItems.push(14);
        evidenceLabels.push('四条件总门槛全过');
        evidenceDetails.push({ label: '四条件总门槛全过', detail: '满足正Delta、阳线实体、主动推力与买盘失衡四条件' });
      }
    } else {
      if (bar.hasStackedSell) {
        confirmItems.push(18);
        evidenceLabels.push('卖方失衡堆积');
        evidenceDetails.push({ label: '卖方失衡堆积', detail: `本柱形成连续 ${cfg.stackCount}+ 档卖方失衡阻力带` });
      }
      if (bSigs.some(s => s.signalType === 'wick_imbalance_bear')) {
        confirmItems.push(16);
        evidenceLabels.push('上影买盘遇阻');
        evidenceDetails.push({ label: '上影买盘遇阻', detail: '上影线追涨买盘遭上方压制并收阴' });
      }
      if (bSigs.some(s => s.signalType === 'top_poc_rejection')) {
        confirmItems.push(14);
        evidenceLabels.push('顶POC重心压制');
        evidenceDetails.push({ label: '顶POC重心压制', detail: `单柱最大成交密集区落在顶部 ${fmtPrice(bar.pocPrice, decimals)}` });
      }
      if (bar.topRatioFlag === 'small_print' || bar.topRatioFlag === 'large_print') {
        confirmItems.push(14);
        const rLabel = bar.topRatioFlag === 'small_print' ? `顶微单衰竭(${bar.topRatio})` : `顶大单阻挡(${bar.topRatio})`;
        evidenceLabels.push(rLabel);
        evidenceDetails.push({ label: rLabel, detail: '顶端相邻档位成交比值触发极端信号' });
      }
      if (bar.masterGate?.bear?.passed) {
        confirmItems.push(14);
        evidenceLabels.push('空头四条件共振');
        evidenceDetails.push({ label: '空头四条件共振', detail: '满足负Delta、阴线实体、主动抛压与卖盘失衡四条件' });
      }
    }

    confirmItems.sort((a, b) => b - a);
    let confPts = 0;
    for (let k = 0; k < confirmItems.length; k += 1) {
      const w = k < DIMINISHING_WEIGHTS.length ? DIMINISHING_WEIGHTS[k] : 0.12;
      confPts += confirmItems[k] * w;
    }

    let contextBonus = 0;
    if (triggers.some(t => t.atKeyLevel)) contextBonus += 8;
    const vwapAdvantage = dir === 'bull'
      ? bar.close <= bar.vwap + 0.5 * (bar.vwapStd || 0) + eps
      : bar.close >= bar.vwap - 0.5 * (bar.vwapStd || 0) - eps;
    if (vwapAdvantage) contextBonus += 6;
    if (bar.volume >= ds.medVol * 1.20) contextBonus += 6;
    if (Math.abs(bar.deltaRatio) >= 0.20) contextBonus += 6;

    // 推算方向历史日诚实降权 -10 分
    const isInferredBar = bar.inferredVolRatio >= 0.5;
    const rawScore = Math.round(primary.pts + confPts + Math.min(20, contextBonus)) - (isInferredBar ? 10 : 0);
    const convictionScore = clamp(rawScore, 0, isInferredBar ? 74 : 96);
    const resonanceCount = evidenceLabels.length;

    let title = primaryCopy.title;
    let shortTag = primaryCopy.shortTag;
    if (resonanceCount >= 3) {
      const top3 = evidenceLabels.slice(0, 3).join(' + ');
      title = dir === 'bull' ? `底部承接共振：${top3}` : `顶部派发共振：${top3}`;
      if (primary.code !== 'S4' && primary.code !== 'S1') shortTag = dir === 'bull' ? '底共振' : '顶共振';
    }

    return {
      primary,
      dir,
      title,
      shortTag,
      convictionScore,
      resonanceCount,
      evidenceLabels,
      evidenceDetails,
      vwapAdvantage,
      isInferredBar,
      masterGateScore: dir === 'bull' ? bar.masterGate.bull.passedCount : bar.masterGate.bear.passedCount,
    };
  };

  const finalKeptAllDays = [];
  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    const dayResolved = [];
    for (let i = sb.startBarIndex; i <= sb.endBarIndex; i += 1) {
      const rec = perBarCandidates.get(i);
      if (!rec) continue;
      const bar = bars[i];
      const bullScored = scoreSide(bar, 'bull', rec.bull);
      const bearScored = scoreSide(bar, 'bear', rec.bear);

      let winner = null;
      if (bullScored && bearScored) {
        if (Math.abs(bullScored.convictionScore - bearScored.convictionScore) < 20) {
          bar.contested = true;
          continue;
        }
        const best = bullScored.convictionScore > bearScored.convictionScore ? bullScored : bearScored;
        if (best.convictionScore >= 64) winner = best;
        else {
          bar.contested = true;
          continue;
        }
      } else {
        winner = bullScored || bearScored;
      }

      if (!winner || winner.convictionScore < cfg.minOpportunityScore) continue;
      dayResolved.push({ bar, winner });
    }

    // 同日内冷却 + 按日独立配额
    const dayKept = [];
    for (const cand of dayResolved) {
      const { bar, winner } = cand;
      const prev = dayKept.length ? dayKept[dayKept.length - 1] : null;
      if (prev && bar.index - prev.bar.index <= 2) {
        if (winner.dir === prev.winner.dir) {
          const isRevToBreak = ['S2', 'S3', 'S5', 'S6'].includes(prev.winner.primary.code) && winner.primary.code === 'S4';
          const isBreakToPullback = prev.winner.primary.code === 'S4' && winner.primary.code === 'S1' && winner.convictionScore >= 64;
          const isStrongUpgrade = winner.convictionScore >= prev.winner.convictionScore + 15;
          if (!isRevToBreak && !isBreakToPullback && !isStrongUpgrade) continue;
        } else if (winner.convictionScore < 72) {
          continue;
        }
      }
      dayKept.push(cand);
    }

    let cappedDay = dayKept;
    if (cappedDay.length > cfg.maxDailyOpportunities) {
      cappedDay = cappedDay
        .slice()
        .sort((a, b) => b.winner.convictionScore - a.winner.convictionScore)
        .slice(0, cfg.maxDailyOpportunities)
        .sort((a, b) => a.bar.index - b.bar.index);
    }
    for (const item of cappedDay) finalKeptAllDays.push(item);
  }

  // ==================== Web Base Rule E 多头位置质量分级准备（严格因果：仅使用 sIdx 之前已完成交易日） ====================
  const causalPriorVpBySession = new Array(sessionBreaks.length).fill(null);
  const causalRet5dBySession = new Array(sessionBreaks.length).fill(null);
  {
    const rollingPriorMap = new Map();
    for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
      if (sIdx > 0) {
        const priorVp = computeVolumeProfile(rollingPriorMap, priceStep, decimals, cfg.valueAreaPct);
        if (priorVp && priorVp.totalVolume > 0) {
          let pv = 0;
          for (const bk of priorVp.buckets) pv += bk.price * bk.totalVol;
          causalPriorVpBySession[sIdx] = {
            poc: priorVp.pocPrice,
            vah: priorVp.vah,
            val: priorVp.val,
            weightedCost: roundN(pv / priorVp.totalVolume, decimals),
          };
        }
        const baseIdx = Math.max(0, sIdx - 5);
        const basePrice = sessionBreaks[baseIdx].preClose ?? sessionBreaks[baseIdx].open;
        const prevClose = sessionBreaks[sIdx - 1].close;
        if (Number.isFinite(basePrice) && basePrice > 0 && Number.isFinite(prevClose) && prevClose > 0) {
          causalRet5dBySession[sIdx] = round2(((prevClose - basePrice) / basePrice) * 100);
        }
      }
      // 仅在 sIdx 结束后并入，供 sIdx + 1 及之后使用（零未来函数）
      const prof = dailyProfiles[sIdx];
      if (prof && Array.isArray(prof.buckets)) {
        for (const bk of prof.buckets) {
          let rec = rollingPriorMap.get(bk.bucketIdx);
          if (!rec) {
            rec = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 };
            rollingPriorMap.set(bk.bucketIdx, rec);
          }
          rec.bidVol += bk.bidVol;
          rec.askVol += bk.askVol;
          rec.neutralVol += bk.neutralVol || 0;
          rec.totalVol += bk.totalVol;
        }
      }
    }
  }

  // 严格因果预计算每根柱所在交易日截至该柱的运行高低（供 P0-5 追高/底部微签静音）
  const runDayPosByBar = new Float64Array(bars.length);
  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    let rHi = -Infinity;
    let rLo = Infinity;
    for (let bi = sb.startBarIndex; bi <= sb.endBarIndex; bi += 1) {
      if (bars[bi].high > rHi) rHi = bars[bi].high;
      if (bars[bi].low < rLo) rLo = bars[bi].low;
      const rSpan = rHi - rLo;
      runDayPosByBar[bi] = rSpan > eps ? clamp((bars[bi].close - rLo) / rSpan, 0, 1) : 0.5;
    }
  }

  const latestBreak = sessionBreaks[latestSessIdx];
  const latestDayBars = bars.slice(latestBreak.startBarIndex, latestBreak.endBarIndex + 1);
  const latestBarRef = latestDayBars[latestDayBars.length - 1];
  let latestDayHi = -Infinity;
  let latestDayLo = Infinity;
  for (const b of latestDayBars) {
    if (b.high > latestDayHi) latestDayHi = b.high;
    if (b.low < latestDayLo) latestDayLo = b.low;
  }
  const latestDayPos = (latestDayHi - latestDayLo) > eps
    ? roundN(clamp((latestBarRef.close - latestDayLo) / (latestDayHi - latestDayLo), 0, 1), 3)
    : 0.5;
  const latestVwapZForExp = (Number.isFinite(latestBarRef.vwap) && latestBarRef.vwapStd > 1e-6)
    ? (latestBarRef.close - latestBarRef.vwap) / latestBarRef.vwapStd
    : 0;

  const opportunities = finalKeptAllDays.map(({ bar, winner }, idx) => {
    const sem = buildAShareSemantics(winner.dir);
    const confirmed = Boolean(bar.isFinal);
    const ds = dayStatsList[bar.sessionIndex];
    const effVwapStd = bar.vwapStd > Math.max(priceStep * 0.5, bar.close * 0.001)
      ? bar.vwapStd
      : Math.max(bar.vwapStd || 0, ds.medRange * 0.5, bar.close * 0.003, priceStep * 2);
    const vwapZ = Number.isFinite(bar.vwap) && effVwapStd > 1e-6
      ? roundN((bar.close - bar.vwap) / effVwapStd, 2)
      : 0;

    // 严格因果先验 5 日涨跌幅与 20d/窗口价值区（支持显式 priorContext / keyLevels / quote 注入）
    const priorCtx = cfg.priorContext && typeof cfg.priorContext === 'object' ? cfg.priorContext : null;
    const explicitRet5d = priorCtx?.ret5dPct ?? keyLevels?.ret5dPct ?? quote?.ret5dPct ?? null;
    const ret5dPct = causalRet5dBySession[bar.sessionIndex] != null
      ? causalRet5dBySession[bar.sessionIndex]
      : (bar.sessionIndex === latestSessIdx && Number.isFinite(Number(explicitRet5d)) ? round2(Number(explicitRet5d)) : null);

    let vpRef = (bar.sessionIndex === latestSessIdx && priorCtx?.vp20) ? priorCtx.vp20 : (keyLevels?.vp20 || causalPriorVpBySession[bar.sessionIndex]);
    if (!vpRef && developingVaByBar[bar.index]) {
      const dva = developingVaByBar[bar.index];
      vpRef = { poc: dva.pocPrice, vah: dva.vah, val: dva.val, weightedCost: bar.vwap };
    }

    const rawConvictionScore = winner.convictionScore;
    let finalScore = rawConvictionScore;
    let qualityGrade = null;
    let qualityLabel = '';
    let cautionReasons = [];

    const barsAgo = Math.max(0, latestBarRef.index - bar.index);
    const hidden = false;
    const isCautionExpired = false;

    const rawConf = finalScore >= 82 ? 'very_high' : finalScore >= 70 ? 'high' : 'medium';
    const forbidStrong = false;
    const confidence = winner.isInferredBar
      ? 'medium'
      : (forbidStrong && rawConf === 'very_high' ? 'medium' : rawConf);
    const confidenceLabel = confidence === 'very_high' ? '强共振' : confidence === 'high' ? '高置信' : '中等关注';
    const id = `opp-${bar.index}-${idx + 1}`;
    bar.opportunityId = id;
    return {
      id,
      primaryCode: winner.primary.code,
      setupCode: winner.primary.code,
      direction: winner.dir,
      tone: winner.dir,
      title: winner.title,
      shortTag: winner.shortTag,
      sessionIndex: bar.sessionIndex,
      tradeDate: bar.tradeDate,
      shortDate: bar.shortDate,
      barIndex: bar.index,
      barLabel: bar.label,
      barTime: bar.endTime || bar.startTime,
      barsAgo,
      convictionScore: finalScore,
      rawConvictionScore,
      score: finalScore,
      confidence,
      confidenceLabel,
      qualityGrade,
      qualityLabel,
      cautionReasons,
      hidden,
      isCautionExpired,
      isActiveCaution: false,
      vwapZ,
      ret5dPct,
      directionFidelity: winner.isInferredBar ? 'inferred' : 'exchange-side',
      resonanceCount: winner.resonanceCount,
      evidenceLabels: winner.evidenceLabels,
      evidenceDetails: winner.evidenceDetails,
      confirmed,
      status: confirmed ? 'confirmed' : 'forming',
      statusLabel: confirmed ? '收盘已确认' : '盘中形成中·待收盘确认',
      entryRefPrice: bar.close,
      invalidationPrice: roundN(winner.primary.invalidationPrice, decimals),
      invalidationReason: winner.primary.invalidationReason,
      priceZone: winner.primary.priceZone,
      vwapAdvantage: winner.vwapAdvantage,
      masterGateScore: winner.masterGateScore,
      ...sem,
    };
  });

  // ==================== DECISION LAYER（锚定最新交易日 + 多日结构融合） ====================
  const latestProfile = dailyProfiles[latestSessIdx];
  const anyLimitUpBreak = latestDayBars.some(b => b.isLimitUpBreak);
  const limitBoard = {
    limitUp: latestBreak.limitUp,
    limitDown: latestBreak.limitDown,
    hasLimitUpTouch: anyLimitUpTouch,
    hasLimitDownTouch: anyLimitDownTouch,
    hasLimitUpBreak: anyLimitUpBreak,
    limitUpBreakSellVol: allLimitUpBreakSellVol,
    limitDownLiftBuyVol: allLimitDownLiftBuyVol,
    lockedBarIndices,
  };

  const costStructure = computeWindowCostStructure(bars, 0, bars.length - 1, latestBarRef.close, priceStep, decimals, cfg.valueAreaPct, lotSize);

  const decision = buildDecisionLayer({
    allBars: bars,
    latestDayBars,
    stackedZones,
    absorptionZones,
    sessionProfile: latestProfile,
    dailyProfiles,
    sessionBreaks,
    referenceLevels,
    opportunities,
    limitBoard,
    medianBarRange: latestDayStats.medRange,
    priceStep,
    tickSize: cfg.tickSize,
    decimals,
    eps,
    decisionWeights: resolveDecisionWeights(cfg),
    hasImbalanceData: true,
    profitRatio: costStructure?.profitRatioPct ?? null,
  });

  // ==================== V3+ / V4 增强：大单共振气泡 + 趋势段变色 + 连续扫单 SWEEPS + 大单流水 + 信号汇总 ====================
  const {
    bubbles: bigOrderBubbles,
    effectiveThresholdCny: effectiveBigOrderThresholdCny,
  } = extractBigOrderBubbles(bars, barTickGroups, cfg, signalsByBar, lotSize, priceStep, decimals);

  // V4 算法 #1：严格因果订单流趋势段变色（不硬拦截逆势 S2/S5/S6 机会）
  const resolvedTrendCfg = resolveTrendConfig(cfg, config);
  const {
    barStates: trendBarStates,
    trendSegments,
    trendSummary,
  } = computeOrderFlowTrendRegimes(bars, {
    priceStep,
    tickSize: cfg.tickSize,
    sessionCount: sessionBreaks.length,
    config: resolvedTrendCfg,
  });
  for (let i = 0; i < bars.length; i += 1) {
    const st = trendBarStates[i];
    if (st) {
      bars[i].trendRegime = st.trendRegime;
      bars[i].trendScore = st.trendScore;
      bars[i].trendFlip = st.trendFlip;
      bars[i].rawTrendFlip = st.rawTrendFlip;
      bars[i].suppressFlipPill = Boolean(st.suppressFlipPill);
      bars[i].trendRunBars = st.trendRunBars;
    } else {
      bars[i].trendRegime = 'neutral';
      bars[i].trendScore = 0;
      bars[i].trendFlip = null;
      bars[i].rawTrendFlip = null;
      bars[i].suppressFlipPill = false;
      bars[i].trendRunBars = 1;
    }
  }

  // V4 算法 #2：严格因果波动率+流动性自适应连续扫单（逐日滚动先验基线，零未来函数）
  const resolvedSweepCfg = resolveSweepConfig(cfg, config);
  const allSweeps = [];
  let rollingSweepBase = null;
  let latestEffectiveSweepFloorCny = resolvedSweepCfg.minAbsAmountCny;
  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    const sb = sessionBreaks[sIdx];
    const sessTicksWithBar = [];
    const sessFlatTicks = [];
    for (let bi = sb.startBarIndex; bi <= sb.endBarIndex; bi += 1) {
      const grpTicks = barTickGroups[bi] || [];
      for (let ti = 0; ti < grpTicks.length; ti += 1) {
        sessTicksWithBar.push({ tick: grpTicks[ti], barIndex: bi });
        sessFlatTicks.push(grpTicks[ti]);
      }
    }

    const priorLevels = sIdx > 0
      ? {
          prevHigh: sessionBreaks[sIdx - 1].high,
          prevLow: sessionBreaks[sIdx - 1].low,
          priorVah: dailyProfiles[sIdx - 1]?.vah ?? null,
          priorVal: dailyProfiles[sIdx - 1]?.val ?? null,
        }
      : {
          prevHigh: keyLevels?.prevHigh ?? null,
          prevLow: keyLevels?.prevLow ?? null,
          priorVah: keyLevels?.priorVaEstimated ? null : (keyLevels?.priorVah ?? null),
          priorVal: keyLevels?.priorVaEstimated ? null : (keyLevels?.priorVal ?? null),
        };

    let coldStartRangePct = 0.025;
    if (!rollingSweepBase) {
      if (keyLevels?.prevHigh > 0 && keyLevels?.prevLow > 0 && keyLevels.prevHigh > keyLevels.prevLow) {
        const denom = sb.preClose || keyLevels.prevClose || keyLevels.prevLow;
        if (denom > 0) coldStartRangePct = (keyLevels.prevHigh - keyLevels.prevLow) / denom;
      } else if (quote?.high > quote?.low && quote?.preClose > 0) {
        coldStartRangePct = (quote.high - quote.low) / quote.preClose;
      }
    }

    const { sweeps: daySweeps, effectiveFloorCny } = detectContinuousSweeps({
      sessionTicksWithBar: sessTicksWithBar,
      sessionIndex: sIdx,
      tradeDate: sb.tradeDate,
      shortDate: sb.shortDate,
      tickSize: cfg.tickSize,
      lotSize,
      limitUp: sb.limitUp,
      limitDown: sb.limitDown,
      priorBaseline: rollingSweepBase,
      coldStartFloorCny: effectiveBigOrderThresholdCny,
      coldStartRangePct,
      priorLevels,
      config: resolvedSweepCfg,
    });
    latestEffectiveSweepFloorCny = effectiveFloorCny;
    sb.sweepCount = daySweeps.length;
    for (let k = 0; k < daySweeps.length; k += 1) allSweeps.push(daySweeps[k]);

    // 严格在交易日 sIdx 结束后更新基线，仅供 sIdx + 1 及之后使用
    const curBase = computeDayTickLiquidityBaseline(sessFlatTicks, lotSize);
    if (!rollingSweepBase) {
      rollingSweepBase = curBase;
    } else {
      rollingSweepBase = {
        totalAmountCny: 0.35 * curBase.totalAmountCny + 0.65 * rollingSweepBase.totalAmountCny,
        totalHands: 0.35 * curBase.totalHands + 0.65 * rollingSweepBase.totalHands,
        dayRangePct: 0.35 * curBase.dayRangePct + 0.65 * rollingSweepBase.dayRangePct,
        p50TickAmt: 0.35 * curBase.p50TickAmt + 0.65 * rollingSweepBase.p50TickAmt,
        p95TickAmt: 0.35 * curBase.p95TickAmt + 0.65 * rollingSweepBase.p95TickAmt,
      };
    }
  }
  const sweeps = allSweeps.length > 120 ? allSweeps.slice(allSweeps.length - 120) : allSweeps;

  // V4 大单流水（按最新在前排序，附带单笔量能倍数 volMultiple 与共振标签）
  const dayMedTickHandsBySess = sessionBreaks.map(sb => {
    const hs = [];
    for (let bi = sb.startBarIndex; bi <= sb.endBarIndex; bi += 1) {
      const grpTicks = barTickGroups[bi] || [];
      for (let ti = 0; ti < grpTicks.length; ti += 1) {
        if (!grpTicks[ti].isAuction && grpTicks[ti].volumeHands > 0) hs.push(grpTicks[ti].volumeHands);
      }
    }
    return Math.max(10, medianOf(hs));
  });
  const largePrintCountBySess = new Array(sessionBreaks.length).fill(0);
  const largePrintsAll = bigOrderBubbles.map((b, idx) => {
    const sIdx = b.sessionIndex ?? 0;
    if (sIdx >= 0 && sIdx < largePrintCountBySess.length) largePrintCountBySess[sIdx] += 1;
    const medH = dayMedTickHandsBySess[sIdx] || 10;
    return {
      id: `lp-${b.barIndex}-${idx + 1}`,
      time: b.endTime || b.time || '',
      tradeDate: b.tradeDate || '',
      shortDate: b.shortDate || '',
      side: b.side,
      direction: b.direction,
      price: b.price,
      vwapPrice: b.vwapPrice,
      volumeHands: b.volumeHands,
      amountCny: b.amountCny,
      volMultiple: roundN(b.volumeHands / medH, 1),
      resonanceTag: b.resonanceLabel,
      resonanceType: b.resonanceType,
      barIndex: b.barIndex,
      sessionIndex: sIdx,
      barLabel: b.barLabel || '',
    };
  });
  largePrintsAll.sort((a, b) => (b.barIndex - a.barIndex) || String(b.time).localeCompare(String(a.time)) || (b.amountCny - a.amountCny));
  const largePrints = largePrintsAll.slice(0, 150);
  for (let sIdx = 0; sIdx < sessionBreaks.length; sIdx += 1) {
    sessionBreaks[sIdx].largePrintCount = largePrintCountBySess[sIdx] || 0;
  }

  // V4 信号汇总计数
  const bullDivCount = signals.filter(s => s.signalType === 'bull_divergence').length;
  const bearDivCount = signals.filter(s => s.signalType === 'bear_divergence').length;
  const softDivCount = signals.filter(s => s.signalType === 'soft_bull_divergence' || s.signalType === 'soft_bear_divergence').length;
  const deltaDivCount = bullDivCount + bearDivCount + softDivCount;
  const buySweepCount = sweeps.filter(s => s.side === 1).length;
  const sellSweepCount = sweeps.filter(s => s.side === -1).length;
  const exhaustionSweepCount = sweeps.filter(s => s.sweepTag === 'exhaustion_sweep').length;
  const absorptionWallCount = bigOrderBubbles.filter(b => b.resonanceType === 'absorb_support').length;
  const trappedWallCount = bigOrderBubbles.filter(b => b.resonanceType === 'trapped_wall').length;
  const signalSummary = {
    barCount: bars.length,
    totalBars: bars.length,
    absorptionCount: absorptionZones.length,
    deltaDivCount,
    divergenceCount: deltaDivCount,
    cvdDivBullCount: bullDivCount,
    cvdDivBearCount: bearDivCount,
    bullDivCount,
    bearDivCount,
    largePrintCount: largePrintsAll.length,
    largePrintDisplayCount: largePrints.length,
    sweepCount: sweeps.length,
    buySweepCount,
    sellSweepCount,
    exhaustionSweepCount,
    absorptionWallCount,
    trappedWallCount,
    opportunityCount: opportunities.length,
  };

  const latestBar = latestDayBars[latestDayBars.length - 1];
  const preClose = latestBreak.preClose ?? (Number.isFinite(Number(quote?.preClose ?? keyLevels?.prevClose)) ? Number(quote?.preClose ?? keyLevels?.prevClose) : null);
  const changePct = preClose && preClose > 0 ? round2(((latestBar.close - preClose) / preClose) * 100) : null;

  // Web Base P0-4：执行顶栏趋势与决策同日合理性对账，确保 header 绝不左右互搏
  const hasBottomAbsorption = absorptionZones.some(z => z.sessionIndex === latestSessIdx && z.absorptionContext === 'bottom_accumulation')
    || bigOrderBubbles.some(b => b.sessionIndex === latestSessIdx && b.resonanceType === 'absorb_support');
  const displayTrendBadge = reconcileDisplayTrendBadge({
    decision,
    trendSummary,
    latestBar,
    dayChangePct: changePct,
    cumDeltaDaily: latestBar.cumDeltaDaily,
    sessionCount: sessionBreaks.length,
    hasBottomAbsorption,
    limitBoard,
  });

  const valueAreaCue = computeValueAreaCue({
    latestBar,
    profile: costStructure ? { pocPrice: costStructure.windowPoc, vah: costStructure.vah, val: costStructure.val, weightedCost: costStructure.weightedCost } : latestProfile,
    sessionCount: sessionBreaks.length,
    decimals,
  });
  const planContext = {
    meta: { tickSize: cfg.tickSize, priceStep, medianBarRange: roundN(latestDayStats.medRange, decimals), lotSize },
    bars,
    stackedZones,
    absorptionZones,
    referenceLevels,
    decision,
    costStructure,
  };
  const rankedKeyLevels = buildRankedKeyLevels(planContext, costStructure);
  const structurePlan = null;
  const chartAnnotations = structurePlan?.annotations || [];

  const activeSupportZones = stackedZones.filter(z => z.active && z.type === 'support');
  const activeResistanceZones = stackedZones.filter(z => z.active && z.type === 'resistance');
  const activeAbsorptionZones = absorptionZones.filter(z => z.status === 'active');

  const dayBuyVolume = latestDayBars.reduce((s, b) => s + b.buyVolume, 0);
  const daySellVolume = latestDayBars.reduce((s, b) => s + b.sellVolume, 0);
  const dayNeutralVolume = latestDayBars.reduce((s, b) => s + b.neutralVolume, 0);

  const vwapRelation = latestBar.close > latestBar.vwap + (latestBar.vwapStd || 0)
    ? '高于VWAP+1σ（追高性价比偏低）'
    : latestBar.close > latestBar.vwap + eps
      ? '位于VWAP上方（多头偏强）'
      : latestBar.close < latestBar.vwap - (latestBar.vwapStd || 0)
        ? '低于VWAP-1σ（低位折价区间）'
        : latestBar.close < latestBar.vwap - eps
          ? '位于VWAP下方（低吸观察区）'
          : '贴近VWAP均价线';

  return {
    ok: true,
    emptyReason: null,
    meta: {
      engineVersion: 'web-base-1.0',
      resolution: 'ticks',
      code: String(quote?.code || ''),
      symbol: String(quote?.symbol || ''),
      name: String(quote?.name || ''),
      tradeDate: latestBreak.tradeDate,
      marketTime: String(quote?.marketTime || ''),
      dataMode: latestBreak.dataMode,
      granularity: latestBreak.granularity,
      directionFidelity: latestBreak.directionFidelity,
      hasInferredDirection: sessionBreaks.some(sb => sb.directionFidelity !== 'exchange-side'),
      sessionIncomplete: latestBreak.isIncomplete,
      sessionCount: sessionBreaks.length,
      cvdMode: cfg.cvdMode,
      chartMode: cfg.chartMode,
      periodMinutes: cfg.periodMinutes,
      rangeTicks: cfg.rangeTicks,
      effectiveRangeTicks,
      volumeThresholdHands: cfg.chartMode === 'volume' ? volumeThreshold : null,
      tickSize: cfg.tickSize,
      lotSize,
      priceStep,
      stepMode: Number.isFinite(explicitStep) && explicitStep > 0 ? 'manual' : 'auto',
      imbalanceMode: cfg.imbalanceMode,
      imbalanceRatio: cfg.imbalanceRatio,
      minImbVolume: latestDayStats.minImbVol,
      stackCount: cfg.stackCount,
      zoneInvalidationMode: cfg.zoneInvalidationMode,
      effectiveBigOrderThresholdCny,
      bigOrderBubbleCount: bigOrderBubbles.length,
      trendPreset: resolvedTrendCfg.preset,
      sweepPreset: resolvedSweepCfg.preset,
      effectiveSweepFloorCny: latestEffectiveSweepFloorCny,
      sweepCount: sweeps.length,
      largePrintCount: largePrintsAll.length,
      totalTicks: normalized.length,
      continuousTicks: allBarTicks.length,
      auctionTicks: totalAuctionTicks,
      neutralTicks: totalNeutralTicks,
      afterHoursFilteredTicks,
      p50SideVol: Math.round(latestDayStats.p50Side),
      p75SideVol: Math.round(latestDayStats.p75Side),
      p95SideVol: Math.round(latestDayStats.p95Side),
      medianBarVolume: Math.round(latestDayStats.medVol),
      medianBarRange: roundN(latestDayStats.medRange, decimals),
      barCount: bars.length,
      isSessionComplete: latestBreak.isFinal,
    },
    auction: latestBreak.auction,
    sessionBreaks,
    dailyProfiles,
    sessionProfile: latestProfile,
    compositeProfile: null,
    mergedProfile: null,
    timelineBars: [],
    timelineBalls: [],
    timelineTurns: [],
    timelineMeta: null,
    valueAreaCue,
    vwap: {
      latest: latestBar.vwap,
      std: latestBar.vwapStd,
      upper1: latestBar.vwapUpper1,
      lower1: latestBar.vwapLower1,
      upper2: latestBar.vwapUpper2,
      lower2: latestBar.vwapLower2,
      upper3: latestBar.vwapUpper3,
      lower3: latestBar.vwapLower3,
    },
    limitBoard,
    referenceLevels,
    bars,
    stackedZones,
    absorptionZones,
    excludedAbsorptionZones,
    signals,
    opportunities,
    featuredSetups: opportunities,
    setups: opportunities,
    bigOrderBubbles,
    trendSegments,
    trendSummary,
    displayTrendBadge,
    sweeps,
    largePrints,
    signalSummary,
    costStructure,
    rankedKeyLevels,
    structurePlan,
    chartAnnotations,
    decision,
    summary: {
      latestBar,
      latestPrice: latestBar.close,
      preClose,
      changePct,
      dayRangePosition: decision.dayRangePosition,
      profitRatio: decision.profitRatio,
      isLimitUpBreak: anyLimitUpBreak,
      topBullQuality: decision.topBullQuality,
      dayVolume: latestBreak.totalVolume,
      dayBuyVolume,
      daySellVolume,
      dayNeutralVolume,
      cumDelta: latestBar.cumDeltaDaily,
      cumDeltaContinuous: latestBar.cumDeltaContinuous,
      cumDeltaToVolRatio: latestBar.cumDeltaToVolRatio,
      cumNetAmountDaily: latestBar.cumNetAmountDaily,
      cumNetAmountContinuous: latestBar.cumNetAmountContinuous,
      activeSupportZones,
      activeResistanceZones,
      activeAbsorptionZones,
      confirmedBullSetups: opportunities.filter(o => o.confirmed && o.direction === 'bull'),
      confirmedBearSetups: opportunities.filter(o => o.confirmed && o.direction === 'bear'),
      formingSetups: opportunities.filter(o => !o.confirmed),
      topSignal: opportunities[opportunities.length - 1] || signals[signals.length - 1] || null,
      marketBias: decision.regime.tone,
      biasLabel: decision.regime.label,
      biasTone: decision.regime.tone,
      regime: decision.regime.code,
      regimeLabel: decision.regime.label,
      direction: decision.direction,
      strengthScore: decision.strengthScore,
      takeaway: decision.playbook.stance,
      nearestSupport: decision.nearestSupport,
      nearestResistance: decision.nearestResistance,
      multiDayContext: decision.multiDayContext,
      playbook: decision.playbook,
      vwapRelation,
      masterGateSummary: latestBar.masterGate,
      valueAreaCue,
    },
  };
}

// ============================================================================
// 基础开源版保留客观足迹共振信号，不包含样本外多头位置质量分层算法。

// 20日 / 窗口价值区客观位置提示（以 POC 为核心均衡位，VAH/VAL 作上下沿参考）
// ============================================================================
export function computeValueAreaCue({
  latestBar = null,
  profile = null,
  sessionCount = 1,
  balls = [],
  decimals = 2,
} = {}) {
  if (!latestBar || !profile) return null;
  const poc = Number(profile.pocPrice ?? profile.poc ?? profile.windowPoc);
  const vah = Number(profile.vah ?? profile.windowVah);
  const val = Number(profile.val ?? profile.windowVal);
  const close = Number(latestBar.close);
  if (!Number.isFinite(poc) || !Number.isFinite(vah) || !Number.isFinite(val) || !Number.isFinite(close) || close <= 0) {
    return null;
  }
  const vaWidthPct = val > 0 ? round2(((vah - val) / val) * 100) : 0;
  if (vaWidthPct < VP20_CUE_PARAMS.minVaWidthPct) return null;

  const tolPct = VP20_CUE_PARAMS.proximityTolerancePct;
  const distValPct = round2(((close - val) / val) * 100);
  const distVahPct = round2(((close - vah) / vah) * 100);
  const distPocPct = round2(((poc - close) / close) * 100);
  const dr = Number(latestBar.deltaRatio) || 0;
  const prefix = sessionCount >= 15 ? '20日' : (sessionCount > 1 ? `${sessionCount}日` : '日内');

  const buyBallAmt = (balls || []).filter(b => b.side === 'buy' || b.side === 1).reduce((s, b) => s + (b.amountCny || 0), 0);
  const sellBallAmt = (balls || []).filter(b => b.side === 'sell' || b.side === -1).reduce((s, b) => s + (b.amountCny || 0), 0);

  let zone = 'inside_va';
  let label = `${prefix}价值区内运行`;
  let flowConfirmed = false;
  let summary = `现价位于${prefix}70%价值区（${fmtPrice(val, decimals)}–${fmtPrice(vah, decimals)}）内，筹码峰 POC ${fmtPrice(poc, decimals)} 为核心均衡磁吸位。`;
  let caveat = '高波单边下跌板块（如科创板弱市）左侧低吸须结合企稳与防守位。';

  if (Math.abs(distValPct) <= tolPct && close >= val * (1 - tolPct / 100)) {
    const bullFlow = dr >= VP20_CUE_PARAMS.minFlowDeltaRatio || (buyBallAmt > sellBallAmt && buyBallAmt > 0);
    zone = 'val_reentry';
    flowConfirmed = Boolean(bullFlow && latestBar.isBull !== false);
    label = flowConfirmed ? `${prefix}VAL支撑收回·流确认` : `${prefix}VAL下沿观察区`;
    summary = flowConfirmed
      ? `回踩${prefix}价值下沿 VAL ${fmtPrice(val, decimals)} 获主动买力确认，第一目标观察 POC ${fmtPrice(poc, decimals)}（空间 ${distPocPct >= 0 ? '+' : ''}${distPocPct.toFixed(1)}%），${prefix}VAH ${fmtPrice(vah, decimals)} 仅作延伸波段参考。`
      : `接近${prefix}价值下沿 VAL ${fmtPrice(val, decimals)}，等待主动买盘翻正或阳线企稳后观察向 POC ${fmtPrice(poc, decimals)} 修复。`;
  } else if (Math.abs(distVahPct) <= tolPct) {
    const bearFlow = dr <= -VP20_CUE_PARAMS.minFlowDeltaRatio || (sellBallAmt > buyBallAmt && sellBallAmt > 0);
    zone = 'vah_rejection';
    flowConfirmed = Boolean(bearFlow && latestBar.isBear !== false);
    label = flowConfirmed ? `${prefix}VAH阻力遇阻·防回撤` : `${prefix}VAH上沿压力区`;
    summary = flowConfirmed
      ? `触及${prefix}价值上沿 VAH ${fmtPrice(vah, decimals)} 现主动抛压，持仓留意逢高分批减仓，下方均值回归参考 POC ${fmtPrice(poc, decimals)}。`
      : `接近${prefix}价值上沿 VAH ${fmtPrice(vah, decimals)}，震荡市宜防滞涨回撤，强趋势放量站稳则另当别论。`;
    caveat = '强势单边主升阶段上沿阻力可能被放量突破，仅作逢高分批止盈参考。';
  } else if (close > vah) {
    zone = 'above_vah';
    label = `运行于${prefix}VAH上方`;
    summary = `现价站上${prefix}价值上沿 VAH ${fmtPrice(vah, decimals)}（+${distVahPct.toFixed(2)}%），回踩不破则维持强势，失守则回看 POC ${fmtPrice(poc, decimals)}。`;
  } else if (close < val) {
    zone = 'below_val';
    label = `位于${prefix}VAL下方`;
    summary = `现价低于${prefix}价值下沿 VAL ${fmtPrice(val, decimals)}（${distValPct.toFixed(2)}%），等待收回 VAL 并伴随买力确认再评估低吸。`;
  }

  return {
    zone,
    label,
    sessionCount,
    pocPrice: roundN(poc, decimals),
    vah: roundN(vah, decimals),
    val: roundN(val, decimals),
    vaWidthPct,
    distValPct,
    distVahPct,
    distPocPct,
    flowConfirmed,
    primaryTargetPrice: roundN(poc, decimals),
    primaryTargetLabel: `${prefix}POC筹码峰`,
    extendedTargetPrice: roundN(vah, decimals),
    extendedTargetLabel: `${prefix}VAH延伸参考`,
    summary,
    caveat,
  };
}

// ============================================================================
// Web Base 算法 #3：分时 + 3S 大单球（241槽剔除午休 1m + 30s 固定时间桶 + 基础默认参数
// ============================================================================
function secToTimelineSlot(secOfDay) {
  if (!Number.isFinite(secOfDay)) return 0;
  if (secOfDay <= SEC_MORNING_CLOSE + 59) {
    return clamp(Math.floor((secOfDay - SEC_MORNING_OPEN) / 60), 0, 120);
  }
  const relPm = Math.max(0, secOfDay - SEC_AFTERNOON_OPEN);
  return clamp(121 + Math.floor(relPm / 60), 121, 240);
}

function slotToTimeLabel(slotIndex) {
  const s = clamp(Math.round(slotIndex), 0, 240);
  if (s <= 120) return formatSecToTime(SEC_MORNING_OPEN + s * 60, false);
  if (s === 240) return '15:00';
  return formatSecToTime(SEC_AFTERNOON_OPEN + (s - 121) * 60, false);
}

function slotToSecOfDay(slotIndex) {
  const s = clamp(Math.round(slotIndex), 0, 240);
  if (s <= 120) return SEC_MORNING_OPEN + s * 60;
  if (s === 240) return SEC_DAY_CLOSE;
  return SEC_AFTERNOON_OPEN + (s - 121) * 60;
}

function secToSlotFloat(secOfDay) {
  if (!Number.isFinite(secOfDay)) return 0;
  if (secOfDay <= SEC_MORNING_CLOSE + 59) {
    return clamp((secOfDay - SEC_MORNING_OPEN) / 60, 0, 120);
  }
  return clamp(121 + (Math.max(0, secOfDay - SEC_AFTERNOON_OPEN) / 60), 121, 240);
}

function collect30sTumblingBuckets(ticks, {
  bucketSec = 30,
  minPurity = 0.65,
  lotSize = 100,
  tickSize = 0.01,
  decimals = 2,
  limitUp = null,
  limitDown = null,
} = {}) {
  const eps = tickSize * 0.5;
  const map = new Map();
  let prevValidPrice = null;
  let prevHalf = null;

  for (let i = 0; i < ticks.length; i += 1) {
    const t = ticks[i];
    if (!t || t.isAuction || (t.side !== 1 && t.side !== -1)) continue;
    const sec = t.secOfDay;
    if (sec == null || sec < SEC_MORNING_OPEN || sec >= SEC_CLOSE_AUCTION) continue;
    if (sec > SEC_MORNING_CLOSE + 59 && sec < SEC_AFTERNOON_OPEN) continue;
    if (limitUp != null && t.price >= limitUp - eps) continue;
    if (limitDown != null && t.price <= limitDown + eps) continue;
    const amt = t.price * t.volumeHands * lotSize;
    if (!Number.isFinite(amt) || amt <= 0) continue;

    // 严格分割午休边界：上午 0..241，下午 1000..1240
    const isMorning = sec <= SEC_MORNING_CLOSE + 59;
    const curHalf = isMorning ? 0 : 1;
    if (prevHalf != null && prevHalf !== curHalf) prevValidPrice = null;
    const bKey = isMorning
      ? Math.floor((sec - SEC_MORNING_OPEN) / bucketSec)
      : (1000 + Math.floor((sec - SEC_AFTERNOON_OPEN) / bucketSec));
    let bk = map.get(bKey);
    if (!bk) {
      bk = {
        bKey,
        buyAmt: 0,
        sellAmt: 0,
        totalAmt: 0,
        buyHands: 0,
        sellHands: 0,
        totalHands: 0,
        pvSum: 0,
        tickCount: 0,
        buyTickCount: 0,
        sellTickCount: 0,
        open: t.price,
        high: t.price,
        low: t.price,
        close: t.price,
        prevTickPrice: prevValidPrice != null ? prevValidPrice : t.price,
        priceSet: new Set([Math.round(t.price / Math.max(1e-6, tickSize))]),
        tickSamples: [],
        firstSec: sec,
        lastSec: sec,
        time: t.time || formatSecToTime(sec, true),
      };
      map.set(bKey, bk);
    }
    bk.totalAmt += amt;
    bk.totalHands += t.volumeHands;
    bk.pvSum += t.price * t.volumeHands;
    bk.tickCount += 1;
    if (t.price > bk.high) bk.high = t.price;
    if (t.price < bk.low) bk.low = t.price;
    bk.close = t.price;
    bk.priceSet.add(Math.round(t.price / Math.max(1e-6, tickSize)));
    bk.tickSamples.push(t.price, t.volumeHands, t.side);
    if (sec >= bk.lastSec) {
      bk.lastSec = sec;
      bk.time = t.time || formatSecToTime(sec, true);
    }
    if (t.side === 1) {
      bk.buyAmt += amt;
      bk.buyHands += t.volumeHands;
      bk.buyTickCount += 1;
    } else {
      bk.sellAmt += amt;
      bk.sellHands += t.volumeHands;
      bk.sellTickCount += 1;
    }
    prevValidPrice = t.price;
    prevHalf = curHalf;
  }

  const out = [];
  for (const bk of map.values()) {
    if (bk.totalAmt <= 0 || bk.totalHands <= 0) continue;
    const isBuy = bk.buyAmt >= bk.sellAmt;
    const domAmt = isBuy ? bk.buyAmt : bk.sellAmt;
    const purity = domAmt / bk.totalAmt;
    if (purity < minPurity) continue;

    // 统计贴近桶内最低价（<= low + 1 tick）的主卖量占比（L1 被动托单墙指纹）
    const floorCap = bk.low + tickSize + 1e-6;
    let floorSellHands = 0;
    let floorTotalHands = 0;
    for (let s = 0; s < bk.tickSamples.length; s += 3) {
      const tp = bk.tickSamples[s];
      const th = bk.tickSamples[s + 1];
      const ts = bk.tickSamples[s + 2];
      if (tp <= floorCap) {
        floorTotalHands += th;
        if (ts === -1) floorSellHands += th;
      }
    }
    const volAtFloorRatio = !isBuy
      ? (bk.sellHands > 0 ? roundN(floorSellHands / bk.sellHands, 3) : 0)
      : (bk.totalHands > 0 ? roundN(floorTotalHands / bk.totalHands, 3) : 0);
    const span = bk.high - bk.low;
    const ibs = span > tickSize * 0.25 ? roundN((bk.close - bk.low) / span, 3) : 0.5;
    const rangeBps = bk.low > 0 ? (span / bk.low) * 10000 : 0;
    const rawImpactBps = bk.prevTickPrice > 0
      ? (isBuy
          ? ((bk.close - bk.prevTickPrice) / bk.prevTickPrice) * 10000
          : ((bk.prevTickPrice - bk.close) / bk.prevTickPrice) * 10000)
      : 0;

    out.push({
      bKey: bk.bKey,
      side: isBuy ? 'buy' : 'sell',
      sideCode: isBuy ? 1 : -1,
      amountCny: Math.round(bk.totalAmt),
      volumeHands: bk.totalHands,
      price: roundN(bk.pvSum / bk.totalHands, decimals),
      open: roundN(bk.open, decimals),
      high: roundN(bk.high, decimals),
      low: roundN(bk.low, decimals),
      close: roundN(bk.close, decimals),
      prevTickPrice: roundN(bk.prevTickPrice, decimals),
      volAtFloorRatio,
      uniqPrices: bk.priceSet.size,
      ibs,
      rangeBps,
      rawImpactBps,
      tickCount: bk.tickCount,
      buyTickCount: bk.buyTickCount,
      sellTickCount: bk.sellTickCount,
      purity: roundN(purity, 3),
      firstSec: bk.firstSec,
      secOfDay: bk.lastSec,
      minuteIdx: secToTimelineSlot(bk.lastSec),
      slotFloat: roundN(secToSlotFloat(bk.lastSec), 3),
      time: bk.time,
    });
  }
  out.sort((a, b) => a.secOfDay - b.secOfDay || a.bKey - b.bKey);
  return out;
}

export function classifyBallZoneContext(price, anchors, decimals = 2, tickSize = 0.01) {
  const { vah, val, poc } = anchors || {};
  if (!Number.isFinite(vah) || !Number.isFinite(val) || !(vah > val)) {
    return { zoneContext: 'inside_va', zoneContextText: '日内正常博弈区' };
  }
  // Web Base 修复（#160）：窄价值区以 (vah-val)*0.25 约束容差并按最近合法锚点归类，彻底杜绝 near_vah 吞噬 VAL/POC！
  const tol = Math.max(tickSize * 2, Math.min(0.008 * price, (vah - val) * 0.25));
  if (price > vah + tol) {
    const pct = round2(((price - vah) / vah) * 100);
    return { zoneContext: 'above_vah', zoneContextText: `价值上沿 VAH 上方 (+${pct.toFixed(2)}%)` };
  }
  if (price < val - tol) {
    const pct = round2(((price - val) / val) * 100);
    return { zoneContext: 'below_val', zoneContextText: `价值下沿 VAL 下方 (${pct.toFixed(2)}%)` };
  }
  const cands = [
    { key: 'near_val', dist: Math.abs(price - val), limit: tol },
    { key: 'near_vah', dist: Math.abs(price - vah), limit: tol },
  ];
  if (Number.isFinite(poc) && poc >= val - tickSize && poc <= vah + tickSize) {
    cands.push({ key: 'near_poc', dist: Math.abs(price - poc), limit: tol * 0.85 });
  }
  const matched = cands.filter(c => c.dist <= c.limit).sort((a, b) => a.dist - b.dist);
  if (matched.length > 0) {
    const best = matched[0];
    if (best.key === 'near_val') {
      const pct = round2(((price - val) / val) * 100);
      return { zoneContext: 'near_val', zoneContextText: `价值下沿 VAL 附近 (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)` };
    }
    if (best.key === 'near_vah') {
      const pct = round2(((price - vah) / vah) * 100);
      return { zoneContext: 'near_vah', zoneContextText: `价值上沿 VAH 附近 (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)` };
    }
    return { zoneContext: 'near_poc', zoneContextText: `筹码峰 POC ${fmtPrice(poc, decimals)} 附近` };
  }
  return { zoneContext: 'inside_va', zoneContextText: '70% 价值区腹地' };
}

// Web Base P0-4：将分时球 1 分钟槽确定性聚合为 15 分钟等效柱，供顶栏 trendSummary 与 decision 宏观锚定（绝不被 4–8 分钟噪波劫持）
function aggregateTimelineBarsTo15m(activeBars, { tickSize = 0.01, decimals = 2, limitUp = null, limitDown = null } = {}) {
  if (!Array.isArray(activeBars) || !activeBars.length) return [];
  const groups = [];
  let curKey = -1;
  let curArr = null;
  for (let i = 0; i < activeBars.length; i += 1) {
    const b = activeBars[i];
    if (!b || b.isFuture) continue;
    const isPm = b.slotIndex > 120;
    const relSlot = isPm ? (b.slotIndex - 121) : b.slotIndex;
    const gKey = (isPm ? 100 : 0) + Math.min(7, Math.floor(relSlot / 15));
    if (gKey !== curKey) {
      curKey = gKey;
      curArr = [];
      groups.push(curArr);
    }
    curArr.push(b);
  }
  const out = [];
  for (let gi = 0; gi < groups.length; gi += 1) {
    const grp = groups[gi];
    const first = grp[0];
    const last = grp[grp.length - 1];
    let high = -Infinity;
    let low = Infinity;
    let volume = 0;
    let buyVolume = 0;
    let sellVolume = 0;
    let neutralVolume = 0;
    let delta = 0;
    let totalAmountCny = 0;
    let askAmountCny = 0;
    let bidAmountCny = 0;
    let netAmountCny = 0;
    let tickCount = 0;
    let hasLimitUpTouch = false;
    let hasLimitDownTouch = false;
    let maxSlotVol = -1;
    let pocPrice = last.close;
    let cvdHigh = first.cvdOpenDaily ?? first.cvdOpen ?? 0;
    let cvdLow = cvdHigh;
    for (let k = 0; k < grp.length; k += 1) {
      const m = grp[k];
      if (m.high > high) high = m.high;
      if (m.low < low) low = m.low;
      volume += m.volume || 0;
      buyVolume += m.buyVolume || 0;
      sellVolume += m.sellVolume || 0;
      neutralVolume += m.neutralVolume || 0;
      delta += m.delta || 0;
      totalAmountCny += m.totalAmountCny || 0;
      askAmountCny += m.askAmountCny || 0;
      bidAmountCny += m.bidAmountCny || 0;
      netAmountCny += m.netAmountCny || 0;
      tickCount += m.tickCount || 0;
      if (m.hasLimitUpTouch) hasLimitUpTouch = true;
      if (m.hasLimitDownTouch) hasLimitDownTouch = true;
      if ((m.volume || 0) >= maxSlotVol) {
        maxSlotVol = m.volume || 0;
        pocPrice = m.close;
      }
      if ((m.cvdHighDaily ?? m.cumDeltaDaily) > cvdHigh) cvdHigh = m.cvdHighDaily ?? m.cumDeltaDaily;
      if ((m.cvdLowDaily ?? m.cumDeltaDaily) < cvdLow) cvdLow = m.cvdLowDaily ?? m.cumDeltaDaily;
    }
    const open = first.open;
    const close = last.close;
    const range = roundN(high - low, decimals);
    const isDoji = Math.abs(close - open) < tickSize * 0.5;
    const isLimitUpBreak = Boolean(hasLimitUpTouch && limitUp != null && close < limitUp - tickSize * 0.5);
    const isLimitLocked = Boolean(
      (limitUp != null && hasLimitUpTouch && close >= limitUp - tickSize * 0.5)
      || (limitDown != null && hasLimitDownTouch && close <= limitDown + tickSize * 0.5)
    );
    out.push({
      index: gi,
      sessionIndex: 0,
      barIndexInSession: gi,
      isSessionFirstBar: gi === 0,
      isSessionLastBar: gi === groups.length - 1,
      tradeDate: first.tradeDate,
      shortDate: first.shortDate,
      label: first.label,
      startTime: first.startTime,
      endTime: last.endTime,
      startSec: first.startSec,
      endSec: last.endSec,
      open,
      high: roundN(high, decimals),
      low: roundN(low, decimals),
      close,
      range,
      isBull: !isDoji && close > open,
      isBear: !isDoji && close < open,
      isDoji,
      volume,
      buyVolume,
      sellVolume,
      neutralVolume,
      delta,
      deltaRatio: volume > 0 ? roundN(delta / volume, 4) : 0,
      cvdOpen: first.cvdOpenDaily ?? first.cvdOpen ?? 0,
      cvdHigh,
      cvdLow,
      cvdOpenDaily: first.cvdOpenDaily ?? first.cvdOpen ?? 0,
      cvdHighDaily: cvdHigh,
      cvdLowDaily: cvdLow,
      cvdOpenContinuous: first.cvdOpenContinuous ?? first.cvdOpen ?? 0,
      cvdHighContinuous: cvdHigh,
      cvdLowContinuous: cvdLow,
      cumDelta: last.cumDeltaDaily,
      cumDeltaDaily: last.cumDeltaDaily,
      cumDeltaContinuous: last.cumDeltaContinuous,
      cumVolume: last.cumVolumeDaily,
      cumVolumeDaily: last.cumVolumeDaily,
      cumDeltaToVolRatio: last.cumDeltaToVolRatio,
      totalAmountCny: round2(totalAmountCny),
      askAmountCny: round2(askAmountCny),
      bidAmountCny: round2(bidAmountCny),
      netAmountCny: round2(netAmountCny),
      pocPrice,
      pocVolume: maxSlotVol,
      vwap: last.vwap,
      vwapStd: last.vwapStd,
      vwapUpper1: last.vwapUpper1,
      vwapLower1: last.vwapLower1,
      tickCount,
      isFinal: last.isFinal,
      hasLimitUpTouch,
      hasLimitDownTouch,
      isLimitUpBreak,
      isLimitLocked,
      buyImbalanceCount: 0,
      sellImbalanceCount: 0,
      hasStackedBuy: false,
      hasStackedSell: false,
      levels: [],
    });
  }
  return out;
}

// 导出纯函数：独立构建 241 槽分时 + Web Base 4原型 30s 大单球 + 双层因果低吸/高抛拐点（零未来函数）
export function buildTimelineBallsAnalysis(rawTicks, {
  tradeDate = '',
  preClose = null,
  limitUp = null,
  limitDown = null,
  tickSize = 0.01,
  lotSize = 100,
  isFinal = true,
  priorDaysBuckets = null,
  anchors = null,
  config = null,
  code = '',
} = {}) {
  const P = TIMELINE_BALL_BASE_PARAMS;
  const bucketSec = Math.max(10, Number(config?.timelineBallBucketSec) || P.bucketWindowSec);
  const minPurity = clamp(Number(config?.timelineBallMinPurity ?? P.minPurity), 0.5, 1.0);
  const targetPerDay = Math.max(4, Math.round(Number(config?.timelineBallTargetPerDay) || P.targetBallsPerDay));
  const minAbsAmt = Math.max(10_000, Number(config?.timelineBallMinAmountCny) || P.minAbsAmountCny);
  const maxDisplay = Math.max(8, Math.round(Number(config?.timelineBallMaxDisplay) || P.maxDisplayBalls));
  const decimals = priceDecimals(tickSize);
  const eps = tickSize * 0.5;
  const sDate = shortDateOf(tradeDate);

  // 入口归一化（兼容原始 tick 或已归一化 tick）
  const ticks = [];
  for (let i = 0; i < (rawTicks || []).length; i += 1) {
    const t = rawTicks[i];
    if (!t) continue;
    if (Number.isFinite(t.price) && Number.isFinite(t.volumeHands) && t.secOfDay !== undefined) {
      if (!t.isAfterHours) ticks.push(t);
    } else {
      const nt = normalizeTick(t, i, lotSize, tradeDate, false);
      if (nt && !nt.isAfterHours) ticks.push(nt);
    }
  }
  const contTicks = ticks.filter(t => !t.isPreOpenAuction);
  if (!contTicks.length) {
    return {
      timelineBars: [],
      activeBars: [],
      agg15mBars: [],
      lastActiveSlot: -1,
      timelineBalls: [],
      timelineTurns: [],
      effectiveBallThresholdCny: minAbsAmt,
      sessionProfile: null,
      limitBoardStats: { limitUpBreakSellVol: 0, limitDownLiftBuyVol: 0 },
      stats: { buyBallCount: 0, sellBallCount: 0, buyBallAmountCny: 0, sellBallAmountCny: 0 },
    };
  }
  // 保障连续竞价逐笔按 secOfDay 稳定升序，防止乱序输入干扰桶开收盘与 +30s/+60s 二分查询
  let needsSort = false;
  for (let i = 1; i < contTicks.length; i += 1) {
    if ((contTicks[i].secOfDay ?? 0) < (contTicks[i - 1].secOfDay ?? 0)) { needsSort = true; break; }
  }
  if (needsSort) contTicks.sort((a, b) => (a.secOfDay ?? 0) - (b.secOfDay ?? 0));

  // 1) 构建精确 241 槽 (0..240) 剔除午休的 1 分钟分时柱与实时日内 Profile（同时记录涨跌停炸板/翘板量）
  const slotAcc = new Array(241).fill(null);
  const slotTicksBySlot = Array.from({ length: 241 }, () => []);
  const dayBucketMap = new Map();
  let lastActiveSlot = 0;
  let firstActiveSlot = 240;
  let limitUpBreakSellVol = 0;
  let limitDownLiftBuyVol = 0;

  for (let i = 0; i < contTicks.length; i += 1) {
    const t = contTicks[i];
    const slot = secToTimelineSlot(t.secOfDay);
    if (slot > lastActiveSlot) lastActiveSlot = slot;
    if (slot < firstActiveSlot) firstActiveSlot = slot;
    slotTicksBySlot[slot].push(t);
    if (limitUp != null && t.price >= limitUp - eps && t.side === -1) limitUpBreakSellVol += t.volumeHands;
    if (limitDown != null && t.price <= limitDown + eps && t.side === 1) limitDownLiftBuyVol += t.volumeHands;
    let acc = slotAcc[slot];
    if (!acc) {
      acc = {
        open: t.price,
        high: t.price,
        low: t.price,
        close: t.price,
        volume: 0,
        buyVolume: 0,
        sellVolume: 0,
        neutralVolume: 0,
        delta: 0,
        maxDelta: 0,
        minDelta: 0,
        totalAmountCny: 0,
        askAmountCny: 0,
        bidAmountCny: 0,
        pvSum: 0,
        p2vSum: 0,
        tickCount: 0,
        startSec: t.secOfDay ?? slotToSecOfDay(slot),
        endSec: t.secOfDay ?? slotToSecOfDay(slot),
      };
      slotAcc[slot] = acc;
    }
    if (t.price > acc.high) acc.high = t.price;
    if (t.price < acc.low) acc.low = t.price;
    acc.close = t.price;
    acc.endSec = Math.max(acc.endSec, t.secOfDay ?? acc.endSec);
    const h = t.volumeHands;
    const amt = t.price * h * lotSize;
    acc.volume += h;
    acc.totalAmountCny += amt;
    acc.pvSum += t.price * h;
    acc.p2vSum += t.price * t.price * h;
    acc.tickCount += 1;
    if (t.side === 1) {
      acc.buyVolume += h;
      acc.askAmountCny += amt;
      acc.delta += h;
    } else if (t.side === -1) {
      acc.sellVolume += h;
      acc.bidAmountCny += amt;
      acc.delta -= h;
    } else {
      acc.neutralVolume += h;
    }
    if (acc.delta > acc.maxDelta) acc.maxDelta = acc.delta;
    if (acc.delta < acc.minDelta) acc.minDelta = acc.delta;

    // 日内精确 Profile 桶
    const bIdx = priceToBucketIndex(t.price, tickSize);
    let cell = dayBucketMap.get(bIdx);
    if (!cell) {
      cell = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 };
      dayBucketMap.set(bIdx, cell);
    }
    cell.totalVol += h;
    if (t.side === 1) cell.askVol += h;
    else if (t.side === -1) cell.bidVol += h;
    else cell.neutralVol += h;
  }

  // 计算自适应 SVP 步长（~60-120档视觉清晰度）
  const rawPrices = contTicks.map(t => t.price);
  let pMin = Infinity;
  let pMax = -Infinity;
  for (const p of rawPrices) {
    if (p < pMin) pMin = p;
    if (p > pMax) pMax = p;
  }
  const span = Math.max(tickSize * 4, pMax - pMin);
  const vpCandidates = pickCleanStepCandidates(tickSize);
  let vpStep = tickSize;
  for (const cand of vpCandidates) {
    if (span / cand + 1 <= 110) { vpStep = cand; break; }
  }
  const vpMap = new Map();
  for (let i = 0; i < contTicks.length; i += 1) {
    const t = contTicks[i];
    const bIdx = priceToBucketIndex(t.price, vpStep);
    let rec = vpMap.get(bIdx);
    if (!rec) { rec = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 }; vpMap.set(bIdx, rec); }
    rec.totalVol += t.volumeHands;
    if (t.side === 1) rec.askVol += t.volumeHands;
    else if (t.side === -1) rec.bidVol += t.volumeHands;
    else rec.neutralVol += t.volumeHands;
  }
  const sessionProfile = computeVolumeProfile(vpMap, vpStep, decimals, 0.70);

  // 填充 241 槽（0..lastActiveSlot 有效，前向填补空分钟价格，未来槽标记 isFuture）
  const timelineBars = new Array(241);
  let cumVol = 0;
  let cumPV = 0;
  let cumP2V = 0;
  let cumDelta = 0;
  let cumNetAmt = 0;
  let prevCloseVal = Number.isFinite(Number(preClose)) && Number(preClose) > 0
    ? Number(preClose)
    : (slotAcc[firstActiveSlot]?.open ?? contTicks[0].price);
  let prevVwap = prevCloseVal;
  let prevVwapStd = 0;

  let volSum5 = 0;
  let volSum10 = 0;
  const activeVolHistory = [];

  for (let s = 0; s < 241; s += 1) {
    const acc = slotAcc[s];
    const isFuture = s > lastActiveSlot;
    const label = slotToTimeLabel(s);
    const secBase = slotToSecOfDay(s);
    const cvdOpen = cumDelta;
    let cvdHigh = cumDelta;
    let cvdLow = cumDelta;

    if (acc && !isFuture) {
      cumVol += acc.volume;
      cumPV += acc.pvSum;
      cumP2V += acc.p2vSum;
      cumDelta += acc.delta;
      cvdHigh = Math.max(cvdOpen, cvdOpen + acc.maxDelta, cumDelta);
      cvdLow = Math.min(cvdOpen, cvdOpen + acc.minDelta, cumDelta);
      const netAmt = acc.askAmountCny - acc.bidAmountCny;
      cumNetAmt += netAmt;
      const vw = cumVol > 0 ? cumPV / cumVol : acc.close;
      const vr = cumVol > 0 ? Math.max(0, cumP2V / cumVol - vw * vw) : 0;
      const vStd = Math.sqrt(vr);
      prevCloseVal = acc.close;
      prevVwap = vw;
      prevVwapStd = vStd;

      activeVolHistory.push(acc.volume);
      volSum5 += acc.volume;
      volSum10 += acc.volume;
      if (activeVolHistory.length > 5) volSum5 -= activeVolHistory[activeVolHistory.length - 6];
      if (activeVolHistory.length > 10) volSum10 -= activeVolHistory[activeVolHistory.length - 11];
      const vMa5 = Math.round(volSum5 / Math.min(5, activeVolHistory.length));
      const vMa10 = Math.round(volSum10 / Math.min(10, activeVolHistory.length));

      const o = roundN(acc.open, decimals);
      const h = roundN(acc.high, decimals);
      const l = roundN(acc.low, decimals);
      const c = roundN(acc.close, decimals);
      const barSpan = roundN(h - l, decimals);
      const isDoji = Math.abs(c - o) < tickSize * 0.5;
      timelineBars[s] = {
        index: s,
        slotIndex: s,
        minuteIdx: s,
        sessionIndex: 0,
        barIndexInSession: s,
        isSessionFirstBar: s === 0,
        isSessionLastBar: s === lastActiveSlot,
        tradeDate,
        shortDate: sDate,
        label,
        time: `${label}:00`,
        startTime: `${label}:00`,
        endTime: formatSecToTime(acc.endSec, true),
        startSec: secBase,
        endSec: acc.endSec,
        open: o,
        high: h,
        low: l,
        close: c,
        range: barSpan,
        isBull: !isDoji && c > o,
        isBear: !isDoji && c < o,
        isDoji,
        volume: acc.volume,
        buyVolume: acc.buyVolume,
        sellVolume: acc.sellVolume,
        neutralVolume: acc.neutralVolume,
        delta: acc.delta,
        deltaRatio: acc.volume > 0 ? roundN(acc.delta / acc.volume, 4) : 0,
        maxDelta: acc.maxDelta,
        minDelta: acc.minDelta,
        cvdOpen,
        cvdHigh,
        cvdLow,
        cvdOpenDaily: cvdOpen,
        cvdHighDaily: cvdHigh,
        cvdLowDaily: cvdLow,
        cvdOpenContinuous: cvdOpen,
        cvdHighContinuous: cvdHigh,
        cvdLowContinuous: cvdLow,
        cumDelta,
        cumDeltaDaily: cumDelta,
        cumDeltaContinuous: cumDelta,
        cumVolume: cumVol,
        cumVolumeDaily: cumVol,
        cumDeltaToVolRatio: cumVol > 0 ? roundN(cumDelta / cumVol, 4) : 0,
        totalAmountCny: round2(acc.totalAmountCny),
        askAmountCny: round2(acc.askAmountCny),
        bidAmountCny: round2(acc.bidAmountCny),
        netAmountCny: round2(netAmt),
        netCapitalFlowCny: round2(netAmt),
        cumNetAmountDaily: round2(cumNetAmt),
        cumNetAmountContinuous: round2(cumNetAmt),
        volMa5: vMa5,
        volMa10: vMa10,
        pocPrice: c,
        pocVolume: acc.volume,
        vwap: roundN(vw, decimals + 1),
        vwapStd: roundN(vStd, decimals + 1),
        vwapUpper1: roundN(vw + vStd, decimals),
        vwapLower1: roundN(vw - vStd, decimals),
        tickCount: acc.tickCount,
        hasTicks: true,
        isFuture: false,
        isFinal: s < lastActiveSlot ? true : isFinal,
        // Web Base P0-3：计算真实封涨停/封跌停与触板炸板状态（严禁硬编码 false！）
        hasLimitUpTouch: limitUp != null && h >= limitUp - eps,
        hasLimitDownTouch: limitDown != null && l <= limitDown + eps,
        isLimitUpBreak: Boolean(limitUp != null && h >= limitUp - eps && c < limitUp - eps),
        isLimitLocked: Boolean(
          (limitUp != null && c >= limitUp - eps)
          || (limitDown != null && c <= limitDown + eps)
        ),
        buyImbalanceCount: 0,
        sellImbalanceCount: 0,
        hasStackedBuy: false,
        hasStackedSell: false,
        levels: [],
        trendRegime: 'neutral',
        trendScore: 0,
        trendFlip: null,
        trendRunBars: 1,
      };
    } else {
      const pFill = roundN(prevCloseVal, decimals);
      if (!isFuture) {
        activeVolHistory.push(0);
        if (activeVolHistory.length > 5) volSum5 -= activeVolHistory[activeVolHistory.length - 6];
        if (activeVolHistory.length > 10) volSum10 -= activeVolHistory[activeVolHistory.length - 11];
      }
      const fillSealedUp = !isFuture && limitUp != null && pFill >= limitUp - eps;
      const fillSealedDown = !isFuture && limitDown != null && pFill <= limitDown + eps;
      timelineBars[s] = {
        index: s,
        slotIndex: s,
        minuteIdx: s,
        sessionIndex: 0,
        barIndexInSession: s,
        isSessionFirstBar: s === 0,
        isSessionLastBar: s === lastActiveSlot,
        tradeDate,
        shortDate: sDate,
        label,
        time: `${label}:00`,
        startTime: `${label}:00`,
        endTime: `${label}:59`,
        startSec: secBase,
        endSec: secBase + 59,
        open: pFill,
        high: pFill,
        low: pFill,
        close: pFill,
        range: 0,
        isBull: false,
        isBear: false,
        isDoji: true,
        volume: 0,
        buyVolume: 0,
        sellVolume: 0,
        neutralVolume: 0,
        delta: 0,
        deltaRatio: 0,
        maxDelta: 0,
        minDelta: 0,
        cvdOpen: cumDelta,
        cvdHigh: cumDelta,
        cvdLow: cumDelta,
        cvdOpenDaily: cumDelta,
        cvdHighDaily: cumDelta,
        cvdLowDaily: cumDelta,
        cvdOpenContinuous: cumDelta,
        cvdHighContinuous: cumDelta,
        cvdLowContinuous: cumDelta,
        cumDelta,
        cumDeltaDaily: cumDelta,
        cumDeltaContinuous: cumDelta,
        cumVolume: cumVol,
        cumVolumeDaily: cumVol,
        cumDeltaToVolRatio: cumVol > 0 ? roundN(cumDelta / cumVol, 4) : 0,
        totalAmountCny: 0,
        askAmountCny: 0,
        bidAmountCny: 0,
        netAmountCny: 0,
        netCapitalFlowCny: 0,
        cumNetAmountDaily: round2(cumNetAmt),
        cumNetAmountContinuous: round2(cumNetAmt),
        volMa5: isFuture ? null : Math.round(volSum5 / Math.min(5, Math.max(1, activeVolHistory.length))),
        volMa10: isFuture ? null : Math.round(volSum10 / Math.min(10, Math.max(1, activeVolHistory.length))),
        pocPrice: pFill,
        pocVolume: 0,
        vwap: roundN(prevVwap, decimals + 1),
        vwapStd: roundN(prevVwapStd, decimals + 1),
        vwapUpper1: roundN(prevVwap + prevVwapStd, decimals),
        vwapLower1: roundN(prevVwap - prevVwapStd, decimals),
        tickCount: 0,
        hasTicks: false,
        isFuture,
        isFinal: !isFuture && (s < lastActiveSlot ? true : isFinal),
        isLimitLocked: fillSealedUp || fillSealedDown,
        hasLimitUpTouch: fillSealedUp,
        hasLimitDownTouch: fillSealedDown,
        isLimitUpBreak: false,
        buyImbalanceCount: 0,
        sellImbalanceCount: 0,
        hasStackedBuy: false,
        hasStackedSell: false,
        levels: [],
        trendRegime: 'neutral',
        trendScore: 0,
        trendFlip: null,
        trendRunBars: 1,
      };
    }
  }

  // 对 1 分钟分时线使用平滑 1m_timeline 预设着色；同时聚合 15m 等效柱锚定顶栏 trendSummary 与 decision（P0-4）
  const activeBars = timelineBars.slice(0, lastActiveSlot + 1);
  const { barStates: tStates, trendSegments } = computeOrderFlowTrendRegimes(activeBars, {
    priceStep: vpStep,
    tickSize,
    sessionCount: 1,
    config: { ...ORDERFLOW_TREND_PRESETS['1m_timeline'], preset: '1m_timeline' },
  });
  for (let i = 0; i < activeBars.length; i += 1) {
    const st = tStates[i];
    if (st) {
      activeBars[i].trendRegime = st.trendRegime;
      activeBars[i].trendScore = st.trendScore;
      activeBars[i].trendFlip = st.trendFlip;
      activeBars[i].rawTrendFlip = st.rawTrendFlip;
      activeBars[i].suppressFlipPill = Boolean(st.suppressFlipPill);
      activeBars[i].trendRunBars = st.trendRunBars;
    }
  }
  const agg15mBars = aggregateTimelineBarsTo15m(activeBars, { tickSize, decimals, limitUp, limitDown });
  const { trendSummary: agg15mTrendSummary } = computeOrderFlowTrendRegimes(agg15mBars, {
    priceStep: vpStep,
    tickSize,
    sessionCount: 1,
    config: {
      ...ORDERFLOW_TREND_PRESETS['15m'],
      preset: '15m',
      trendFeatureWeights: { deltaEma: 0.40, cvdSlope: 0.40, vwapPoc: 0.20, imbalanceStack: 0 },
    },
  });
  const trendSummary = agg15mTrendSummary || {
    currentRegime: 'neutral',
    rawRegime: 'neutral',
    currentPhase: 'neutral',
    label: '多空过渡',
    currentLabel: '多空过渡',
    currentRegimeLabel: '多空过渡',
    tone: 'neutral',
    reconciled: false,
    runBars: 1,
    currentRunBars: 1,
    flipsCount: 0,
    flipCount: 0,
    avgFlipsPerDay: 0,
    score: 0,
    currentScore: 0,
    bullBars: 0,
    bearBars: 0,
    neutralBars: activeBars.length,
    preset: '15m',
  };

  // 2) 30s 固定时间桶聚合 + 严格零未来函数因果自适应门槛（消除 Leak B 全天冷启动排序）
  const raw30s = collect30sTumblingBuckets(contTicks, {
    bucketSec,
    minPurity,
    lotSize,
    tickSize,
    decimals,
    limitUp,
    limitDown,
  });

  let effectiveBallThresholdCny = minAbsAmt;
  const qualified = [];
  if (Array.isArray(priorDaysBuckets) && priorDaysBuckets.length > 0) {
    // 严格因果：基于前 1..5 日全部有效 30s 桶金额池标定 targetPerDay * D 名门槛
    const pooled = [];
    for (const dayArr of priorDaysBuckets) {
      if (!Array.isArray(dayArr)) continue;
      for (const amt of dayArr) {
        if (Number.isFinite(amt) && amt >= minAbsAmt) pooled.push(amt);
      }
    }
    if (pooled.length > 0) {
      pooled.sort((a, b) => b - a);
      const dayCnt = Math.max(1, priorDaysBuckets.length);
      const targetIdx = Math.min(pooled.length - 1, targetPerDay * dayCnt - 1);
      effectiveBallThresholdCny = Math.max(minAbsAmt, Math.round(pooled[targetIdx]));
    }
    for (let k = 0; k < raw30s.length; k += 1) {
      if (qualified.length >= maxDisplay) break;
      if (raw30s[k].amountCny >= effectiveBallThresholdCny) {
        qualified.push({ ...raw30s[k], causalThresholdCny: effectiveBallThresholdCny });
      }
    }
  } else {
    // 单日严格因果在线分位冷启动（Leak B 修复：第 k 颗桶仅读取 0..k 已出现桶，100% 前缀不变！）
    const seenSorted = [];
    const onlineQ = clamp(1 - targetPerDay / 480, 0.90, 0.96);
    let lastOnlineThresh = minAbsAmt;
    const insertSorted = (arr, val) => {
      let lo = 0;
      let hi = arr.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (arr[mid] < val) lo = mid + 1;
        else hi = mid;
      }
      arr.splice(lo, 0, val);
    };
    for (let k = 0; k < raw30s.length; k += 1) {
      const b = raw30s[k];
      insertSorted(seenSorted, b.amountCny);
      let threshK = minAbsAmt;
      if (seenSorted.length >= 8) {
        threshK = Math.max(minAbsAmt, Math.round(quantile(seenSorted, onlineQ)));
      } else if (seenSorted.length >= 2) {
        const med = quantile(seenSorted, 0.5);
        threshK = Math.max(minAbsAmt, Math.round(med * 2.2));
      } else {
        threshK = Math.max(minAbsAmt, Math.round(minAbsAmt * 1.5));
      }
      lastOnlineThresh = threshK;
      if (b.amountCny >= threshK && qualified.length < maxDisplay) {
        qualified.push({ ...b, causalThresholdCny: threshK });
      }
    }
    effectiveBallThresholdCny = lastOnlineThresh;
  }

  // 基础版：严格因果计算每颗 30s 大单球的位置上下文、VWAP 偏离与相对半径
  const devVpMap = new Map();
  let devVpBuiltUpToSlot = -1;
  const getCausalDevVaAtSlot = targetSlot => {
    while (devVpBuiltUpToSlot < targetSlot && devVpBuiltUpToSlot < lastActiveSlot) {
      devVpBuiltUpToSlot += 1;
      const sTicks = slotTicksBySlot[devVpBuiltUpToSlot];
      for (let ti = 0; ti < sTicks.length; ti += 1) {
        const t = sTicks[ti];
        const bIdx = priceToBucketIndex(t.price, vpStep);
        let rec = devVpMap.get(bIdx);
        if (!rec) { rec = { bidVol: 0, askVol: 0, neutralVol: 0, totalVol: 0 }; devVpMap.set(bIdx, rec); }
        rec.totalVol += t.volumeHands;
        if (t.side === 1) rec.askVol += t.volumeHands;
        else if (t.side === -1) rec.bidVol += t.volumeHands;
        else rec.neutralVol += t.volumeHands;
      }
    }
    return targetSlot >= 15 ? computeVolumeProfile(devVpMap, vpStep, decimals, 0.70) : null;
  };

  const timelineBalls = [];
  for (let idx = 0; idx < qualified.length; idx += 1) {
    const b = qualified[idx];
    const bar = timelineBars[b.minuteIdx];
    const vw = bar?.vwap ?? b.price;
    const vStd = Math.max(bar?.vwapStd || 0, b.price * 0.0025, tickSize * 2);
    const vwapZ = roundN((b.price - vw) / vStd, 2);
    const ballThresh = Math.max(1, b.causalThresholdCny || effectiveBallThresholdCny);
    const normRatio = clamp(b.amountCny / ballThresh, 1.0, 6.0);
    const sizeWeight = roundN((Math.sqrt(normRatio) - 1) / (Math.sqrt(6) - 1), 3);
    const causalDevVa = getCausalDevVaAtSlot(b.minuteIdx);
    const vaAnchors = {
      vah: anchors?.vp20?.vah ?? anchors?.priorVah ?? causalDevVa?.vah ?? null,
      val: anchors?.vp20?.val ?? anchors?.priorVal ?? causalDevVa?.val ?? null,
      poc: anchors?.vp20?.poc ?? anchors?.priorPoc ?? causalDevVa?.pocPrice ?? null,
    };
    const { zoneContext, zoneContextText } = classifyBallZoneContext(b.price, vaAnchors, decimals, tickSize);
    const archetype = b.side === 'buy' ? 'b_drive' : 's_normal';
    timelineBalls.push({
      id: `tball-${b.minuteIdx}-${idx + 1}`,
      minuteIdx: b.minuteIdx,
      slotIndex: b.minuteIdx,
      slotFloat: b.slotFloat,
      secOfDay: b.secOfDay,
      time: b.time,
      price: b.price,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      side: b.side,
      sideCode: b.sideCode,
      amountCny: b.amountCny,
      volumeHands: b.volumeHands,
      tickCount: b.tickCount,
      purity: b.purity,
      sizeWeight,
      vwapZ,
      archetype,
      archetypeLabel: b.side === 'buy' ? '主动买球 B' : '主动卖球 S',
      archetypeReasonZh: b.side === 'buy' ? '30秒窗口内主动买盘大单聚集' : '30秒窗口内主动卖盘大单聚集',
      zoneContext,
      zoneContextText,
      turningPoint: null,
      turningHint: '',
    });
  }
  const timelineTurns = [];

  let buyBallCount = 0;
  let sellBallCount = 0;
  let buyBallAmountCny = 0;
  let sellBallAmountCny = 0;
  for (const b of timelineBalls) {
    if (b.side === 'buy') { buyBallCount += 1; buyBallAmountCny += b.amountCny; }
    else { sellBallCount += 1; sellBallAmountCny += b.amountCny; }
  }

  return {
    timelineBars,
    activeBars,
    agg15mBars,
    lastActiveSlot,
    timelineBalls,
    timelineTurns,
    effectiveBallThresholdCny,
    sessionProfile,
    trendSegments,
    trendSummary,
    vpStep,
    limitBoardStats: { limitUpBreakSellVol, limitDownLiftBuyVol },
    stats: {
      buyBallCount,
      sellBallCount,
      buyBallAmountCny: Math.round(buyBallAmountCny),
      sellBallAmountCny: Math.round(sellBallAmountCny),
    },
  };
}

function buildTimelineBallsFullResult({
  dayTickGroups,
  cfg,
  quote,
  keyLevels,
  lotSize,
  decimals,
  eps,
  totalTicks,
  totalAuctionTicks,
  totalNeutralTicks,
  afterHoursFilteredTicks,
  explicitConfig,
}) {
  const latestDg = dayTickGroups[dayTickGroups.length - 1];
  const priorDgs = dayTickGroups.slice(Math.max(0, dayTickGroups.length - 6), dayTickGroups.length - 1);

  // 若输入包含前 1..5 日历史，自动抽取因果 30s 桶金额池与因果 ret5dPct
  let priorDaysBuckets = Array.isArray(cfg.timelinePriorDays30sBuckets) ? cfg.timelinePriorDays30sBuckets : null;
  if (!priorDaysBuckets && priorDgs.length > 0) {
    priorDaysBuckets = priorDgs.map(dg => collect30sTumblingBuckets(dg.barTicks, {
      bucketSec: cfg.timelineBallBucketSec,
      minPurity: cfg.timelineBallMinPurity,
      lotSize,
      tickSize: cfg.tickSize,
      decimals,
      limitUp: dg.meta.limitUp,
      limitDown: dg.meta.limitDown,
    }).map(b => b.amountCny));
  }

  let causalRet5d = cfg.priorContext?.ret5dPct ?? keyLevels?.ret5dPct ?? quote?.ret5dPct ?? null;
  if (causalRet5d == null && priorDgs.length >= 2) {
    const firstPrior = priorDgs[0];
    const lastPrior = priorDgs[priorDgs.length - 1];
    const baseP = firstPrior.meta.preClose ?? firstPrior.barTicks[0]?.price;
    const endP = lastPrior.barTicks[lastPrior.barTicks.length - 1]?.price;
    if (Number.isFinite(baseP) && baseP > 0 && Number.isFinite(endP) && endP > 0) {
      causalRet5d = round2(((endP - baseP) / baseP) * 100);
    }
  }

  const anchors = {
    vp20: cfg.priorContext?.vp20 || keyLevels?.vp20 || null,
    priorVal: keyLevels?.priorVal ?? null,
    priorVah: keyLevels?.priorVah ?? null,
    priorPoc: keyLevels?.priorPoc ?? null,
    prevLow: keyLevels?.prevLow ?? null,
    prevHigh: keyLevels?.prevHigh ?? null,
    ret5dPct: causalRet5d,
  };

  let sessionIsFinal = latestDg.meta.isFinal;
  if (cfg.lastBarForming === true) sessionIsFinal = false;
  else if (cfg.lastBarForming === false) sessionIsFinal = true;

  const built = buildTimelineBallsAnalysis(latestDg.barTicks, {
    tradeDate: latestDg.tradeDate,
    preClose: latestDg.meta.preClose ?? quote?.preClose ?? keyLevels?.prevClose ?? null,
    limitUp: latestDg.meta.limitUp,
    limitDown: latestDg.meta.limitDown,
    tickSize: cfg.tickSize,
    lotSize,
    isFinal: sessionIsFinal,
    priorDaysBuckets,
    anchors,
    config: cfg,
    code: quote?.code || '',
  });

  const bars = built.activeBars;
  const latestBar = bars[bars.length - 1];
  const dayOpen = bars[0]?.open ?? latestBar.open;
  let dayHigh = -Infinity;
  let dayLow = Infinity;
  let dayBuyVolume = 0;
  let daySellVolume = 0;
  let dayNeutralVolume = 0;
  let dayTotalAmountCny = 0;
  let dayNetAmountCny = 0;
  for (const b of bars) {
    if (b.high > dayHigh) dayHigh = b.high;
    if (b.low < dayLow) dayLow = b.low;
    dayBuyVolume += b.buyVolume;
    daySellVolume += b.sellVolume;
    dayNeutralVolume += b.neutralVolume;
    dayTotalAmountCny += b.totalAmountCny;
    dayNetAmountCny += b.netAmountCny;
  }

  const preClose = latestDg.meta.preClose ?? (Number.isFinite(Number(quote?.preClose ?? keyLevels?.prevClose)) ? Number(quote?.preClose ?? keyLevels?.prevClose) : null);
  const changePct = preClose && preClose > 0 ? round2(((latestBar.close - preClose) / preClose) * 100) : null;
  const sessionBreaks = [{
    sessionIndex: 0,
    tradeDate: latestDg.tradeDate,
    shortDate: latestDg.shortDate,
    startBarIndex: 0,
    endBarIndex: Math.max(0, bars.length - 1),
    barCount: bars.length,
    preClose,
    open: dayOpen,
    high: roundN(dayHigh, decimals),
    low: roundN(dayLow, decimals),
    close: latestBar.close,
    closePrice: latestBar.close,
    changePct,
    gapPct: null,
    isExDividend: false,
    totalVolume: dayBuyVolume + daySellVolume + dayNeutralVolume,
    buyVolume: dayBuyVolume,
    sellVolume: daySellVolume,
    totalAmountCny: round2(dayTotalAmountCny),
    netAmountCny: round2(dayNetAmountCny),
    cumDeltaDaily: latestBar.cumDeltaDaily,
    cvdHands: latestBar.cumDeltaDaily,
    sweepCount: 0,
    largePrintCount: built.timelineBalls.length,
    limitUp: latestDg.meta.limitUp,
    limitDown: latestDg.meta.limitDown,
    openingRange: null,
    auction: { openPrice: null, openVolumeHands: 0, tickCount: latestDg.auctionTicks.length, ticks: latestDg.auctionTicks },
    granularity: latestDg.meta.granularity,
    directionFidelity: latestDg.meta.directionFidelity,
    isFinal: sessionIsFinal,
    dataMode: latestDg.meta.dataMode,
    isIncomplete: false,
  }];

  const referenceLevels = buildReferenceLevels(
    keyLevels,
    latestDg.meta,
    null,
    built.sessionProfile,
    dayHigh,
    dayLow,
    decimals,
    null,
  );
  const limitBoard = {
    limitUp: latestDg.meta.limitUp,
    limitDown: latestDg.meta.limitDown,
    hasLimitUpTouch: bars.some(b => b.hasLimitUpTouch),
    hasLimitDownTouch: bars.some(b => b.hasLimitDownTouch),
    hasLimitUpBreak: bars.some(b => b.isLimitUpBreak),
    limitUpBreakSellVol: built.limitBoardStats?.limitUpBreakSellVol || 0,
    limitDownLiftBuyVol: built.limitBoardStats?.limitDownLiftBuyVol || 0,
    lockedBarIndices: bars.filter(b => b.isLimitLocked).map(b => b.index),
  };

  // 同时检测当日连续扫单供雷达与 Bookmap-Lite 复用
  const sessTicksWithBar = latestDg.barTicks.map(t => ({
    tick: t,
    barIndex: Math.min(bars.length - 1, secToTimelineSlot(t.secOfDay)),
  }));
  const resolvedSweepCfg = resolveSweepConfig(cfg, explicitConfig);
  const { sweeps, effectiveFloorCny: effectiveSweepFloorCny } = detectContinuousSweeps({
    sessionTicksWithBar: sessTicksWithBar,
    sessionIndex: 0,
    tradeDate: latestDg.tradeDate,
    shortDate: latestDg.shortDate,
    tickSize: cfg.tickSize,
    lotSize,
    limitUp: latestDg.meta.limitUp,
    limitDown: latestDg.meta.limitDown,
    priorBaseline: null,
    coldStartFloorCny: built.effectiveBallThresholdCny,
    priorLevels: { prevHigh: keyLevels?.prevHigh ?? null, prevLow: keyLevels?.prevLow ?? null, priorVah: keyLevels?.priorVah ?? null, priorVal: keyLevels?.priorVal ?? null },
    config: resolvedSweepCfg,
  });
  sessionBreaks[0].sweepCount = sweeps.length;

  const costStructure = built.sessionProfile
    ? buildCostStructureFromProfile(built.sessionProfile, latestBar.close, dayTotalAmountCny, built.vpStep, decimals, lotSize)
    : null;

  // Web Base P0-4：分时球 decision 锚定 15m 等效聚合柱并剔除死 40% 失衡权重，彻底告别 4 分钟噪波误判！
  const decisionBars = built.agg15mBars && built.agg15mBars.length > 0 ? built.agg15mBars : bars;
  const decision = buildDecisionLayer({
    allBars: decisionBars,
    latestDayBars: decisionBars,
    stackedZones: [],
    absorptionZones: [],
    sessionProfile: built.sessionProfile,
    dailyProfiles: [built.sessionProfile],
    sessionBreaks,
    referenceLevels,
    opportunities: [],
    limitBoard,
    medianBarRange: Math.max(cfg.tickSize * 4, (dayHigh - dayLow) * 0.12),
    priceStep: built.vpStep,
    tickSize: cfg.tickSize,
    decimals,
    eps,
    decisionWeights: resolveDecisionWeights(cfg),
    hasImbalanceData: false,
    profitRatio: costStructure?.profitRatioPct ?? null,
  });

  const hasBottomAbsorption = false;
  const displayTrendBadge = reconcileDisplayTrendBadge({
    decision,
    trendSummary: built.trendSummary,
    latestBar,
    dayChangePct: changePct,
    cumDeltaDaily: latestBar.cumDeltaDaily,
    sessionCount: 1,
    hasBottomAbsorption,
    limitBoard,
  });

  const planContext = {
    meta: { tickSize: cfg.tickSize, priceStep: built.vpStep, medianBarRange: roundN(Math.max(cfg.tickSize * 4, (dayHigh - dayLow) * 0.08), decimals), lotSize },
    bars,
    stackedZones: [],
    absorptionZones: [],
    referenceLevels,
    decision,
    costStructure,
  };
  const rankedKeyLevels = buildRankedKeyLevels(planContext, costStructure);
  const structurePlan = null;
  const valueAreaCue = computeValueAreaCue({
    latestBar,
    profile: anchors.vp20 || built.sessionProfile,
    sessionCount: anchors.vp20 ? 20 : 1,
    balls: built.timelineBalls,
    decimals,
  });

  const ballResonanceType = b => (b.side === 'buy' ? 'breakout_sweep' : 'normal');
  const largePrints = built.timelineBalls
    .slice()
    .reverse()
    .map((b, idx) => ({
      id: `lp-tb-${idx + 1}`,
      time: b.time,
      tradeDate: latestDg.tradeDate,
      shortDate: latestDg.shortDate,
      side: b.sideCode,
      direction: b.side,
      price: b.price,
      vwapPrice: b.price,
      volumeHands: b.volumeHands,
      amountCny: b.amountCny,
      volMultiple: roundN(b.amountCny / Math.max(1, built.effectiveBallThresholdCny), 1),
      archetype: b.archetype,
      resonanceTag: b.archetypeLabel,
      resonanceType: ballResonanceType(b),
      barIndex: b.minuteIdx,
      sessionIndex: 0,
      barLabel: slotToTimeLabel(b.minuteIdx),
    }));

  const absorptionWallCount = 0;
  const trappedWallCount = 0;
  const signalSummary = {
    barCount: bars.length,
    totalBars: bars.length,
    absorptionCount: absorptionWallCount,
    deltaDivCount: 0,
    divergenceCount: 0,
    cvdDivBullCount: 0,
    cvdDivBearCount: 0,
    bullDivCount: 0,
    bearDivCount: 0,
    largePrintCount: built.timelineBalls.length,
    largePrintDisplayCount: largePrints.length,
    sweepCount: sweeps.length,
    buySweepCount: sweeps.filter(s => s.side === 1).length,
    sellSweepCount: sweeps.filter(s => s.side === -1).length,
    exhaustionSweepCount: sweeps.filter(s => s.sweepTag === 'exhaustion_sweep').length,
    absorptionWallCount,
    trappedWallCount,
    opportunityCount: built.timelineTurns.length,
    timelineBallCount: built.timelineBalls.length,
    timelineTurnCount: built.timelineTurns.length,
  };

  return {
    ok: true,
    emptyReason: null,
    meta: {
      engineVersion: 'web-base-1.0',
      resolution: 'ticks',
      code: String(quote?.code || ''),
      symbol: String(quote?.symbol || ''),
      name: String(quote?.name || ''),
      tradeDate: latestDg.tradeDate,
      marketTime: String(quote?.marketTime || ''),
      dataMode: latestDg.meta.dataMode,
      granularity: latestDg.meta.granularity,
      directionFidelity: latestDg.meta.directionFidelity,
      hasInferredDirection: latestDg.meta.directionFidelity !== 'exchange-side',
      sessionIncomplete: false,
      sessionCount: 1,
      cvdMode: cfg.cvdMode,
      chartMode: 'timeline_balls',
      periodMinutes: 1,
      rangeTicks: cfg.rangeTicks,
      effectiveRangeTicks: cfg.rangeTicks,
      volumeThresholdHands: null,
      tickSize: cfg.tickSize,
      lotSize,
      priceStep: built.vpStep,
      stepMode: 'auto',
      imbalanceMode: cfg.imbalanceMode,
      imbalanceRatio: cfg.imbalanceRatio,
      minImbVolume: 20,
      stackCount: cfg.stackCount,
      zoneInvalidationMode: cfg.zoneInvalidationMode,
      effectiveBigOrderThresholdCny: built.effectiveBallThresholdCny,
      effectiveBallThresholdCny: built.effectiveBallThresholdCny,
      bigOrderBubbleCount: built.timelineBalls.length,
      trendPreset: '15m',
      sweepPreset: resolvedSweepCfg.preset,
      effectiveSweepFloorCny,
      sweepCount: sweeps.length,
      largePrintCount: built.timelineBalls.length,
      totalTicks,
      continuousTicks: latestDg.barTicks.length,
      auctionTicks: totalAuctionTicks,
      neutralTicks: totalNeutralTicks,
      afterHoursFilteredTicks,
      barCount: bars.length,
      lastActiveSlot: built.lastActiveSlot,
      isSessionComplete: sessionIsFinal,
    },
    auction: sessionBreaks[0].auction,
    sessionBreaks,
    dailyProfiles: [built.sessionProfile],
    sessionProfile: built.sessionProfile,
    compositeProfile: null,
    mergedProfile: built.sessionProfile,
    timelineBars: built.timelineBars,
    timelineBalls: built.timelineBalls,
    bigOrderBalls: built.timelineBalls,
    timelineTurns: built.timelineTurns,
    timelineMeta: {
      totalSlots: 241,
      lastActiveSlot: built.lastActiveSlot,
      effectiveBallThresholdCny: built.effectiveBallThresholdCny,
      bucketSec: cfg.timelineBallBucketSec,
      minPurity: cfg.timelineBallMinPurity,
      ...built.stats,
    },
    valueAreaCue,
    vwap: {
      latest: latestBar.vwap,
      std: latestBar.vwapStd,
      upper1: latestBar.vwapUpper1,
      lower1: latestBar.vwapLower1,
    },
    limitBoard,
    referenceLevels,
    bars,
    stackedZones: [],
    absorptionZones: [],
    excludedAbsorptionZones: [],
    signals: [],
    opportunities: [],
    featuredSetups: [],
    setups: [],
    bigOrderBubbles: built.timelineBalls.map(b => ({
      id: b.id,
      barIndex: b.minuteIdx,
      sessionIndex: 0,
      tradeDate: latestDg.tradeDate,
      shortDate: latestDg.shortDate,
      barLabel: slotToTimeLabel(b.minuteIdx),
      time: b.time,
      endTime: b.time,
      price: b.price,
      vwapPrice: b.price,
      side: b.sideCode,
      direction: b.side,
      amountCny: b.amountCny,
      volumeHands: b.volumeHands,
      tickCount: b.tickCount,
      sizeWeight: b.sizeWeight,
      archetype: b.archetype,
      archetypeLabel: b.archetypeLabel,
      resonanceType: ballResonanceType(b),
      resonanceLabel: b.archetypeLabel,
      priorityScore: b.amountCny,
    })),
    trendSegments: built.trendSegments,
    trendSummary: built.trendSummary,
    displayTrendBadge,
    sweeps,
    largePrints,
    signalSummary,
    costStructure,
    rankedKeyLevels,
    structurePlan,
    chartAnnotations: structurePlan?.annotations || [],
    decision,
    summary: {
      latestBar,
      latestPrice: latestBar.close,
      preClose,
      changePct,
      dayRangePosition: decision.dayRangePosition,
      profitRatio: decision.profitRatio,
      isLimitUpBreak: limitBoard.hasLimitUpBreak,
      topBullQuality: null,
      dayVolume: sessionBreaks[0].totalVolume,
      dayBuyVolume,
      daySellVolume,
      dayNeutralVolume,
      cumDelta: latestBar.cumDeltaDaily,
      cumDeltaContinuous: latestBar.cumDeltaContinuous,
      cumDeltaToVolRatio: latestBar.cumDeltaToVolRatio,
      cumNetAmountDaily: latestBar.cumNetAmountDaily,
      cumNetAmountContinuous: latestBar.cumNetAmountContinuous,
      activeSupportZones: [],
      activeResistanceZones: [],
      activeAbsorptionZones: [],
      confirmedBullSetups: [],
      confirmedBearSetups: [],
      formingSetups: [],
      topSignal: built.timelineTurns[built.timelineTurns.length - 1] || null,
      marketBias: decision.regime.tone,
      biasLabel: decision.regime.label,
      biasTone: decision.regime.tone,
      regime: decision.regime.code,
      regimeLabel: decision.regime.label,
      direction: decision.direction,
      strengthScore: decision.strengthScore,
      takeaway: decision.playbook.stance,
      nearestSupport: decision.nearestSupport,
      nearestResistance: decision.nearestResistance,
      multiDayContext: null,
      playbook: decision.playbook,
      vwapRelation: latestBar.close >= latestBar.vwap ? '位于日内VWAP上方' : '位于日内VWAP下方',
      masterGateSummary: null,
      valueAreaCue,
    },
  };
}

function buildCostStructureFromProfile(vp, currentPrice, totalAmountCny, priceStep, decimals, lotSize = 100, explicitWeightedCost = null) {
  if (!vp || !Array.isArray(vp.buckets) || !vp.buckets.length || vp.totalVolume <= 0) return null;
  const close = Number(currentPrice);
  const step = Math.max(1e-6, Number(priceStep) || 0.01);
  const eps = step * 0.5;
  let pvSum = 0;
  let profitVol = 0;
  let trappedVol = 0;
  let nearVol = 0;
  let vaAsk = 0;
  let vaBid = 0;
  let estAmtCny = 0;

  for (const bk of vp.buckets) {
    pvSum += bk.price * bk.totalVol;
    estAmtCny += bk.price * bk.totalVol * lotSize;
    if (bk.inValueArea) {
      vaAsk += bk.askVol;
      vaBid += bk.bidVol;
    }
    if (bk.price < close - eps) profitVol += bk.totalVol;
    else if (bk.price > close + eps) trappedVol += bk.totalVol;
    else { profitVol += bk.totalVol * 0.5; trappedVol += bk.totalVol * 0.5; }
    if (Math.abs(bk.price - close) <= step + 1e-6) nearVol += bk.totalVol;
  }

  const weightedCost = Number.isFinite(Number(explicitWeightedCost)) && Number(explicitWeightedCost) > 0
    ? roundN(Number(explicitWeightedCost), decimals)
    : roundN(pvSum / vp.totalVolume, decimals);
  const profitRatioPct = roundN((profitVol / vp.totalVolume) * 100, 1);
  const trappedRatioPct = roundN(Math.max(0, 100 - profitRatioPct), 1);
  const nearPriceRatioPct = roundN((nearVol / vp.totalVolume) * 100, 1);
  const vaBuyRatio = vaAsk + vaBid > 0 ? roundN(vaAsk / (vaAsk + vaBid), 4) : 0.5;
  const vaBuyRatioPct = roundN(vaBuyRatio * 100, 1);
  const costDeviationPct = weightedCost > 0 ? round2(((close - weightedCost) / weightedCost) * 100) : 0;
  const concentration70Pct = weightedCost > 0 ? round2(((vp.vah - vp.val) / weightedCost) * 100) : 0;

  let chipRegime;
  if (trappedRatioPct >= 60 && close < weightedCost) {
    chipRegime = {
      code: 'high_distribution',
      label: '高位套牢承压',
      tone: 'bear',
      summary: `上方套牢盘 ${trappedRatioPct.toFixed(1)}%，现价位于加权成本 ${fmtPrice(weightedCost, decimals)} 下方，反弹留意筹码峰压制。`,
    };
  } else if (profitRatioPct >= 65 && close >= weightedCost && vaBuyRatioPct >= 50) {
    chipRegime = {
      code: 'profit_trend',
      label: '获利盘顺势推进',
      tone: 'bull',
      summary: `短线获利盘 ${profitRatioPct.toFixed(1)}%，现价站稳加权成本 ${fmtPrice(weightedCost, decimals)} 上方且筹码区主买占优。`,
    };
  } else if (concentration70Pct <= 5.5 && Math.abs(costDeviationPct) <= 1.8 && vaBuyRatioPct >= 52) {
    chipRegime = {
      code: 'low_accumulation',
      label: '低位筹码锁定',
      tone: 'bull',
      summary: `70%筹码高度集中（${concentration70Pct.toFixed(1)}%），主买占比 ${vaBuyRatioPct.toFixed(1)}%，关注放量突破方向。`,
    };
  } else {
    chipRegime = {
      code: 'cost_tug',
      label: '成本密集博弈',
      tone: 'neutral',
      summary: `获利盘 ${profitRatioPct.toFixed(1)}% 与套牢盘 ${trappedRatioPct.toFixed(1)}% 贴近均衡，围绕成本 ${fmtPrice(weightedCost, decimals)} 博弈。`,
    };
  }

  return {
    scope: 'window',
    currentPrice: close,
    totalVolume: vp.totalVolume,
    totalAmountCny: Math.round(totalAmountCny > 0 ? totalAmountCny : estAmtCny),
    weightedCost,
    weightedAvgCost: weightedCost,
    windowPoc: vp.pocPrice,
    windowVpoc: vp.pocPrice,
    vah: vp.vah,
    val: vp.val,
    windowVah: vp.vah,
    windowVal: vp.val,
    vaBuyRatio,
    vaBuyRatioPct,
    profitRatioPct,
    trappedRatioPct,
    nearPriceRatioPct,
    costDeviationPct,
    concentration70Pct,
    chipRegime,
    summary: chipRegime.summary,
    buckets: vp.buckets,
  };
}

// ============================================================================
// Web Base 算法 #4：20日宏观服务端原语客户端水合引擎 analyzeOrderFlowMacro (< 4 ms)
// 对齐标准 OrderFlowMacroBundle 压缩协议（27元组柱/4元组VP/8元组大单簇/扫单超集）
// ============================================================================
export function analyzeOrderFlowMacro(rawInput, opts = {}) {
  // 兼容两种签名：analyzeOrderFlowMacro(macroBundle, config) 与 analyzeOrderFlowMacro({ macroData, config, quote, keyLevels })
  let bundle;
  let configIn = opts;
  let quoteOverride = null;
  let keyLevelsOverride = null;
  if (rawInput && typeof rawInput === 'object' && rawInput.macroData && typeof rawInput.macroData === 'object') {
    bundle = rawInput.macroData;
    configIn = rawInput.config || opts || {};
    quoteOverride = rawInput.quote || null;
    keyLevelsOverride = rawInput.keyLevels || null;
  } else if (rawInput && typeof rawInput === 'object' && rawInput.data && Array.isArray(rawInput.data.macroBars)) {
    bundle = rawInput.data;
    configIn = opts?.config || opts || {};
    quoteOverride = opts?.quote || null;
    keyLevelsOverride = opts?.keyLevels || null;
  } else {
    bundle = rawInput;
    configIn = opts?.config || opts || {};
    quoteOverride = opts?.quote || null;
    keyLevelsOverride = opts?.keyLevels || null;
  }

  const cfg = { ...DEFAULT_ORDERFLOW_CONFIG, ...(configIn || {}) };
  const rawPeriod = parsePeriodMinutes(configIn?.periodMinutes ?? cfg.periodMinutes ?? 15);
  const periodMinutes = rawPeriod >= 60 ? 60 : rawPeriod >= 30 ? 30 : 15;
  const rollupGroupSize = periodMinutes === 60 ? 4 : periodMinutes === 30 ? 2 : 1;

  const tickSize = Number.isFinite(Number(bundle?.tickSize)) && Number(bundle.tickSize) > 0
    ? Number(bundle.tickSize)
    : (Number.isFinite(Number(cfg.tickSize)) && Number(cfg.tickSize) > 0 ? Number(cfg.tickSize) : 0.01);
  const lotSize = Number.isFinite(Number(bundle?.lotSize)) && Number(bundle.lotSize) > 0 ? Number(bundle.lotSize) : 100;
  const priceScale = Number.isFinite(Number(bundle?.priceScale)) && Number(bundle.priceScale) > 1
    ? Number(bundle.priceScale)
    : (tickSize <= 0.001 ? 1000 : 100);
  const decimals = priceDecimals(tickSize);
  const eps = tickSize * 0.25;

  const quote = {
    code: String(quoteOverride?.code || bundle?.code || ''),
    symbol: String(quoteOverride?.symbol || bundle?.symbol || ''),
    name: String(quoteOverride?.name || bundle?.name || ''),
    tradeDate: String(quoteOverride?.tradeDate || bundle?.tradeDate || ''),
    marketTime: String(quoteOverride?.marketTime || bundle?.marketTime || ''),
    dataMode: String(quoteOverride?.dataMode || bundle?.dataMode || 'closed-final'),
    granularity: String(quoteOverride?.granularity || bundle?.granularity || 'tick-l1-3s'),
    directionFidelity: String(quoteOverride?.directionFidelity || bundle?.directionFidelity || 'exchange-side'),
    preClose: bundle?.preClose ?? quoteOverride?.preClose ?? null,
    open: bundle?.open ?? quoteOverride?.open ?? null,
    limitUp: bundle?.limitUp ?? quoteOverride?.limitUp ?? null,
    limitDown: bundle?.limitDown ?? quoteOverride?.limitDown ?? null,
    tickSize,
    lotSize,
    isFinal: bundle?.dataMode !== 'live',
  };
  const keyLevels = keyLevelsOverride || bundle?.keyLevels || null;

  const rawMacroBars = Array.isArray(bundle?.macroBars) ? bundle.macroBars : [];
  if (!bundle || rawMacroBars.length === 0) {
    const empty = emptyResult('no_ticks', { ...cfg, periodMinutes }, quote, keyLevels, decimals, Number(bundle?.afterHoursFiltered) || 0);
    empty.meta.resolution = 'macro';
    return empty;
  }

  const ledgersRaw = Array.isArray(bundle.dailyLedgers) ? bundle.dailyLedgers : [];
  const sessionsRaw = Array.isArray(bundle.sessions) ? bundle.sessions : [];
  const ledgerBySess = new Map();
  for (let i = 0; i < ledgersRaw.length; i += 1) {
    const ld = ledgersRaw[i];
    ledgerBySess.set(Number.isInteger(ld.sessionIdx) ? ld.sessionIdx : i, ld);
  }

  // 1) 解包 15m 原语柱（兼容 27 元组 ORDERFLOW_MACRO_BAR_SCHEMA 与对象形式）
  const bars15m = new Array(rawMacroBars.length);
  for (let i = 0; i < rawMacroBars.length; i += 1) {
    const row = rawMacroBars[i];
    let b;
    if (Array.isArray(row)) {
      const limitFlags = Number(row[26]) || 0;
      const sIdx = Number(row[0]) || 0;
      const ld = ledgerBySess.get(sIdx) || sessionsRaw[sIdx] || {};
      b = {
        sessionIndex: sIdx,
        barIdxInSession: Number(row[1]) || 0,
        tradeDate: String(ld.tradeDate || bundle.tradeDate || ''),
        startSec: Number(row[2]) || SEC_MORNING_OPEN,
        endSec: Number(row[3]) || SEC_MORNING_OPEN + 900,
        open: roundN(Number(row[4]), decimals),
        high: roundN(Number(row[5]), decimals),
        low: roundN(Number(row[6]), decimals),
        close: roundN(Number(row[7]), decimals),
        volume: Math.max(0, Number(row[8]) || 0),
        buyVolume: Math.max(0, Number(row[9]) || 0),
        sellVolume: Math.max(0, Number(row[10]) || 0),
        neutralVolume: Math.max(0, Number(row[11]) || 0),
        delta: Number(row[12]) || 0,
        maxDelta: Number(row[13]) || 0,
        minDelta: Number(row[14]) || 0,
        cumDeltaDaily: Number(row[15]) || 0,
        cumDeltaContinuous: Number(row[16]) || 0,
        totalAmountCny: Number(row[17]) || 0,
        askAmountCny: Number(row[18]) || 0,
        bidAmountCny: Number(row[19]) || 0,
        netAmountCny: Number(row[20]) || 0,
        pocPrice: roundN(Number(row[21]), decimals),
        pocVolume: Number(row[22]) || 0,
        vwap: roundN(Number(row[23]), decimals + 1),
        vwapStd: roundN(Number(row[24]), decimals + 1),
        tickCount: Number(row[25]) || 0,
        hasLimitUpTouch: (limitFlags & 1) !== 0,
        hasLimitDownTouch: (limitFlags & 2) !== 0,
        isClosingWindow: (limitFlags & 4) !== 0,
        isFinal: (limitFlags & 8) !== 0,
      };
    } else {
      const sIdx = Number(row.sessionIdx ?? row.sessionIndex ?? 0);
      const ld = ledgerBySess.get(sIdx) || sessionsRaw[sIdx] || {};
      b = {
        sessionIndex: sIdx,
        barIdxInSession: Number(row.barIdxInSession ?? row.barIndexInSession ?? 0),
        tradeDate: String(row.tradeDate || ld.tradeDate || bundle.tradeDate || ''),
        startSec: Number(row.startSec) || SEC_MORNING_OPEN,
        endSec: Number(row.endSec) || SEC_MORNING_OPEN + 900,
        open: roundN(Number(row.open ?? row.o), decimals),
        high: roundN(Number(row.high ?? row.h), decimals),
        low: roundN(Number(row.low ?? row.l), decimals),
        close: roundN(Number(row.close ?? row.c), decimals),
        volume: Math.max(0, Number(row.volume ?? row.vol) || 0),
        buyVolume: Math.max(0, Number(row.buyVolume ?? row.buyVol) || 0),
        sellVolume: Math.max(0, Number(row.sellVolume ?? row.sellVol) || 0),
        neutralVolume: Math.max(0, Number(row.neutralVolume ?? row.neutralVol) || 0),
        delta: Number(row.delta) || 0,
        maxDelta: Number(row.maxDelta) || 0,
        minDelta: Number(row.minDelta) || 0,
        cumDeltaDaily: Number(row.cumDeltaDaily) || 0,
        cumDeltaContinuous: Number(row.cumDeltaContinuous) || 0,
        totalAmountCny: Number(row.totalAmountCny) || 0,
        askAmountCny: Number(row.askAmountCny) || 0,
        bidAmountCny: Number(row.bidAmountCny) || 0,
        netAmountCny: Number(row.netAmountCny) || 0,
        pocPrice: roundN(Number(row.pocPrice ?? row.close ?? row.c), decimals),
        pocVolume: Number(row.pocVolume) || 0,
        vwap: roundN(Number(row.vwap ?? row.close ?? row.c), decimals + 1),
        vwapStd: roundN(Number(row.vwapStd) || 0, decimals + 1),
        tickCount: Number(row.tickCount) || 0,
        hasLimitUpTouch: Boolean(row.hasLimitUpTouch),
        hasLimitDownTouch: Boolean(row.hasLimitDownTouch),
        isClosingWindow: Boolean(row.isClosingWindow),
        isFinal: row.isFinal !== false,
      };
    }
    bars15m[i] = b;
  }

  // 2) 无损向上聚合 15m -> 30m / 60m（严格同日同半场，并维护 bar15mToBarIdx 精确索引映射）
  const bars = [];
  const bar15mToBarIdx = new Int32Array(bars15m.length);
  const useContCvd = cfg.cvdMode === 'continuous';
  let contCumDelta = 0;
  let contCumVol = 0;
  let contCumNetAmt = 0;
  let dayCumDelta = 0;
  let dayCumVol = 0;
  let dayCumNetAmt = 0;
  let curSessForCvd = -1;

  const finalizeRolledGroup = (group) => {
    const first = group[0];
    const last = group[group.length - 1];
    const sIdx = first.sessionIndex;
    const isNewSess = sIdx !== curSessForCvd;
    if (isNewSess) {
      curSessForCvd = sIdx;
      dayCumDelta = 0;
      dayCumVol = 0;
      dayCumNetAmt = 0;
    }

    const cvdOpenDaily = dayCumDelta;
    const cvdOpenCont = contCumDelta;
    let cvdHighDaily = dayCumDelta;
    let cvdLowDaily = dayCumDelta;
    let cvdHighCont = contCumDelta;
    let cvdLowCont = contCumDelta;

    let high = -Infinity;
    let low = Infinity;
    let volume = 0;
    let buyVolume = 0;
    let sellVolume = 0;
    let neutralVolume = 0;
    let delta = 0;
    let maxDelta = 0;
    let minDelta = 0;
    let totalAmountCny = 0;
    let askAmountCny = 0;
    let bidAmountCny = 0;
    let netAmountCny = 0;
    let tickCount = 0;
    let bestPocPrice = first.pocPrice;
    let bestPocVol = -1;
    let hasLimitUpTouch = false;
    let hasLimitDownTouch = false;
    let isClosingWindow = false;
    let runningGroupDelta = 0;

    for (let k = 0; k < group.length; k += 1) {
      const g = group[k];
      if (g.high > high) high = g.high;
      if (g.low < low) low = g.low;
      volume += g.volume;
      buyVolume += g.buyVolume;
      sellVolume += g.sellVolume;
      neutralVolume += g.neutralVolume;
      const gHiD = runningGroupDelta + Math.max(g.maxDelta, g.delta, 0);
      const gLoD = runningGroupDelta + Math.min(g.minDelta, g.delta, 0);
      if (gHiD > maxDelta) maxDelta = gHiD;
      if (gLoD < minDelta) minDelta = gLoD;
      runningGroupDelta += g.delta;
      delta += g.delta;
      dayCumDelta += g.delta;
      contCumDelta += g.delta;
      if (dayCumDelta > cvdHighDaily) cvdHighDaily = dayCumDelta;
      if (dayCumDelta < cvdLowDaily) cvdLowDaily = dayCumDelta;
      if (contCumDelta > cvdHighCont) cvdHighCont = contCumDelta;
      if (contCumDelta < cvdLowCont) cvdLowCont = contCumDelta;
      dayCumVol += g.volume;
      contCumVol += g.volume;
      totalAmountCny += g.totalAmountCny;
      askAmountCny += g.askAmountCny;
      bidAmountCny += g.bidAmountCny;
      netAmountCny += g.netAmountCny;
      dayCumNetAmt += g.netAmountCny;
      contCumNetAmt += g.netAmountCny;
      tickCount += g.tickCount;
      if (g.pocVolume >= bestPocVol) {
        bestPocVol = g.pocVolume;
        bestPocPrice = g.pocPrice;
      }
      if (g.hasLimitUpTouch) hasLimitUpTouch = true;
      if (g.hasLimitDownTouch) hasLimitDownTouch = true;
      if (g.isClosingWindow) isClosingWindow = true;
    }

    const open = first.open;
    const close = last.close;
    const barSpan = roundN(high - low, decimals);
    const isDoji = Math.abs(close - open) < Math.max(tickSize * 0.5, barSpan * 0.08);
    const vw = last.vwap;
    const vStd = last.vwapStd || 0;
    const ld = ledgerBySess.get(sIdx);
    const td = first.tradeDate || ld?.tradeDate || '';
    const sd = shortDateOf(td);
    const barIdx = bars.length;
    const prevSameDay = !isNewSess && barIdx > 0 ? bars[barIdx - 1] : null;
    const pocMigration = !prevSameDay
      ? 'flat'
      : (bestPocPrice > prevSameDay.pocPrice + eps ? 'up' : bestPocPrice < prevSameDay.pocPrice - eps ? 'down' : 'flat');

    bars.push({
      index: barIdx,
      sessionIndex: sIdx,
      tradeDate: td,
      shortDate: sd,
      barIndexInSession: isNewSess ? 0 : (prevSameDay.barIndexInSession + 1),
      isSessionFirstBar: isNewSess,
      isSessionLastBar: false,
      isDayStart: isNewSess,
      label: formatSecToTime(first.startSec, false),
      session: first.startSec >= SEC_AFTERNOON_OPEN ? 'afternoon' : 'morning',
      startTime: formatSecToTime(first.startSec, true),
      endTime: formatSecToTime(last.endSec, true),
      startSec: first.startSec,
      endSec: last.endSec,
      lastTickSec: last.endSec,
      tickCount,
      open,
      high: roundN(high, decimals),
      low: roundN(low, decimals),
      close,
      range: barSpan,
      isBull: !isDoji && close > open,
      isBear: !isDoji && close < open,
      isDoji,
      volume,
      buyVolume,
      sellVolume,
      neutralVolume,
      totalAmountCny: round2(totalAmountCny),
      askAmountCny: round2(askAmountCny),
      bidAmountCny: round2(bidAmountCny),
      netAmountCny: round2(netAmountCny),
      netCapitalFlowCny: round2(netAmountCny),
      cumNetAmountDaily: round2(dayCumNetAmt),
      cumCapitalFlowDailyCny: round2(dayCumNetAmt),
      cumNetAmountContinuous: round2(contCumNetAmt),
      cumCapitalFlowContinuousCny: round2(contCumNetAmt),
      volMa5: null,
      volMa10: null,
      priceMa5: null,
      priceMa10: null,
      delta,
      deltaRatio: volume > 0 ? roundN(delta / volume, 4) : 0,
      maxDelta,
      minDelta,
      cvdOpenDaily,
      cvdHighDaily,
      cvdLowDaily,
      cumDeltaDaily: dayCumDelta,
      cvdOpenContinuous: cvdOpenCont,
      cvdHighContinuous: cvdHighCont,
      cvdLowContinuous: cvdLowCont,
      cumDeltaContinuous: contCumDelta,
      cvdOpen: useContCvd ? cvdOpenCont : cvdOpenDaily,
      cvdHigh: useContCvd ? cvdHighCont : cvdHighDaily,
      cvdLow: useContCvd ? cvdLowCont : cvdLowDaily,
      cumDelta: useContCvd ? contCumDelta : dayCumDelta,
      cumVolume: useContCvd ? contCumVol : dayCumVol,
      cumVolumeDaily: dayCumVol,
      cumDeltaToVolRatio: dayCumVol > 0 ? roundN(dayCumDelta / dayCumVol, 4) : 0,
      pocPrice: bestPocPrice,
      pocVolume: bestPocVol,
      pocMigration,
      vwap: vw,
      vwapStd: vStd,
      vwapUpper1: roundN(vw + vStd, decimals),
      vwapLower1: roundN(vw - vStd, decimals),
      hasLimitUpTouch,
      hasLimitDownTouch,
      isLimitUpBreak: Boolean(hasLimitUpTouch && ld?.limitUp != null && close < Number(ld.limitUp) - tickSize * 0.5),
      isLimitLocked: Boolean(
        (hasLimitUpTouch && (ld?.limitUp == null || close >= Number(ld.limitUp) - tickSize * 0.5))
        || (hasLimitDownTouch && (ld?.limitDown == null || close <= Number(ld.limitDown) + tickSize * 0.5))
      ),
      isClosingWindow,
      isFinal: last.isFinal,
      directionFidelity: ld?.directionFidelity || quote.directionFidelity,
      inferredVolRatio: ld?.directionFidelity === 'tick-rule-inferred' ? 1 : 0,
      granularity: ld?.granularity || quote.granularity,
      levels: [],
      buyImbalanceCount: 0,
      sellImbalanceCount: 0,
      hasStackedBuy: false,
      hasStackedSell: false,
      signalIds: [],
      trendRegime: 'neutral',
      trendScore: 0,
      trendFlip: null,
      trendRunBars: 1,
    });
    return barIdx;
  };

  if (rollupGroupSize === 1) {
    for (let i = 0; i < bars15m.length; i += 1) {
      bar15mToBarIdx[i] = finalizeRolledGroup([bars15m[i]]);
    }
  } else {
    let i = 0;
    while (i < bars15m.length) {
      const b0 = bars15m[i];
      const half0 = b0.startSec >= SEC_AFTERNOON_OPEN ? 1 : 0;
      const baseSec = half0 === 0 ? SEC_MORNING_OPEN : SEC_AFTERNOON_OPEN;
      const slot0 = Math.floor(Math.max(0, b0.startSec - baseSec) / (periodMinutes * 60));
      const group = [b0];
      const idxs = [i];
      let j = i + 1;
      while (j < bars15m.length && group.length < rollupGroupSize) {
        const bj = bars15m[j];
        const halfJ = bj.startSec >= SEC_AFTERNOON_OPEN ? 1 : 0;
        if (bj.sessionIndex !== b0.sessionIndex || halfJ !== half0) break;
        const slotJ = Math.floor(Math.max(0, bj.startSec - baseSec) / (periodMinutes * 60));
        if (slotJ !== slot0) break;
        group.push(bj);
        idxs.push(j);
        j += 1;
      }
      const newIdx = finalizeRolledGroup(group);
      for (const origI of idxs) bar15mToBarIdx[origI] = newIdx;
      i = j;
    }
  }

  // 标记每日尾柱 + 计算滚动 MA5 / MA10
  {
    let volSum5 = 0;
    let volSum10 = 0;
    let prSum5 = 0;
    let prSum10 = 0;
    for (let i = 0; i < bars.length; i += 1) {
      if (i === bars.length - 1 || bars[i + 1].sessionIndex !== bars[i].sessionIndex) {
        bars[i].isSessionLastBar = true;
      }
      volSum5 += bars[i].volume;
      volSum10 += bars[i].volume;
      prSum5 += bars[i].close;
      prSum10 += bars[i].close;
      if (i >= 5) { volSum5 -= bars[i - 5].volume; prSum5 -= bars[i - 5].close; }
      if (i >= 10) { volSum10 -= bars[i - 10].volume; prSum10 -= bars[i - 10].close; }
      bars[i].volMa5 = Math.round(volSum5 / Math.min(5, i + 1));
      bars[i].volMa10 = Math.round(volSum10 / Math.min(10, i + 1));
      bars[i].priceMa5 = roundN(prSum5 / Math.min(5, i + 1), decimals);
      bars[i].priceMa10 = roundN(prSum10 / Math.min(10, i + 1), decimals);
    }
  }

  // 3) 重建 sessionBreaks & dailyProfiles（精确对齐聚合后的 startBarIndex / endBarIndex）
  const barRangeBySess = new Map();
  for (let i = 0; i < bars.length; i += 1) {
    const sIdx = bars[i].sessionIndex;
    let rg = barRangeBySess.get(sIdx);
    if (!rg) { rg = { start: i, end: i }; barRangeBySess.set(sIdx, rg); }
    else rg.end = i;
  }
  const sessionBreaks = [];
  const dailyProfiles = [];
  const sortedSessKeys = Array.from(barRangeBySess.keys()).sort((a, b) => a - b);
  for (let k = 0; k < sortedSessKeys.length; k += 1) {
    const sIdx = sortedSessKeys[k];
    const rg = barRangeBySess.get(sIdx);
    const ld = ledgerBySess.get(sIdx) || {};
    const firstB = bars[rg.start];
    const lastB = bars[rg.end];
    let hi = -Infinity;
    let lo = Infinity;
    let totVol = 0;
    let buyVol = 0;
    let sellVol = 0;
    let totAmt = 0;
    let netAmt = 0;
    for (let bi = rg.start; bi <= rg.end; bi += 1) {
      if (bars[bi].high > hi) hi = bars[bi].high;
      if (bars[bi].low < lo) lo = bars[bi].low;
      totVol += bars[bi].volume;
      buyVol += bars[bi].buyVolume;
      sellVol += bars[bi].sellVolume;
      totAmt += bars[bi].totalAmountCny;
      netAmt += bars[bi].netAmountCny;
    }
    const td = String(ld.tradeDate || firstB.tradeDate || '');
    const sd = shortDateOf(td);
    const dayClose = ld.close ?? lastB.close;
    const dayPreClose = ld.preClose ?? (k > 0 ? sessionBreaks[k - 1].close : null);
    const changePct = ld.changePct != null
      ? round2(Number(ld.changePct))
      : (dayPreClose > 0 ? round2(((dayClose - dayPreClose) / dayPreClose) * 100) : null);

    sessionBreaks.push({
      sessionIndex: sIdx,
      tradeDate: td,
      shortDate: sd,
      startBarIndex: rg.start,
      endBarIndex: rg.end,
      barCount: rg.end - rg.start + 1,
      preClose: dayPreClose,
      open: ld.open ?? firstB.open,
      high: ld.high ?? roundN(hi, decimals),
      low: ld.low ?? roundN(lo, decimals),
      close: dayClose,
      closePrice: dayClose,
      changePct,
      gapPct: ld.gapPct ?? null,
      isExDividend: Boolean(ld.isExDividend),
      forwardFactor: Number.isFinite(Number(ld.forwardFactor)) ? Number(ld.forwardFactor) : 1,
      totalVolume: ld.volume ?? totVol,
      buyVolume: ld.buyVolume ?? buyVol,
      sellVolume: ld.sellVolume ?? sellVol,
      totalAmountCny: round2(ld.totalAmountCny ?? totAmt),
      netAmountCny: round2(ld.netAmountCny ?? netAmt),
      cumDeltaDaily: ld.delta ?? lastB.cumDeltaDaily,
      cvdHands: ld.delta ?? lastB.cumDeltaDaily,
      sweepCount: 0,
      largePrintCount: 0,
      limitUp: ld.limitUp ?? null,
      limitDown: ld.limitDown ?? null,
      openingRange: (ld.openingRangeHigh != null && ld.openingRangeLow != null)
        ? { high: ld.openingRangeHigh, low: ld.openingRangeLow }
        : null,
      auction: { openPrice: ld.auctionOpenPrice ?? null, openVolumeHands: ld.auctionOpenHands ?? 0, tickCount: 0, ticks: [] },
      granularity: ld.granularity || quote.granularity,
      directionFidelity: ld.directionFidelity || quote.directionFidelity,
      isFinal: ld.isFinal !== false,
      dataMode: ld.dataMode || 'closed-final',
      isIncomplete: Boolean(ld.isIncomplete),
    });

    dailyProfiles.push(ld.sessionPoc != null ? {
      tradeDate: td,
      shortDate: sd,
      pocPrice: ld.sessionPoc,
      vah: ld.sessionVah ?? ld.high ?? roundN(hi, decimals),
      val: ld.sessionVal ?? ld.low ?? roundN(lo, decimals),
      buckets: [],
    } : null);
  }

  // 4) 水合服务端 20日精确前复权 Split Volume Profile（4元组 [price, askVol, bidVol, neutralVol] 或对象）
  const rawCp = bundle.compositeProfile || null;
  const priceStep = Number.isFinite(Number(rawCp?.bucketStep)) && Number(rawCp.bucketStep) > 0
    ? Number(rawCp.bucketStep)
    : tickSize;
  let compositeProfile = null;
  if (rawCp && Array.isArray(rawCp.buckets) && rawCp.buckets.length > 0) {
    const vah = Number(rawCp.vah);
    const val = Number(rawCp.val);
    const pocPrice = Number(rawCp.pocPrice);
    let maxVol = Math.max(1, Number(rawCp.maxBucketVol) || 0);
    let totalVol = 0;
    const parsedBuckets = [];
    for (let i = 0; i < rawCp.buckets.length; i += 1) {
      const row = rawCp.buckets[i];
      let p;
      let askVol;
      let bidVol;
      let neutralVol;
      if (Array.isArray(row)) {
        p = roundN(Number(row[0]), decimals);
        askVol = Math.max(0, Number(row[1]) || 0);
        bidVol = Math.max(0, Number(row[2]) || 0);
        neutralVol = Math.max(0, Number(row[3]) || 0);
      } else {
        p = roundN(Number(row.price), decimals);
        askVol = Math.max(0, Number(row.askVol) || 0);
        bidVol = Math.max(0, Number(row.bidVol) || 0);
        neutralVol = Math.max(0, Number(row.neutralVol) || 0);
      }
      const tv = askVol + bidVol + neutralVol;
      if (tv <= 0 || !Number.isFinite(p)) continue;
      totalVol += tv;
      if (tv > maxVol) maxVol = tv;
      parsedBuckets.push({ price: p, askVol, bidVol, neutralVol, totalVol: tv });
    }
    parsedBuckets.sort((a, b) => a.price - b.price);
    let bestPocIdx = 0;
    let bestPocDist = Infinity;
    for (let i = 0; i < parsedBuckets.length; i += 1) {
      const d = Number.isFinite(pocPrice) ? Math.abs(parsedBuckets[i].price - pocPrice) : Infinity;
      if (d < bestPocDist) { bestPocDist = d; bestPocIdx = i; }
    }
    const buckets = parsedBuckets.map((bk, idx) => ({
      ...bk,
      bucketIdx: priceToBucketIndex(bk.price, priceStep),
      volNorm: roundN(bk.totalVol / maxVol, 4),
      buyRatio: roundN(bk.askVol / Math.max(1, bk.askVol + bk.bidVol), 4),
      inValueArea: Number.isFinite(val) && Number.isFinite(vah) ? (bk.price >= val - priceStep * 0.5 && bk.price <= vah + priceStep * 0.5) : false,
      isVpoc: idx === bestPocIdx,
    }));
    compositeProfile = {
      pocPrice: Number.isFinite(pocPrice) ? roundN(pocPrice, decimals) : buckets[bestPocIdx]?.price ?? null,
      pocVolume: Number(rawCp.pocVolume) || buckets[bestPocIdx]?.totalVol || 0,
      vah: Number.isFinite(vah) ? roundN(vah, decimals) : buckets[buckets.length - 1]?.price ?? null,
      val: Number.isFinite(val) ? roundN(val, decimals) : buckets[0]?.price ?? null,
      weightedCost: Number.isFinite(Number(rawCp.weightedCost)) ? roundN(Number(rawCp.weightedCost), decimals) : null,
      maxBucketVol: maxVol,
      totalVolume: Number(rawCp.totalVolume) || totalVol,
      totalBuyVolume: Number(rawCp.totalBuyVolume) || buckets.reduce((s, b) => s + b.askVol, 0),
      totalSellVolume: Number(rawCp.totalSellVolume) || buckets.reduce((s, b) => s + b.bidVol, 0),
      totalNeutralVolume: Number(rawCp.totalNeutralVolume) || buckets.reduce((s, b) => s + b.neutralVol, 0),
      valueAreaPct: Number(rawCp.valueAreaPct) || 0.70,
      bucketStep: priceStep,
      buckets,
      levels: buckets,
    };
  }

  // 5) 严格因果订单流趋势段变色（100% 复用共享 computeOrderFlowTrendRegimes！）
  const resolvedTrendCfg = resolveTrendConfig({ ...cfg, periodMinutes }, configIn);
  const { barStates: trendBarStates, trendSegments, trendSummary } = computeOrderFlowTrendRegimes(bars, {
    priceStep,
    tickSize,
    sessionCount: sessionBreaks.length,
    config: resolvedTrendCfg,
  });
  for (let i = 0; i < bars.length; i += 1) {
    const st = trendBarStates[i];
    if (st) {
      bars[i].trendRegime = st.trendRegime;
      bars[i].trendScore = st.trendScore;
      bars[i].trendFlip = st.trendFlip;
      bars[i].rawTrendFlip = st.rawTrendFlip;
      bars[i].suppressFlipPill = Boolean(st.suppressFlipPill);
      bars[i].trendRunBars = st.trendRunBars;
    }
  }

  // 6) 客户端零请求筛选大单簇（支持 bigOrderThresholdCny = 'auto' | 定额）
  const rawClusters = Array.isArray(bundle.bigOrderClusters) ? bundle.bigOrderClusters : [];
  const parsedClusters = [];
  for (let i = 0; i < rawClusters.length; i += 1) {
    const c = rawClusters[i];
    let sIdx;
    let barIdx15m;
    let secOfDay;
    let price;
    let hands;
    let amountCny;
    let sideCode;
    let tickCount;
    if (Array.isArray(c)) {
      sIdx = Number(c[0]) || 0;
      barIdx15m = Number(c[1]) || 0;
      secOfDay = Number(c[2]) || SEC_MORNING_OPEN;
      price = roundN(Number(c[3]) / priceScale, decimals);
      hands = Math.max(0, Number(c[4]) || 0);
      amountCny = Math.round(Number(c[5]) || 0);
      sideCode = Number(c[6]) === -1 ? -1 : 1;
      tickCount = Math.max(1, Number(c[7]) || 1);
    } else {
      sIdx = Number(c.sessionIdx ?? c.sessionIndex ?? 0);
      barIdx15m = Number(c.barIdx15m ?? c.barIndex ?? 0);
      secOfDay = Number(c.secOfDay) || SEC_MORNING_OPEN;
      price = roundN(Number(c.price != null ? c.price : (Number(c.priceInt) / priceScale)), decimals);
      hands = Math.max(0, Number(c.hands ?? c.volumeHands) || 0);
      amountCny = Math.round(Number(c.amountCny) || 0);
      sideCode = (c.sideCode === -1 || c.side === -1 || c.side === 'sell') ? -1 : 1;
      tickCount = Math.max(1, Number(c.tickCount) || 1);
    }
    if (!Number.isFinite(price) || price <= 0 || amountCny <= 0) continue;
    const mappedBarIdx = barIdx15m >= 0 && barIdx15m < bar15mToBarIdx.length
      ? bar15mToBarIdx[barIdx15m]
      : Math.max(0, Math.min(bars.length - 1, barIdx15m));
    parsedClusters.push({ sIdx, barIndex: mappedBarIdx, secOfDay, price, hands, amountCny, sideCode, tickCount });
  }

  const explicitBigThresh = Number(cfg.bigOrderThresholdCny);
  let effectiveBigOrderThresholdCny;
  if (Number.isFinite(explicitBigThresh) && explicitBigThresh > 0) {
    effectiveBigOrderThresholdCny = Math.round(explicitBigThresh);
  } else {
    const p95 = Number(bundle.bigOrderClusterStats?.p95AmountCny) || 0;
    const amts = parsedClusters.map(c => c.amountCny).sort((a, b) => a - b);
    const fallbackP90 = amts.length ? quantile(amts, 0.85) : 300_000;
    effectiveBigOrderThresholdCny = snapDownBigOrderTier(clamp(Math.max(p95, fallbackP90), 100_000, 100_000_000));
  }

  // Web Base P0-C：为 20日宏观大单气泡施加严格价位区间护栏（严禁在 20日低点标高位撞墙 / 20日高点标底部承接！）
  const macroSessBounds = new Map();
  let macroWinHi = -Infinity;
  let macroWinLo = Infinity;
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i];
    if (b.high > macroWinHi) macroWinHi = b.high;
    if (b.low < macroWinLo) macroWinLo = b.low;
    let sb = macroSessBounds.get(b.sessionIndex);
    if (!sb) { sb = { hi: -Infinity, lo: Infinity }; macroSessBounds.set(b.sessionIndex, sb); }
    if (b.high > sb.hi) sb.hi = b.high;
    if (b.low < sb.lo) sb.lo = b.low;
  }
  const macroWinSpan = macroWinHi - macroWinLo;

  const bigOrderBubbles = [];
  const lpCountBySess = new Map();
  for (let i = 0; i < parsedClusters.length; i += 1) {
    const cl = parsedClusters[i];
    if (cl.amountCny < effectiveBigOrderThresholdCny) continue;
    const bar = bars[cl.barIndex];
    if (!bar) continue;
    const sb = macroSessBounds.get(bar.sessionIndex);
    const sSpan = sb ? (sb.hi - sb.lo) : 0;
    const sessPos = sSpan > eps ? clamp((cl.price - sb.lo) / sSpan, 0, 1) : 0.5;
    const winPos = macroWinSpan > eps ? clamp((cl.price - macroWinLo) / macroWinSpan, 0, 1) : 0.5;
    const vStd = Math.max(bar.vwapStd || 0, cl.price * 0.002, priceStep * 2);
    const inUpperZone = (!Number.isFinite(bar.vwap) || cl.price >= bar.vwap - 0.3 * vStd)
      && sessPos >= 0.30
      && (sessionBreaks.length <= 1 || winPos >= 0.30)
      && (compositeProfile?.val == null || cl.price >= compositeProfile.val - priceStep);
    const inLowerZone = (!Number.isFinite(bar.vwap) || cl.price <= bar.vwap + 0.3 * vStd)
      && sessPos <= 0.70
      && (sessionBreaks.length <= 1 || winPos <= 0.70)
      && (compositeProfile?.vah == null || cl.price <= compositeProfile.vah + priceStep);

    let resonanceType = 'normal';
    let resonanceLabel = cl.sideCode === 1 ? '大单主买' : '大单主卖';
    if (cl.sideCode === 1) {
      if (inUpperZone && (bar.isBear || bar.close < cl.price - priceStep + eps)) {
        resonanceType = 'trapped_wall';
        resonanceLabel = '大单撞墙被吸';
      } else if (bar.deltaRatio >= 0.15 && bar.isBull) {
        resonanceType = 'breakout_sweep';
        resonanceLabel = '大单吃货';
      }
    } else if (inLowerZone && (bar.isBull || bar.close > cl.price + priceStep - eps)) {
      resonanceType = 'absorb_support';
      resonanceLabel = '大单砸盘承接';
    } else if (bar.deltaRatio <= -0.15 && bar.isBear) {
      resonanceType = 'sell_breakdown';
      resonanceLabel = '大单砸盘破位';
    }
    const ratioToThresh = cl.amountCny / Math.max(1, effectiveBigOrderThresholdCny);
    const sizeWeight = roundN(clamp(Math.sqrt(Math.max(0, Math.min(ratioToThresh, 12) - 1) / 11), 0, 1), 3);
    const isTrapOrAbsorb = resonanceType === 'trapped_wall' || resonanceType === 'absorb_support';
    bigOrderBubbles.push({
      id: `mbub-${cl.barIndex}-${i + 1}`,
      barIndex: cl.barIndex,
      sessionIndex: cl.sIdx,
      tradeDate: bar.tradeDate,
      shortDate: bar.shortDate,
      barLabel: bar.label,
      time: formatSecToTime(cl.secOfDay, true),
      endTime: formatSecToTime(cl.secOfDay, true),
      price: cl.price,
      vwapPrice: cl.price,
      side: cl.sideCode,
      direction: cl.sideCode === 1 ? 'buy' : 'sell',
      amountCny: cl.amountCny,
      volumeHands: cl.hands,
      tickCount: cl.tickCount,
      sizeWeight,
      resonanceType,
      resonanceLabel,
      isResonant: resonanceType !== 'normal',
      priorityScore: Math.round(cl.amountCny * (isTrapOrAbsorb ? 2.4 : resonanceType !== 'normal' ? 1.5 : 1.0)),
    });
    lpCountBySess.set(cl.sIdx, (lpCountBySess.get(cl.sIdx) || 0) + 1);
  }
  bigOrderBubbles.sort((a, b) => (a.barIndex - b.barIndex) || (b.amountCny - a.amountCny));

  const largePrints = bigOrderBubbles
    .slice()
    .sort((a, b) => (b.barIndex - a.barIndex) || String(b.time).localeCompare(String(a.time)) || (b.amountCny - a.amountCny))
    .slice(0, 150)
    .map((b, idx) => ({
      id: `mlp-${b.barIndex}-${idx + 1}`,
      time: b.time,
      tradeDate: b.tradeDate,
      shortDate: b.shortDate,
      side: b.side,
      direction: b.direction,
      price: b.price,
      vwapPrice: b.vwapPrice,
      volumeHands: b.volumeHands,
      amountCny: b.amountCny,
      volMultiple: roundN(b.amountCny / Math.max(1, effectiveBigOrderThresholdCny), 1),
      resonanceTag: b.resonanceLabel,
      resonanceType: b.resonanceType,
      barIndex: b.barIndex,
      sessionIndex: b.sessionIndex,
      barLabel: b.barLabel,
    }));

  // 7) 客户端零请求筛选连续扫单超集（兼容 #137 精确 23 元组 sweepCandidateSchema 与对象行，按 sweepPreset 筛选）
  const resolvedSweepCfg = resolveSweepConfig(cfg, configIn);
  const isStrictPreset = resolvedSweepCfg.preset === 'institutional_strict';
  const rawSweeps = Array.isArray(bundle.sweepCandidates) ? bundle.sweepCandidates : [];
  const sweeps = [];
  const swCountBySess = new Map();
  for (let i = 0; i < rawSweeps.length; i += 1) {
    const rawSw = rawSweeps[i];
    if (!rawSw) continue;
    let sw;
    if (Array.isArray(rawSw)) {
      // #137 sweepCandidateSchema (23):
      // [sessionIdx, barIdx15m, secOfDay, durationMs, side, levelsSwept, startPrice, endPrice, moveBps,
      //  priorRangeFrac, purity, progressRatio, volumeHands, amountCny, deltaHands, vwap, vwapStd, vwapZ,
      //  prevRunHigh, prevRunLow, activeFloorCny, strictFloorCny, passesStrict (1|0)]
      const sIdx = Number(rawSw[0]) || 0;
      sw = {
        sessionIdx: sIdx,
        barIdx15m: Number(rawSw[1]) || 0,
        tradeDate: String(ledgerBySess.get(sIdx)?.tradeDate || sessionsRaw[sIdx]?.tradeDate || ''),
        secOfDay: Number(rawSw[2]) || 0,
        durationMs: Number(rawSw[3]) || 0,
        side: Number(rawSw[4]) === -1 ? -1 : 1,
        levelsSwept: Number(rawSw[5]) || 0,
        startPrice: Number(rawSw[6]) || 0,
        endPrice: Number(rawSw[7]) || 0,
        moveBps: Number(rawSw[8]) || 0,
        priorRangeFrac: Number(rawSw[9]) || 0,
        purity: Number(rawSw[10]) || 0,
        progressRatio: Number(rawSw[11]) || 0,
        volumeHands: Number(rawSw[12]) || 0,
        amountCny: Number(rawSw[13]) || 0,
        deltaHands: Number(rawSw[14]) || 0,
        vwap: Number(rawSw[15]) || 0,
        vwapStd: Number(rawSw[16]) || 0,
        vwapZ: Number(rawSw[17]) || 0,
        prevRunHigh: rawSw[18] == null ? null : Number(rawSw[18]),
        prevRunLow: rawSw[19] == null ? null : Number(rawSw[19]),
        activeFloorCny: Number(rawSw[20]) || 0,
        strictFloorCny: Number(rawSw[21]) || 0,
        passesStrict: Number(rawSw[22]) === 1 || rawSw[22] === true,
      };
    } else {
      sw = rawSw;
    }
    if (isStrictPreset && (sw.passesStrict === false || sw.passesStrict === 0)) continue;
    if ((sw.levelsSwept ?? sw.levelCount ?? 0) < resolvedSweepCfg.minLevels) continue;
    if (Math.abs(sw.moveBps || 0) < resolvedSweepCfg.minMoveBps) continue;
    if ((sw.purity || 0) < resolvedSweepCfg.minPurity) continue;
    if ((sw.progressRatio || 0) < resolvedSweepCfg.minProgressRatio) continue;
    if (resolvedSweepCfg.preset === 'fast_burst_10s' && (sw.durationMs || 0) > 10_000) continue;
    const minFloor = isStrictPreset
      ? Math.max(resolvedSweepCfg.minAbsAmountCny, Number(sw.strictFloorCny) || 0)
      : Math.max(resolvedSweepCfg.minAbsAmountCny, Number(sw.activeFloorCny) || 0);
    if ((sw.amountCny || 0) < minFloor) continue;

    const barIdx15m = Number(sw.barIdx15m ?? sw.barIndex ?? 0);
    const barIndex = barIdx15m >= 0 && barIdx15m < bar15mToBarIdx.length
      ? bar15mToBarIdx[barIdx15m]
      : Math.max(0, Math.min(bars.length - 1, barIdx15m));
    const dir = sw.side === -1 ? -1 : 1;
    const vwapZ = Number(sw.vwapZ) || 0;
    let sweepTag = 'normal_sweep';
    if (dir === 1) {
      if (vwapZ > resolvedSweepCfg.exhaustionVwapStd) sweepTag = 'exhaustion_sweep';
      else if (compositeProfile && sw.startPrice <= compositeProfile.vah + eps && sw.endPrice > compositeProfile.vah + eps) sweepTag = 'breakout_sweep';
      else if (sw.vwap && sw.startPrice <= sw.vwap + eps && sw.endPrice > sw.vwap + eps) sweepTag = 'breakout_sweep';
    } else if (vwapZ < -resolvedSweepCfg.exhaustionVwapStd) {
      sweepTag = 'exhaustion_sweep';
    } else if (vwapZ >= 0.5 || (compositeProfile && Math.abs(sw.startPrice - compositeProfile.vah) / sw.startPrice <= 0.01)) {
      sweepTag = 'resistance_sell_sweep';
    } else if (sw.vwap && sw.startPrice >= sw.vwap - eps && sw.endPrice < sw.vwap - eps) {
      sweepTag = 'support_sell_sweep';
    }

    const sweepLabel = (sweepTag === 'exhaustion_sweep' && dir === -1)
      ? '低位急砸扫单·观察承接'
      : (SWEEP_TAG_LABELS_INTERNAL[sweepTag] || '连续扫单');
    const td = String(sw.tradeDate || bars[barIndex]?.tradeDate || '');
    sweeps.push({
      id: `msw-${td}-${barIndex}-${i + 1}`,
      barIndex,
      sessionIndex: Number(sw.sessionIdx ?? bars[barIndex]?.sessionIndex ?? 0),
      tradeDate: td,
      shortDate: shortDateOf(td),
      time: formatSecToTime(sw.secOfDay || 0, true),
      secOfDay: sw.secOfDay || 0,
      side: dir,
      direction: dir === 1 ? 'buy' : 'sell',
      levelCount: sw.levelsSwept ?? sw.levelCount ?? 4,
      startPrice: roundN(sw.startPrice, decimals),
      endPrice: roundN(sw.endPrice, decimals),
      moveBps: roundN(sw.moveBps, 1),
      volumeHands: sw.volumeHands || 0,
      amountCny: Math.round(sw.amountCny || 0),
      deltaHands: sw.deltaHands || 0,
      purity: roundN(sw.purity, 3),
      durationMs: sw.durationMs || 0,
      sweepTag,
      sweepLabel,
      isExhaustionWarning: sweepTag === 'exhaustion_sweep' && dir === 1,
      effectiveFloorCny: minFloor,
    });
    const sKey = Number(sw.sessionIdx ?? bars[barIndex]?.sessionIndex ?? 0);
    swCountBySess.set(sKey, (swCountBySess.get(sKey) || 0) + 1);
  }
  const cappedSweeps = sweeps.length > 120 ? sweeps.slice(sweeps.length - 120) : sweeps;

  for (const sb of sessionBreaks) {
    sb.sweepCount = swCountBySess.get(sb.sessionIndex) || 0;
    sb.largePrintCount = lpCountBySess.get(sb.sessionIndex) || 0;
  }

  // 8) 筹码成本结构 + 20日价值区诚实提示 + 星级关键位 + T+1 结构计划 + Decision Layer
  const latestBreak = sessionBreaks[sessionBreaks.length - 1];
  const latestDayBars = bars.slice(latestBreak.startBarIndex, latestBreak.endBarIndex + 1);
  const latestBar = latestDayBars[latestDayBars.length - 1];
  const totalWindowAmount = sessionBreaks.reduce((s, sb) => s + (sb.totalAmountCny || 0), 0);
  const costStructure = compositeProfile
    ? buildCostStructureFromProfile(compositeProfile, latestBar.close, totalWindowAmount, priceStep, decimals, lotSize, compositeProfile.weightedCost)
    : null;
  const priorBreak = sessionBreaks.length >= 2 ? sessionBreaks[sessionBreaks.length - 2] : null;
  const priorProf = dailyProfiles.length >= 2 ? dailyProfiles[dailyProfiles.length - 2] : null;
  const referenceLevels = buildReferenceLevels(
    keyLevels,
    { preClose: latestBreak.preClose, open: latestBreak.open, limitUp: latestBreak.limitUp, limitDown: latestBreak.limitDown },
    latestBreak.openingRange,
    compositeProfile,
    latestBreak.high,
    latestBreak.low,
    decimals,
    priorBreak ? {
      high: priorBreak.high,
      low: priorBreak.low,
      close: priorBreak.close,
      vah: priorProf?.vah ?? null,
      val: priorProf?.val ?? null,
      pocPrice: priorProf?.pocPrice ?? null,
    } : null,
  );
  const limitBoard = {
    limitUp: latestBreak.limitUp,
    limitDown: latestBreak.limitDown,
    hasLimitUpTouch: latestDayBars.some(b => b.hasLimitUpTouch),
    hasLimitDownTouch: latestDayBars.some(b => b.hasLimitDownTouch),
    hasLimitUpBreak: latestDayBars.some(b => b.isLimitUpBreak),
    limitUpBreakSellVol: ledgerBySess.get(latestBreak.sessionIndex)?.limitUpBreakSellVol || 0,
    limitDownLiftBuyVol: ledgerBySess.get(latestBreak.sessionIndex)?.limitDownLiftBuyVol || 0,
    lockedBarIndices: bars.filter(b => b.isLimitLocked).map(b => b.index),
  };
  const medRange = medianOf(latestDayBars.map(b => b.range).filter(r => r > 0)) || priceStep * 4;
  const decision = buildDecisionLayer({
    allBars: bars,
    latestDayBars,
    stackedZones: [],
    absorptionZones: [],
    sessionProfile: compositeProfile,
    dailyProfiles,
    sessionBreaks,
    referenceLevels,
    opportunities: [],
    limitBoard,
    medianBarRange: medRange,
    priceStep,
    tickSize,
    decimals,
    eps,
    decisionWeights: resolveDecisionWeights(cfg),
    hasImbalanceData: false,
    profitRatio: costStructure?.profitRatioPct ?? null,
  });

  const displayTrendBadge = reconcileDisplayTrendBadge({
    decision,
    trendSummary,
    latestBar,
    dayChangePct: latestBreak.changePct,
    cumDeltaDaily: latestBar.cumDeltaDaily,
    sessionCount: sessionBreaks.length,
    hasBottomAbsorption: bigOrderBubbles.some(b => b.sessionIndex === latestBreak.sessionIndex && b.resonanceType === 'absorb_support'),
    limitBoard,
  });

  const valueAreaCue = computeValueAreaCue({
    latestBar,
    profile: compositeProfile,
    sessionCount: sessionBreaks.length,
    balls: bigOrderBubbles.filter(b => b.sessionIndex === latestBreak.sessionIndex),
    decimals,
  });

  const planContext = {
    meta: { tickSize, priceStep, medianBarRange: roundN(medRange, decimals), lotSize },
    bars,
    stackedZones: [],
    absorptionZones: [],
    referenceLevels,
    decision,
    costStructure,
  };
  const rankedKeyLevels = buildRankedKeyLevels(planContext, costStructure);
  const structurePlan = null;
  const chartAnnotations = structurePlan?.annotations || [];

  const signalSummary = {
    barCount: bars.length,
    totalBars: bars.length,
    absorptionCount: 0,
    deltaDivCount: 0,
    divergenceCount: 0,
    cvdDivBullCount: 0,
    cvdDivBearCount: 0,
    bullDivCount: 0,
    bearDivCount: 0,
    largePrintCount: bigOrderBubbles.length,
    largePrintDisplayCount: largePrints.length,
    sweepCount: cappedSweeps.length,
    buySweepCount: cappedSweeps.filter(s => s.side === 1).length,
    sellSweepCount: cappedSweeps.filter(s => s.side === -1).length,
    exhaustionSweepCount: cappedSweeps.filter(s => s.sweepTag === 'exhaustion_sweep').length,
    absorptionWallCount: bigOrderBubbles.filter(b => b.resonanceType === 'absorb_support').length,
    trappedWallCount: bigOrderBubbles.filter(b => b.resonanceType === 'trapped_wall').length,
    opportunityCount: 0,
  };

  return {
    ok: true,
    emptyReason: null,
    meta: {
      engineVersion: 'web-base-1.0',
      resolution: 'macro',
      macroSchema: bundle.macroSchema || 'kpj-orderflow-macro-v1',
      macroPeriodMinutes: Number(bundle.macroPeriodMinutes) || 15,
      code: quote.code,
      symbol: quote.symbol,
      name: quote.name,
      tradeDate: latestBreak.tradeDate,
      marketTime: quote.marketTime,
      dataMode: latestBreak.dataMode,
      granularity: latestBreak.granularity,
      directionFidelity: latestBreak.directionFidelity,
      hasInferredDirection: sessionBreaks.some(sb => sb.directionFidelity !== 'exchange-side'),
      sessionIncomplete: latestBreak.isIncomplete,
      sessionCount: sessionBreaks.length,
      days: Number(bundle.days) || sessionBreaks.length,
      isExDivAdjusted: Boolean(bundle.isExDivAdjusted),
      exDivDates: Array.isArray(bundle.exDivDates) ? bundle.exDivDates.map(String) : [],
      cvdMode: cfg.cvdMode,
      chartMode: 'time',
      periodMinutes,
      svpScope: configIn?.svpScope || 'merged',
      tickSize,
      lotSize,
      priceStep,
      stepMode: 'auto',
      effectiveBigOrderThresholdCny,
      bigOrderBubbleCount: bigOrderBubbles.length,
      trendPreset: resolvedTrendCfg.preset,
      sweepPreset: resolvedSweepCfg.preset,
      sweepCount: cappedSweeps.length,
      largePrintCount: bigOrderBubbles.length,
      totalTicks: Number(bundle.totalTicks) || 0,
      afterHoursFilteredTicks: Number(bundle.afterHoursFiltered) || 0,
      medianBarRange: roundN(medRange, decimals),
      barCount: bars.length,
      isSessionComplete: latestBreak.isFinal,
    },
    auction: latestBreak.auction,
    sessionBreaks,
    dailyProfiles,
    sessionProfile: compositeProfile,
    compositeProfile,
    mergedProfile: compositeProfile,
    timelineBars: [],
    timelineBalls: [],
    timelineTurns: [],
    timelineMeta: null,
    valueAreaCue,
    vwap: {
      latest: latestBar.vwap,
      std: latestBar.vwapStd,
      upper1: latestBar.vwapUpper1,
      lower1: latestBar.vwapLower1,
    },
    limitBoard,
    referenceLevels,
    bars,
    stackedZones: [],
    absorptionZones: [],
    excludedAbsorptionZones: [],
    signals: [],
    opportunities: [],
    featuredSetups: [],
    setups: [],
    bigOrderBubbles,
    trendSegments,
    trendSummary,
    displayTrendBadge,
    sweeps: cappedSweeps,
    largePrints,
    signalSummary,
    costStructure,
    rankedKeyLevels,
    structurePlan,
    chartAnnotations,
    decision,
    summary: {
      latestBar,
      latestPrice: latestBar.close,
      preClose: latestBreak.preClose,
      changePct: latestBreak.changePct,
      dayRangePosition: decision.dayRangePosition,
      profitRatio: decision.profitRatio,
      isLimitUpBreak: limitBoard.hasLimitUpBreak,
      topBullQuality: null,
      dayVolume: latestBreak.totalVolume,
      dayBuyVolume: latestBreak.buyVolume,
      daySellVolume: latestBreak.sellVolume,
      dayNeutralVolume: Math.max(0, latestBreak.totalVolume - latestBreak.buyVolume - latestBreak.sellVolume),
      cumDelta: latestBar.cumDeltaDaily,
      cumDeltaContinuous: latestBar.cumDeltaContinuous,
      cumDeltaToVolRatio: latestBar.cumDeltaToVolRatio,
      cumNetAmountDaily: latestBar.cumNetAmountDaily,
      cumNetAmountContinuous: latestBar.cumNetAmountContinuous,
      activeSupportZones: [],
      activeResistanceZones: [],
      activeAbsorptionZones: [],
      confirmedBullSetups: [],
      confirmedBearSetups: [],
      formingSetups: [],
      topSignal: null,
      marketBias: decision.regime.tone,
      biasLabel: decision.regime.label,
      biasTone: decision.regime.tone,
      regime: decision.regime.code,
      regimeLabel: decision.regime.label,
      direction: decision.direction,
      strengthScore: decision.strengthScore,
      takeaway: decision.playbook.stance,
      nearestSupport: decision.nearestSupport,
      nearestResistance: decision.nearestResistance,
      multiDayContext: decision.multiDayContext,
      playbook: decision.playbook,
      vwapRelation: latestBar.close >= latestBar.vwap ? '位于VWAP上方' : '位于VWAP下方',
      masterGateSummary: null,
      valueAreaCue,
    },
  };
}
