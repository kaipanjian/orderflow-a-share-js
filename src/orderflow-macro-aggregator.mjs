// 开盘见（KPJ）订单流 Web 基础版宏观多日聚合与除权前复权引擎（纯 ES2020，零外部依赖）
// 核心能力：
//  - 将 1–20 个交易日（可达 ~10 万笔）真实 3 秒逐笔无损压缩为 ~100 KB 宏观元组载荷（15m 柱 + 分色筹码峰 + 大单聚类 + 因果连续扫单）
//  - 自动检测跨日除权缺口（|cur.preClose - prev.close| / prev.close > 0.2%）并执行严格前复权对齐，防止茅台分红等大缺口打歪 20 日分色筹码峰
//  - 严格零未来函数：跨日滚动流动性格尺仅在当日结束后更新，支持任意时刻盘中截断（truncateDayTicksAtCutoff）

export const ORDERFLOW_MACRO_BAR_SCHEMA = Object.freeze([
  'sessionIdx',
  'barIdxInSession',
  'startSec',
  'endSec',
  'open',
  'high',
  'low',
  'close',
  'volume',
  'buyVolume',
  'sellVolume',
  'neutralVolume',
  'delta',
  'maxDelta',
  'minDelta',
  'cumDeltaDaily',
  'cumDeltaContinuous',
  'totalAmountCny',
  'askAmountCny',
  'bidAmountCny',
  'netAmountCny',
  'pocPrice',
  'pocVolume',
  'vwap',
  'vwapStd',
  'tickCount',
  'limitFlags',
]);

export const ORDERFLOW_PROFILE_BUCKET_SCHEMA = Object.freeze([
  'price',
  'askVol',
  'bidVol',
  'neutralVol',
]);

export const ORDERFLOW_BIG_ORDER_CLUSTER_SCHEMA = Object.freeze([
  'sessionIdx',
  'barIdx15m',
  'secOfDay',
  'priceInt',
  'hands',
  'amountCny',
  'sideCode',
  'tickCount',
]);

export const ORDERFLOW_SWEEP_CANDIDATE_SCHEMA = Object.freeze([
  'sessionIdx',
  'barIdx15m',
  'secOfDay',
  'durationMs',
  'side',
  'levelsSwept',
  'startPrice',
  'endPrice',
  'moveBps',
  'priorRangeFrac',
  'purity',
  'progressRatio',
  'volumeHands',
  'amountCny',
  'deltaHands',
  'vwap',
  'vwapStd',
  'vwapZ',
  'prevRunHigh',
  'prevRunLow',
  'activeFloorCny',
  'strictFloorCny',
  'passesStrict',
]);

const SEC_MORNING_OPEN = 9 * 3600 + 30 * 60;
const SEC_MORNING_CLOSE = 11 * 3600 + 30 * 60;
const SEC_AFTERNOON_OPEN = 13 * 3600;
const SEC_OPENING_RANGE_END = SEC_MORNING_OPEN + 15 * 60;
const SEC_CLOSING_WINDOW = 14 * 3600 + 50 * 60;
const SEC_CLOSE_AUCTION = 14 * 3600 + 57 * 60;
const SEC_DAY_CLOSE = 15 * 3600;
const SEC_AFTER_HOURS_CUTOFF = 15 * 3600 + 10;
const SEC_INCOMPLETE_CUTOFF = 14 * 3600 + 30 * 60;
const BAR_PERIOD_SEC = 15 * 60;
const BURST_WINDOW_SEC = 15;
const BURST_MAX_SPAN_SEC = 30;
const MIN_CLUSTER_AMOUNT_CNY = 100_000;
const MAX_CLUSTERS_PER_DAY = 120;
const MAX_CLUSTERS_MERGED = 350;
const MAX_SWEEPS_MERGED = 120;

const SWEEP_WINDOW_SEC = 15;
const SWEEP_MIN_LEVELS = 4;
const SWEEP_MIN_MOVE_BPS = 12;
const SWEEP_MIN_PURITY = 0.80;
const SWEEP_MIN_PROGRESS_RATIO = 0.65;
const SWEEP_COOLDOWN_SEC = 15;
const SWEEP_ACTIVE_MIN_ABS_CNY = 300_000;
const SWEEP_ACTIVE_P95_MULT = 3.5;
const SWEEP_ACTIVE_ADV_BPS = 6;
const SWEEP_ACTIVE_PRIOR_RANGE_FRAC = 0.12;
const SWEEP_STRICT_MIN_ABS_CNY = 500_000;
const SWEEP_STRICT_P95_MULT = 5.0;
const SWEEP_STRICT_ADV_BPS = 10;
const SWEEP_STRICT_PRIOR_RANGE_FRAC = 0.16;
const EX_DIV_GAP_THRESHOLD = 0.002;

const ADAPTIVE_VP_TARGET_MAX = 180;
const ADAPTIVE_VP_STEP_MULTIPLES = Object.freeze([
  1, 2, 3, 4, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50,
  60, 80, 100, 125, 150, 200, 250, 300, 400, 500,
  800, 1000, 1500, 2000, 3000, 5000,
]);

/**
 * Exact 70% Market Profile Value Area from observed session ticks.
 * @param {Array<{ price: number, volumeHands: number }>} ticks
 * @param {number} tickSize
 * @param {number} [valueAreaPct=0.70]
 */
export function computeSessionValueArea(ticks, tickSize = 0.01, valueAreaPct = 0.70) {
  if (!Array.isArray(ticks) || ticks.length === 0) return { poc: null, vah: null, val: null };
  const scale = tickSize <= 0.001 ? 1_000 : 100;
  const volumeByBucket = new Map();
  let totalVolume = 0;
  let weightedPriceSum = 0;
  for (const tick of ticks) {
    if (!Number.isFinite(tick?.price) || tick.price <= 0 || !Number.isFinite(tick?.volumeHands) || tick.volumeHands <= 0) {
      continue;
    }
    const bucket = Math.round(tick.price * scale);
    volumeByBucket.set(bucket, (volumeByBucket.get(bucket) ?? 0) + tick.volumeHands);
    totalVolume += tick.volumeHands;
    weightedPriceSum += bucket * tick.volumeHands;
  }
  if (totalVolume <= 0 || volumeByBucket.size === 0) return { poc: null, vah: null, val: null };

  const buckets = [...volumeByBucket.entries()]
    .map(([key, vol]) => ({ key, vol }))
    .sort((a, b) => a.key - b.key);
  const vwapBucket = weightedPriceSum / totalVolume;

  let pocIdx = 0;
  for (let i = 1; i < buckets.length; i += 1) {
    const cur = buckets[i];
    const best = buckets[pocIdx];
    if (cur.vol > best.vol
      || (cur.vol === best.vol && Math.abs(cur.key - vwapBucket) < Math.abs(best.key - vwapBucket))) {
      pocIdx = i;
    }
  }

  let lo = pocIdx;
  let hi = pocIdx;
  let accVol = buckets[pocIdx].vol;
  const targetVol = totalVolume * valueAreaPct;

  while (accVol < targetVol && (lo > 0 || hi < buckets.length - 1)) {
    const up1 = hi + 1 < buckets.length ? buckets[hi + 1].vol : -1;
    const dn1 = lo - 1 >= 0 ? buckets[lo - 1].vol : -1;
    if (up1 >= dn1 && hi + 1 < buckets.length) {
      hi += 1;
      accVol += buckets[hi].vol;
    } else if (lo - 1 >= 0) {
      lo -= 1;
      accVol += buckets[lo].vol;
    } else {
      break;
    }
  }

  return {
    poc: buckets[pocIdx].key / scale,
    vah: buckets[hi].key / scale,
    val: buckets[lo].key / scale,
  };
}

/**
 * Truncate an intraday tick stream strictly at `cutoffMs` before macro aggregation,
 * guaranteeing zero post-cutoff lookahead leakage across bars, VP, clusters, and sweeps.
 */
function resolveTickSecOfDay(t) {
  if (Number.isFinite(t?.secOfDay)) return t.secOfDay;
  if (typeof t?.time === 'string') {
    const parts = t.time.trim().split(':');
    if (parts.length >= 2) {
      const hh = Number(parts[0]);
      const mm = Number(parts[1]);
      const ss = Number(parts[2] ?? 0);
      if (Number.isFinite(hh) && Number.isFinite(mm) && Number.isFinite(ss)) {
        return hh * 3600 + mm * 60 + ss;
      }
    }
  }
  if (Number.isFinite(t?.timestamp)) {
    const sh = new Date(t.timestamp + 8 * 3600 * 1_000);
    return sh.getUTCHours() * 3600 + sh.getUTCMinutes() * 60 + sh.getUTCSeconds();
  }
  return 0;
}

export function truncateDayTicksAtCutoff(day, cutoffMs) {
  const midnight = Date.parse(`${day.tradeDate}T00:00:00+08:00`);
  const ticks = (day.ticks || []).filter(t => midnight + resolveTickSecOfDay(t) * 1_000 <= cutoffMs);
  let open = null;
  let high = null;
  let low = null;
  let close = null;
  let handsSum = 0;
  for (let i = 0; i < ticks.length; i += 1) {
    const t = ticks[i];
    if (open === null) open = t.price;
    if (high === null || t.price > high) high = t.price;
    if (low === null || t.price < low) low = t.price;
    close = t.price;
    handsSum += t.volumeHands;
  }
  const tickSize = day.tickSize || 0.01;
  const lotSize = day.lotSize || 100;
  const va = computeSessionValueArea(ticks, tickSize);
  return {
    ...day,
    open,
    high,
    low,
    close,
    volumeShares: handsSum * lotSize,
    status: ticks.length > 0 ? 'ok' : 'suspended_empty',
    sessionPoc: va.poc,
    sessionVah: va.vah,
    sessionVal: va.val,
    ticks,
  };
}

export function estimateMacroDaySummaryBytes(summary) {
  const vpBytes = summary.vpPriceInts.byteLength * 4;
  const barBytes = summary.bars15m.length * 224;
  const clusterBytes = summary.clusters.length * 64;
  const sweepBytes = summary.rawSweeps.length * 160;
  return 1_024 + vpBytes + barBytes + clusterBytes + sweepBytes;
}

/**
 * Build a parameter-independent immutable per-day real-tick primitive summary (~18–35 KB/day).
 */
export function buildOrderFlowDayMacroSummary(input) {
  const { day, limitUp = null, limitDown = null } = input;
  const includeAuction = input.includeAuction !== false;
  const tickSize = input.tickSize !== undefined && input.tickSize > 0 ? input.tickSize : (day.tickSize || 0.01);
  const priceScale = tickSize <= 0.001 ? 1_000 : 100;
  const decimals = tickSize <= 0.001 ? 3 : 2;
  const lotSize = day.lotSize > 0 ? day.lotSize : 100;
  const eps = tickSize * 0.5;

  const rawTicks = Array.isArray(day.ticks)
    ? day.ticks.map(t => (Number.isFinite(t?.secOfDay) ? t : { ...t, secOfDay: resolveTickSecOfDay(t) }))
    : [];
  const visibleTicks = includeAuction ? rawTicks : rawTicks.filter(t => !t.isAuction);
  let auctionOpenPrice = null;
  let auctionOpenHands = 0;
  const barTicks = [];

  for (let i = 0; i < visibleTicks.length; i += 1) {
    const t = visibleTicks[i];
    if (t.secOfDay > SEC_AFTER_HOURS_CUTOFF) continue;
    if (t.secOfDay < SEC_MORNING_OPEN) {
      auctionOpenPrice = roundN(t.price, decimals);
      auctionOpenHands += t.volumeHands;
    } else {
      barTicks.push(t);
    }
  }

  if (barTicks.length === 0) {
    return buildEmptyDaySummary(day, tickSize, priceScale, lotSize, visibleTicks.length, auctionOpenPrice, auctionOpenHands);
  }

  const barGroups = [];
  const barIdxByTick = new Int32Array(barTicks.length);

  for (let i = 0; i < barTicks.length; i += 1) {
    const t = barTicks[i];
    const bucket = timeBucket15m(t.secOfDay);
    let cur = barGroups.length > 0 ? barGroups[barGroups.length - 1] : undefined;
    if (cur === undefined || cur.slot !== bucket.slot) {
      cur = { slot: bucket.slot, startSec: bucket.startSec, endSec: bucket.endSec, ticks: [t] };
      barGroups.push(cur);
    } else {
      cur.ticks.push(t);
    }
    barIdxByTick[i] = barGroups.length - 1;
  }

  const dayVp = new Map();
  const bars15m = [];
  const allClusters = [];
  const allClusterAmounts = [];
  const contTickAmts = [];

  let dayCumDelta = 0;
  let dayCumVol = 0;
  let dayCumBuyVol = 0;
  let dayCumSellVol = 0;
  let dayCumNeutralVol = 0;
  let dayCumTotalAmt = 0;
  let dayCumAskAmt = 0;
  let dayCumBidAmt = 0;
  let dayCumPV = 0;
  let dayCumP2V = 0;
  let dayHigh = -Infinity;
  let dayLow = Infinity;
  let contHigh = -Infinity;
  let contLow = Infinity;
  let openRangeHigh = -Infinity;
  let openRangeLow = Infinity;
  let limitUpBreakSellVol = 0;
  let limitDownLiftBuyVol = 0;
  let dayLastTickSec = 0;

  for (let bi = 0; bi < barGroups.length; bi += 1) {
    const grp = barGroups[bi];
    const gTicks = grp.ticks;
    const barVp = new Map();

    const open = roundN(gTicks[0].price, decimals);
    const close = roundN(gTicks[gTicks.length - 1].price, decimals);
    let high = -Infinity;
    let low = Infinity;
    let barVol = 0;
    let barBuyVol = 0;
    let barSellVol = 0;
    let barNeutralVol = 0;
    let barTotalAmt = 0;
    let barAskAmt = 0;
    let barBidAmt = 0;
    let barDelta = 0;
    let maxDelta = 0;
    let minDelta = 0;
    let closingVol = 0;
    let lastTickSec = gTicks[0].secOfDay;

    const openClusters = new Map();

    for (let k = 0; k < gTicks.length; k += 1) {
      const t = gTicks[k];
      const p = t.price;
      const h = t.volumeHands;
      const pInt = Math.round(p * priceScale);
      const amt = p * h * lotSize;

      if (p > high) high = p;
      if (p < low) low = p;
      if (p > dayHigh) dayHigh = p;
      if (p < dayLow) dayLow = p;
      if (t.secOfDay >= SEC_MORNING_OPEN && t.secOfDay < SEC_OPENING_RANGE_END) {
        if (p > openRangeHigh) openRangeHigh = p;
        if (p < openRangeLow) openRangeLow = p;
      }
      if (t.secOfDay > lastTickSec) lastTickSec = t.secOfDay;
      if (t.secOfDay > dayLastTickSec) dayLastTickSec = t.secOfDay;
      if (t.secOfDay >= SEC_CLOSING_WINDOW) closingVol += h;

      if (!t.isAuction) {
        contTickAmts.push(amt);
        if (p > contHigh) contHigh = p;
        if (p < contLow) contLow = p;
      }

      barVol += h;
      barTotalAmt += amt;
      dayCumVol += h;
      dayCumTotalAmt += amt;
      dayCumPV += p * h;
      dayCumP2V += p * p * h;

      barVp.set(pInt, (barVp.get(pInt) ?? 0) + h);
      let dCell = dayVp.get(pInt);
      if (dCell === undefined) {
        dCell = [0, 0, 0];
        dayVp.set(pInt, dCell);
      }

      if (t.side === 1) {
        dCell[0] += h;
        barBuyVol += h;
        dayCumBuyVol += h;
        barAskAmt += amt;
        dayCumAskAmt += amt;
        barDelta += h;
        dayCumDelta += h;
        if (limitDown !== null && p <= limitDown + eps) {
          limitDownLiftBuyVol += h;
        }
      } else if (t.side === -1) {
        dCell[1] += h;
        barSellVol += h;
        dayCumSellVol += h;
        barBidAmt += amt;
        dayCumBidAmt += amt;
        barDelta -= h;
        dayCumDelta -= h;
        if (limitUp !== null && p >= limitUp - eps) {
          limitUpBreakSellVol += h;
        }
      } else {
        dCell[2] += h;
        barNeutralVol += h;
        dayCumNeutralVol += h;
      }

      if (barDelta > maxDelta) maxDelta = barDelta;
      if (barDelta < minDelta) minDelta = barDelta;

      const isLockedTick = (limitUp !== null && p >= limitUp - eps) || (limitDown !== null && p <= limitDown + eps);
      if (!t.isAuction && (t.side === 1 || t.side === -1) && !isLockedTick) {
        const cKey = `${pInt}:${t.side}`;
        const cur = openClusters.get(cKey);
        if (cur !== undefined && (t.secOfDay - cur.lastSec) <= BURST_WINDOW_SEC && (t.secOfDay - cur.firstSec) <= BURST_MAX_SPAN_SEC) {
          cur.hands += h;
          cur.amountCny += amt;
          cur.tickCount += 1;
          cur.lastSec = t.secOfDay;
        } else {
          if (cur !== undefined) {
            finalizeCluster(cur, allClusterAmounts, allClusters);
          }
          openClusters.set(cKey, {
            localBarIdx: bi,
            priceInt: pInt,
            sideCode: t.side,
            hands: h,
            amountCny: amt,
            tickCount: 1,
            firstSec: t.secOfDay,
            lastSec: t.secOfDay,
          });
        }
      }
    }

    for (const cur of openClusters.values()) {
      finalizeCluster(cur, allClusterAmounts, allClusters);
    }

    const rHigh = roundN(high, decimals);
    const rLow = roundN(low, decimals);
    const midPriceInt = ((rHigh + rLow) / 2) * priceScale;
    let pocPriceInt = Math.round(close * priceScale);
    let pocVol = 0;
    for (const [pInt, vol] of barVp.entries()) {
      if (vol > pocVol || (vol === pocVol && Math.abs(pInt - midPriceInt) < Math.abs(pocPriceInt - midPriceInt))) {
        pocVol = vol;
        pocPriceInt = pInt;
      }
    }

    const vwapRaw = dayCumVol > 0 ? dayCumPV / dayCumVol : close;
    const variance = dayCumVol > 0 ? Math.max(0, dayCumP2V / dayCumVol - vwapRaw * vwapRaw) : 0;
    const vwap = roundN(vwapRaw, decimals + 1);
    const vwapStd = roundN(Math.sqrt(variance), decimals + 1);

    const hasLimitUpTouch = limitUp !== null && rHigh >= limitUp - eps;
    const hasLimitDownTouch = limitDown !== null && rLow <= limitDown + eps;
    const closingVolRatio = barVol > 0 ? closingVol / barVol : 0;
    const isClosingWindow = grp.startSec >= SEC_CLOSING_WINDOW
      || closingVolRatio >= 0.5
      || (grp.endSec >= SEC_DAY_CLOSE && lastTickSec >= SEC_CLOSING_WINDOW);
    const barIsFinal = bi < barGroups.length - 1 ? true : Boolean(day.isFinal);
    const limitFlags = (hasLimitUpTouch ? 1 : 0)
      | (hasLimitDownTouch ? 2 : 0)
      | (isClosingWindow ? 4 : 0)
      | (barIsFinal ? 8 : 0);

    bars15m.push({
      barIdxInSession: bi,
      startSec: grp.startSec,
      endSec: grp.endSec,
      open,
      high: rHigh,
      low: rLow,
      close,
      volume: barVol,
      buyVolume: barBuyVol,
      sellVolume: barSellVol,
      neutralVolume: barNeutralVol,
      delta: barDelta,
      maxDelta,
      minDelta,
      cumDeltaDaily: dayCumDelta,
      totalAmountCny: Math.round(barTotalAmt),
      askAmountCny: Math.round(barAskAmt),
      bidAmountCny: Math.round(barBidAmt),
      netAmountCny: Math.round(barAskAmt - barBidAmt),
      pocPrice: roundN(pocPriceInt / priceScale, decimals),
      pocVolume: pocVol,
      vwap,
      vwapStd,
      tickCount: gTicks.length,
      limitFlags,
    });
  }

  const sortedVpKeys = [...dayVp.keys()].sort((a, b) => a - b);
  const vpLen = sortedVpKeys.length;
  const vpPriceInts = new Int32Array(vpLen);
  const vpAskVols = new Int32Array(vpLen);
  const vpBidVols = new Int32Array(vpLen);
  const vpNeutralVols = new Int32Array(vpLen);
  for (let i = 0; i < vpLen; i += 1) {
    const k = sortedVpKeys[i];
    const c = dayVp.get(k);
    vpPriceInts[i] = k;
    vpAskVols[i] = c[0];
    vpBidVols[i] = c[1];
    vpNeutralVols[i] = c[2];
  }
  const dayVa = computeExactVaFromParallelVp(vpPriceInts, vpAskVols, vpBidVols, vpNeutralVols, priceScale, decimals, 0.70);

  contTickAmts.sort((a, b) => a - b);
  const p50TickAmt = contTickAmts.length > 0 ? Math.round(quantileSorted(contTickAmts, 0.50)) : 50_000;
  const p95TickAmt = contTickAmts.length > 0 ? Math.round(quantileSorted(contTickAmts, 0.95)) : 100_000;
  const dayRangePct = Number.isFinite(contHigh) && Number.isFinite(contLow) && contLow > 0
    ? roundN(clamp((contHigh - contLow) / contLow, 0.005, 0.22), 5)
    : 0.025;

  allClusterAmounts.sort((a, b) => a - b);
  const dayClusterP95Cny = allClusterAmounts.length > 0 ? Math.round(quantileSorted(allClusterAmounts, 0.95)) : 0;

  let retainedClusters = allClusters;
  if (retainedClusters.length > MAX_CLUSTERS_PER_DAY) {
    retainedClusters = retainedClusters
      .slice()
      .sort((a, b) => b.amountCny - a.amountCny)
      .slice(0, MAX_CLUSTERS_PER_DAY)
      .sort((a, b) => (a.localBarIdx - b.localBarIdx) || (a.secOfDay - b.secOfDay) || (b.amountCny - a.amountCny));
  }

  const rawSweeps = extractDayRawSweepCandidates({
    barTicks,
    barIdxByTick,
    tickSize,
    priceScale,
    decimals,
    lotSize,
    limitUp,
    limitDown,
  });

  const dayOpen = bars15m[0].open;
  const dayClose = bars15m[bars15m.length - 1].close;
  const dayVwap = dayCumVol > 0 ? roundN(dayCumPV / dayCumVol, decimals + 1) : dayClose;
  const isIncomplete = Boolean(day.isFinal && dayLastTickSec > 0 && dayLastTickSec < SEC_INCOMPLETE_CUTOFF);

  return {
    symbol: day.symbol || day.code || '',
    tradeDate: day.tradeDate,
    tickSize,
    priceScale,
    lotSize,
    preClose: day.preClose ?? null,
    open: dayOpen,
    high: roundN(dayHigh, decimals),
    low: roundN(dayLow, decimals),
    close: dayClose,
    volume: dayCumVol,
    buyVolume: dayCumBuyVol,
    sellVolume: dayCumSellVol,
    neutralVolume: dayCumNeutralVol,
    delta: dayCumDelta,
    totalAmountCny: Math.round(dayCumTotalAmt),
    askAmountCny: Math.round(dayCumAskAmt),
    bidAmountCny: Math.round(dayCumBidAmt),
    netAmountCny: Math.round(dayCumAskAmt - dayCumBidAmt),
    sessionPoc: dayVa.pocPrice,
    sessionVah: dayVa.vah,
    sessionVal: dayVa.val,
    vwap: dayVwap,
    p50TickAmt,
    p95TickAmt,
    dayRangePct,
    tickCount: barTicks.length,
    totalVisibleTicks: visibleTicks.length,
    afterHoursFiltered: day.afterHoursFiltered ?? 0,
    limitUpBreakSellVol,
    limitDownLiftBuyVol,
    auctionOpenPrice,
    auctionOpenHands,
    openingRangeHigh: Number.isFinite(openRangeHigh) ? roundN(openRangeHigh, decimals) : null,
    openingRangeLow: Number.isFinite(openRangeLow) ? roundN(openRangeLow, decimals) : null,
    lastTickSec: dayLastTickSec,
    granularity: day.granularity || 'tick-l1-3s',
    directionFidelity: day.directionFidelity || 'exchange-side',
    isFinal: Boolean(day.isFinal),
    dataMode: day.dataMode || 'closed-final',
    status: day.status || 'ok',
    isIncomplete,
    bars15m,
    vpPriceInts,
    vpAskVols,
    vpBidVols,
    vpNeutralVols,
    totalClusterCount: allClusterAmounts.length,
    dayClusterP95Cny,
    clusters: retainedClusters,
    rawSweeps,
  };
}

/**
 * Merge 1–20 per-day macro summaries into a compact (~100 KB for 20 days) forward-adjusted
 * macro bundle directly consumable by `analyzeOrderFlowMacro()`.
 */
export function mergeOrderFlowMacroWindow(input) {
  const { days = [], tickSize = 0.01, keyLevels = null } = input;
  const priceScale = tickSize <= 0.001 ? 1_000 : 100;
  const decimals = tickSize <= 0.001 ? 3 : 2;

  const { forwardFactors, exDivDates, exDivDateSet } = computeForwardAdjustmentFactors(days);
  const isExDivAdjusted = exDivDates.length > 0;

  const macroBars = [];
  const dailyLedgers = [];
  const mergedVp = new Map();
  const mergedClusters = [];

  let continuousCumDelta = 0;
  let totalClusterCount = 0;
  const dayClusterP95s = [];

  for (let sIdx = 0; sIdx < days.length; sIdx += 1) {
    const entry = days[sIdx];
    const sum = entry.summary;
    const f = forwardFactors[sIdx];
    const adjust = f !== 1;
    const scalePrice = p => (adjust ? roundN(p * f, decimals) : p);
    const scalePriceNullable = p => (p === null || p === undefined ? null : scalePrice(p));
    const scaleVwap = p => (adjust ? roundN(p * f, decimals + 1) : p);
    const startBarIndex = macroBars.length;
    const scaleRatio = sum.priceScale === priceScale ? 1 : priceScale / sum.priceScale;
    const intScale = scaleRatio * f;

    for (let bi = 0; bi < sum.bars15m.length; bi += 1) {
      const b = sum.bars15m[bi];
      continuousCumDelta += b.delta;
      macroBars.push([
        sIdx,
        b.barIdxInSession,
        b.startSec,
        b.endSec,
        scalePrice(b.open),
        scalePrice(b.high),
        scalePrice(b.low),
        scalePrice(b.close),
        b.volume,
        b.buyVolume,
        b.sellVolume,
        b.neutralVolume,
        b.delta,
        b.maxDelta,
        b.minDelta,
        b.cumDeltaDaily,
        continuousCumDelta,
        b.totalAmountCny,
        b.askAmountCny,
        b.bidAmountCny,
        b.netAmountCny,
        scalePrice(b.pocPrice),
        b.pocVolume,
        scaleVwap(b.vwap),
        scaleVwap(b.vwapStd),
        b.tickCount,
        b.limitFlags,
      ]);
    }
    const endBarIndex = macroBars.length - 1;

    const vpLen = sum.vpPriceInts.length;
    for (let i = 0; i < vpLen; i += 1) {
      const pInt = intScale === 1 ? sum.vpPriceInts[i] : Math.round(sum.vpPriceInts[i] * intScale);
      let cell = mergedVp.get(pInt);
      if (cell === undefined) {
        cell = [0, 0, 0];
        mergedVp.set(pInt, cell);
      }
      cell[0] += sum.vpAskVols[i];
      cell[1] += sum.vpBidVols[i];
      cell[2] += sum.vpNeutralVols[i];
    }

    totalClusterCount += sum.totalClusterCount;
    if (sum.dayClusterP95Cny > 0) dayClusterP95s.push(sum.dayClusterP95Cny);

    for (let i = 0; i < sum.clusters.length; i += 1) {
      const cl = sum.clusters[i];
      mergedClusters.push({
        sessionIdx: sIdx,
        barIdx15m: startBarIndex + cl.localBarIdx,
        secOfDay: cl.secOfDay,
        priceInt: intScale === 1 ? cl.priceInt : Math.round(cl.priceInt * intScale),
        hands: cl.hands,
        amountCny: cl.amountCny,
        sideCode: cl.sideCode,
        tickCount: cl.tickCount,
      });
    }

    const prevLedger = dailyLedgers.length > 0 ? dailyLedgers[dailyLedgers.length - 1] : null;
    const adjOpen = scalePriceNullable(sum.open);
    const adjHigh = scalePriceNullable(sum.high);
    const adjLow = scalePriceNullable(sum.low);
    const adjClose = scalePriceNullable(sum.close);
    const adjPreClose = scalePriceNullable(entry.preClose) ?? prevLedger?.close ?? null;
    const changePct = adjPreClose !== null && adjPreClose > 0 && adjClose !== null
      ? roundN(((adjClose - adjPreClose) / adjPreClose) * 100, 2)
      : null;
    const gapPct = prevLedger !== null && prevLedger.close !== null && prevLedger.close > 0 && adjOpen !== null
      ? roundN(((adjOpen - prevLedger.close) / prevLedger.close) * 100, 2)
      : null;
    const isExDividend = exDivDateSet.has(sum.tradeDate);

    dailyLedgers.push({
      sessionIdx: sIdx,
      tradeDate: sum.tradeDate,
      startBarIndex,
      endBarIndex: sum.bars15m.length > 0 ? endBarIndex : startBarIndex - 1,
      barCount: sum.bars15m.length,
      open: adjOpen,
      high: adjHigh,
      low: adjLow,
      close: adjClose,
      preClose: adjPreClose,
      changePct,
      gapPct,
      isExDividend,
      volume: sum.volume,
      buyVolume: sum.buyVolume,
      sellVolume: sum.sellVolume,
      neutralVolume: sum.neutralVolume,
      delta: sum.delta,
      totalAmountCny: sum.totalAmountCny,
      askAmountCny: sum.askAmountCny,
      bidAmountCny: sum.bidAmountCny,
      netAmountCny: sum.netAmountCny,
      sessionPoc: scalePriceNullable(sum.sessionPoc),
      sessionVah: scalePriceNullable(sum.sessionVah),
      sessionVal: scalePriceNullable(sum.sessionVal),
      vwap: sum.vwap === null ? null : scaleVwap(sum.vwap),
      p50TickAmt: sum.p50TickAmt,
      p95TickAmt: sum.p95TickAmt,
      dayRangePct: sum.dayRangePct,
      tickCount: sum.totalVisibleTicks,
      limitUp: scalePriceNullable(entry.limitUp ?? null),
      limitDown: scalePriceNullable(entry.limitDown ?? null),
      limitUpBreakSellVol: sum.limitUpBreakSellVol,
      limitDownLiftBuyVol: sum.limitDownLiftBuyVol,
      auctionOpenPrice: scalePriceNullable(sum.auctionOpenPrice),
      auctionOpenHands: sum.auctionOpenHands,
      openingRangeHigh: scalePriceNullable(sum.openingRangeHigh),
      openingRangeLow: scalePriceNullable(sum.openingRangeLow),
      granularity: sum.granularity,
      directionFidelity: sum.directionFidelity,
      isFinal: sum.isFinal,
      dataMode: sum.dataMode,
      status: sum.status,
      isIncomplete: sum.isIncomplete,
      forwardFactor: roundN(f, 6),
    });
  }

  const compositeProfile = buildCompositeProfile(mergedVp, tickSize, priceScale, decimals, 0.70);

  let truncated = false;
  let minIncludedAmountCny = MIN_CLUSTER_AMOUNT_CNY;
  let selectedClusters = mergedClusters;
  if (selectedClusters.length > MAX_CLUSTERS_MERGED) {
    truncated = true;
    selectedClusters = selectedClusters
      .slice()
      .sort((a, b) => b.amountCny - a.amountCny)
      .slice(0, MAX_CLUSTERS_MERGED);
    minIncludedAmountCny = selectedClusters[selectedClusters.length - 1].amountCny;
  }
  selectedClusters.sort((a, b) => (a.barIdx15m - b.barIdx15m) || (a.secOfDay - b.secOfDay) || (b.amountCny - a.amountCny));

  const bigOrderClusters = selectedClusters.map(c => [
    c.sessionIdx,
    c.barIdx15m,
    c.secOfDay,
    c.priceInt,
    c.hands,
    c.amountCny,
    c.sideCode,
    c.tickCount,
  ]);

  dayClusterP95s.sort((a, b) => a - b);
  const p95AmountCny = dayClusterP95s.length > 0 ? Math.round(quantileSorted(dayClusterP95s, 0.50)) : 0;
  const bigOrderClusterStats = {
    totalClusters: totalClusterCount,
    p95AmountCny,
    minIncludedAmountCny,
    truncated,
  };

  const sweepCandidates = mergeCausalSweepCandidates(days, dailyLedgers, forwardFactors, decimals, keyLevels, p95AmountCny);

  return {
    isExDivAdjusted,
    exDivDates,
    forwardFactors,
    macroBars,
    compositeProfile,
    dailyLedgers,
    bigOrderClusters,
    bigOrderClusterStats,
    sweepCandidates,
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function roundN(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function quantileSorted(sortedAsc, q) {
  if (sortedAsc.length === 0) return 0;
  if (sortedAsc.length === 1) return sortedAsc[0];
  const pos = (sortedAsc.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedAsc[lo];
  return sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (pos - lo);
}

function timeBucket15m(secOfDay) {
  if (secOfDay <= SEC_MORNING_CLOSE + 59) {
    const rel = Math.max(0, secOfDay - SEC_MORNING_OPEN);
    const slot = Math.min(7, Math.floor(rel / BAR_PERIOD_SEC));
    const startSec = SEC_MORNING_OPEN + slot * BAR_PERIOD_SEC;
    return { slot, startSec, endSec: Math.min(SEC_MORNING_CLOSE, startSec + BAR_PERIOD_SEC) };
  }
  const effectiveSec = secOfDay < SEC_AFTERNOON_OPEN ? SEC_AFTERNOON_OPEN : secOfDay;
  const rel = Math.max(0, effectiveSec - SEC_AFTERNOON_OPEN);
  const pmSlot = Math.min(7, Math.floor(rel / BAR_PERIOD_SEC));
  const startSec = SEC_AFTERNOON_OPEN + pmSlot * BAR_PERIOD_SEC;
  return { slot: 8 + pmSlot, startSec, endSec: Math.min(SEC_DAY_CLOSE, startSec + BAR_PERIOD_SEC) };
}

function finalizeCluster(cur, allAmounts, retained) {
  const amt = Math.round(cur.amountCny);
  allAmounts.push(amt);
  if (amt >= MIN_CLUSTER_AMOUNT_CNY) {
    retained.push({
      localBarIdx: cur.localBarIdx,
      secOfDay: cur.lastSec,
      priceInt: cur.priceInt,
      hands: cur.hands,
      amountCny: amt,
      sideCode: cur.sideCode,
      tickCount: cur.tickCount,
    });
  }
}

function buildEmptyDaySummary(day, tickSize, priceScale, lotSize, totalVisibleTicks, auctionOpenPrice, auctionOpenHands) {
  return {
    symbol: day.symbol || day.code || '',
    tradeDate: day.tradeDate,
    tickSize,
    priceScale,
    lotSize,
    preClose: day.preClose ?? null,
    open: day.open ?? null,
    high: day.high ?? null,
    low: day.low ?? null,
    close: day.close ?? null,
    volume: 0,
    buyVolume: 0,
    sellVolume: 0,
    neutralVolume: 0,
    delta: 0,
    totalAmountCny: 0,
    askAmountCny: 0,
    bidAmountCny: 0,
    netAmountCny: 0,
    sessionPoc: day.sessionPoc ?? null,
    sessionVah: day.sessionVah ?? null,
    sessionVal: day.sessionVal ?? null,
    vwap: day.close ?? null,
    p50TickAmt: 50_000,
    p95TickAmt: 100_000,
    dayRangePct: 0.025,
    tickCount: 0,
    totalVisibleTicks,
    afterHoursFiltered: day.afterHoursFiltered ?? 0,
    limitUpBreakSellVol: 0,
    limitDownLiftBuyVol: 0,
    auctionOpenPrice,
    auctionOpenHands,
    openingRangeHigh: null,
    openingRangeLow: null,
    lastTickSec: 0,
    granularity: day.granularity || 'tick-l1-3s',
    directionFidelity: day.directionFidelity || 'exchange-side',
    isFinal: Boolean(day.isFinal),
    dataMode: day.dataMode || 'closed-final',
    status: day.status || 'suspended_empty',
    isIncomplete: false,
    bars15m: [],
    vpPriceInts: new Int32Array(0),
    vpAskVols: new Int32Array(0),
    vpBidVols: new Int32Array(0),
    vpNeutralVols: new Int32Array(0),
    totalClusterCount: 0,
    dayClusterP95Cny: 0,
    clusters: [],
    rawSweeps: [],
  };
}

function computeExactVaFromParallelVp(priceInts, askVols, bidVols, neutralVols, priceScale, decimals, valueAreaPct) {
  const n = priceInts.length;
  if (n === 0) {
    return { pocPrice: null, pocVolume: 0, vah: null, val: null, weightedCost: null, totalVolume: 0, coveredRatio: 0 };
  }
  const totals = new Int32Array(n);
  let totalVolume = 0;
  let weightedSum = 0;
  for (let i = 0; i < n; i += 1) {
    const v = askVols[i] + bidVols[i] + neutralVols[i];
    totals[i] = v;
    totalVolume += v;
    weightedSum += priceInts[i] * v;
  }
  if (totalVolume <= 0) {
    return { pocPrice: null, pocVolume: 0, vah: null, val: null, weightedCost: null, totalVolume: 0, coveredRatio: 0 };
  }
  const meanPriceInt = weightedSum / totalVolume;
  let pocIdx = 0;
  for (let i = 1; i < n; i += 1) {
    const cur = totals[i];
    const best = totals[pocIdx];
    if (cur > best || (cur === best && Math.abs(priceInts[i] - meanPriceInt) < Math.abs(priceInts[pocIdx] - meanPriceInt))) {
      pocIdx = i;
    }
  }

  const targetVol = totalVolume * valueAreaPct;
  let covered = totals[pocIdx];
  let lo = pocIdx;
  let hi = pocIdx;
  while (covered < targetVol && (lo > 0 || hi < n - 1)) {
    const up1 = hi + 1 < n ? totals[hi + 1] : 0;
    const up2 = hi + 2 < n ? totals[hi + 2] : 0;
    const dn1 = lo - 1 >= 0 ? totals[lo - 1] : 0;
    const dn2 = lo - 2 >= 0 ? totals[lo - 2] : 0;
    if (up1 + up2 >= dn1 + dn2 && hi < n - 1) {
      hi += 1;
      covered += totals[hi];
      if (covered < targetVol && hi < n - 1 && up2 > 0) {
        hi += 1;
        covered += totals[hi];
      }
    } else if (lo > 0) {
      lo -= 1;
      covered += totals[lo];
      if (covered < targetVol && lo > 0 && dn2 > 0) {
        lo -= 1;
        covered += totals[lo];
      }
    } else {
      break;
    }
  }

  return {
    pocPrice: roundN(priceInts[pocIdx] / priceScale, decimals),
    pocVolume: totals[pocIdx],
    vah: roundN(priceInts[hi] / priceScale, decimals),
    val: roundN(priceInts[lo] / priceScale, decimals),
    weightedCost: roundN(meanPriceInt / priceScale, decimals),
    totalVolume,
    coveredRatio: roundN(covered / totalVolume, 2),
  };
}

function buildCompositeProfile(mergedVp, tickSize, priceScale, decimals, valueAreaPct) {
  const keys = [...mergedVp.keys()].sort((a, b) => a - b);
  const n = keys.length;
  if (n === 0) {
    return {
      tickSize,
      bucketStep: tickSize,
      pocPrice: null,
      pocVolume: 0,
      vah: null,
      val: null,
      weightedCost: null,
      totalVolume: 0,
      totalBuyVolume: 0,
      totalSellVolume: 0,
      totalNeutralVolume: 0,
      maxBucketVol: 0,
      valueAreaPct: 0,
      bucketSchema: ORDERFLOW_PROFILE_BUCKET_SCHEMA,
      buckets: [],
    };
  }

  const priceInts = new Int32Array(n);
  const askVols = new Int32Array(n);
  const bidVols = new Int32Array(n);
  const neutralVols = new Int32Array(n);
  let totalBuyVolume = 0;
  let totalSellVolume = 0;
  let totalNeutralVolume = 0;

  for (let i = 0; i < n; i += 1) {
    const k = keys[i];
    const c = mergedVp.get(k);
    priceInts[i] = k;
    askVols[i] = c[0];
    bidVols[i] = c[1];
    neutralVols[i] = c[2];
    totalBuyVolume += c[0];
    totalSellVolume += c[1];
    totalNeutralVolume += c[2];
  }

  const exact = computeExactVaFromParallelVp(priceInts, askVols, bidVols, neutralVols, priceScale, decimals, valueAreaPct);

  const minPInt = priceInts[0];
  const maxPInt = priceInts[n - 1];
  const rawSpanTicks = maxPInt - minPInt + 1;
  let stepTicks = 1;
  if (rawSpanTicks > ADAPTIVE_VP_TARGET_MAX) {
    stepTicks = Math.ceil(rawSpanTicks / ADAPTIVE_VP_TARGET_MAX);
    for (let i = 0; i < ADAPTIVE_VP_STEP_MULTIPLES.length; i += 1) {
      const cand = ADAPTIVE_VP_STEP_MULTIPLES[i];
      const count = Math.round(maxPInt / cand) - Math.round(minPInt / cand) + 1;
      if (count <= ADAPTIVE_VP_TARGET_MAX) {
        stepTicks = cand;
        break;
      }
    }
  }

  const binned = new Map();
  for (let i = 0; i < n; i += 1) {
    const bIdx = stepTicks === 1 ? priceInts[i] : Math.round(priceInts[i] / stepTicks);
    let rec = binned.get(bIdx);
    if (rec === undefined) {
      rec = [0, 0, 0];
      binned.set(bIdx, rec);
    }
    rec[0] += askVols[i];
    rec[1] += bidVols[i];
    rec[2] += neutralVols[i];
  }

  const sortedBinnedKeys = [...binned.keys()].sort((a, b) => a - b);
  let maxBucketVol = 0;
  const buckets = [];
  for (let i = 0; i < sortedBinnedKeys.length; i += 1) {
    const bIdx = sortedBinnedKeys[i];
    const [ask, bid, neutral] = binned.get(bIdx);
    const tot = ask + bid + neutral;
    if (tot <= 0) continue;
    if (tot > maxBucketVol) maxBucketVol = tot;
    buckets.push([roundN((bIdx * stepTicks) / priceScale, decimals), ask, bid, neutral]);
  }

  return {
    tickSize,
    bucketStep: roundN(stepTicks / priceScale, decimals),
    pocPrice: exact.pocPrice,
    pocVolume: exact.pocVolume,
    vah: exact.vah,
    val: exact.val,
    weightedCost: exact.weightedCost,
    totalVolume: exact.totalVolume,
    totalBuyVolume,
    totalSellVolume,
    totalNeutralVolume,
    maxBucketVol,
    valueAreaPct: exact.coveredRatio,
    bucketSchema: ORDERFLOW_PROFILE_BUCKET_SCHEMA,
    buckets,
  };
}

function extractDayRawSweepCandidates({
  barTicks,
  barIdxByTick,
  tickSize,
  priceScale,
  decimals,
  lotSize,
  limitUp,
  limitDown,
}) {
  const n = barTicks.length;
  if (n < SWEEP_MIN_LEVELS) return [];

  const eps = tickSize * 0.5;
  const validIdx = [];
  const tickVwap = new Float64Array(n);
  const tickVwapStd = new Float64Array(n);
  const tickPrevHigh = new Float64Array(n);
  const tickPrevLow = new Float64Array(n);

  let cumPV = 0;
  let cumP2V = 0;
  let cumVol = 0;
  let runHigh = -Infinity;
  let runLow = Infinity;

  for (let i = 0; i < n; i += 1) {
    const t = barTicks[i];
    const isAuc = t.isAuction || t.secOfDay < SEC_MORNING_OPEN || t.secOfDay >= SEC_CLOSE_AUCTION;
    tickPrevHigh[i] = runHigh;
    tickPrevLow[i] = runLow;
    if (!isAuc && t.volumeHands > 0) {
      cumVol += t.volumeHands;
      cumPV += t.price * t.volumeHands;
      cumP2V += t.price * t.price * t.volumeHands;
      if (t.price > runHigh) runHigh = t.price;
      if (t.price < runLow) runLow = t.price;
    }
    const vw = cumVol > 0 ? cumPV / cumVol : t.price;
    const vr = cumVol > 0 ? Math.max(0, cumP2V / cumVol - vw * vw) : 0;
    tickVwap[i] = vw;
    tickVwapStd[i] = Math.sqrt(vr);

    if (isAuc || t.volumeHands <= 0) continue;
    if ((limitUp !== null && t.price >= limitUp - eps) || (limitDown !== null && t.price <= limitDown + eps)) {
      continue;
    }
    validIdx.push(i);
  }

  const m = validIdx.length;
  if (m < SWEEP_MIN_LEVELS) return [];

  const rawSweeps = [];
  const priceCounts = new Map();
  let L = 0;
  let winBuyVol = 0;
  let winSellVol = 0;
  let winTotVol = 0;
  let winAmtCny = 0;
  let lastBuyIdx = -1;
  let lastSellIdx = -1;

  const addTick = ti => {
    const t = barTicks[ti];
    const pInt = Math.round(t.price * priceScale);
    priceCounts.set(pInt, (priceCounts.get(pInt) ?? 0) + 1);
    winTotVol += t.volumeHands;
    winAmtCny += t.price * t.volumeHands * lotSize;
    if (t.side === 1) winBuyVol += t.volumeHands;
    else if (t.side === -1) winSellVol += t.volumeHands;
  };
  const removeTick = ti => {
    const t = barTicks[ti];
    const pInt = Math.round(t.price * priceScale);
    const cnt = (priceCounts.get(pInt) ?? 1) - 1;
    if (cnt <= 0) priceCounts.delete(pInt);
    else priceCounts.set(pInt, cnt);
    winTotVol -= t.volumeHands;
    winAmtCny -= t.price * t.volumeHands * lotSize;
    if (t.side === 1) winBuyVol -= t.volumeHands;
    else if (t.side === -1) winSellVol -= t.volumeHands;
  };

  for (let R = 0; R < m; R += 1) {
    const rTi = validIdx[R];
    const rTick = barTicks[rTi];
    const rSec = rTick.secOfDay;
    addTick(rTi);

    while (L < R && (rSec - barTicks[validIdx[L]].secOfDay) > SWEEP_WINDOW_SEC) {
      removeTick(validIdx[L]);
      L += 1;
    }

    if (priceCounts.size < SWEEP_MIN_LEVELS) continue;
    if (winAmtCny < SWEEP_ACTIVE_MIN_ABS_CNY || winTotVol <= 0) continue;

    const lTi = validIdx[L];
    const lTick = barTicks[lTi];
    const startPrice = lTick.price;
    const endPrice = rTick.price;
    const diff = endPrice - startPrice;
    const minAbsMove = Math.max((SWEEP_MIN_LEVELS - 1) * tickSize, startPrice * (SWEEP_MIN_MOVE_BPS / 10_000));
    if (Math.abs(diff) < minAbsMove - 1e-9) continue;

    const dir = diff > 0 ? 1 : -1;
    const purity = dir === 1 ? winBuyVol / winTotVol : winSellVol / winTotVol;
    if (purity < SWEEP_MIN_PURITY) continue;

    let wMin = Infinity;
    let wMax = -Infinity;
    for (let k = L; k <= R; k += 1) {
      const pk = barTicks[validIdx[k]].price;
      if (pk < wMin) wMin = pk;
      if (pk > wMax) wMax = pk;
    }
    const span = wMax - wMin;
    if (span <= 1e-9) continue;
    const progressRatio = Math.abs(diff) / span;
    if (progressRatio < SWEEP_MIN_PROGRESS_RATIO) continue;

    const vw = tickVwap[rTi];
    const vStd = tickVwapStd[rTi];
    const denomStd = Math.max(vStd, startPrice * 0.003);
    const pHi = tickPrevHigh[lTi];
    const pLo = tickPrevLow[lTi];

    const candidate = {
      localBarIdx: barIdxByTick[rTi],
      secOfDay: rSec,
      durationMs: Math.max(0, (rSec - lTick.secOfDay) * 1_000),
      side: dir,
      levelsSwept: priceCounts.size,
      startPrice: roundN(startPrice, decimals),
      endPrice: roundN(endPrice, decimals),
      moveBps: roundN((diff / startPrice) * 10_000, 1),
      moveFrac: Math.abs(diff) / startPrice,
      purity: roundN(purity, 3),
      progressRatio: roundN(progressRatio, 3),
      volumeHands: winTotVol,
      amountCny: Math.round(winAmtCny),
      deltaHands: winBuyVol - winSellVol,
      vwap: roundN(vw, decimals + 1),
      vwapStd: roundN(vStd, decimals + 1),
      vwapZ: roundN((endPrice - vw) / denomStd, 2),
      prevRunHigh: Number.isFinite(pHi) ? roundN(pHi, decimals) : null,
      prevRunLow: Number.isFinite(pLo) ? roundN(pLo, decimals) : null,
    };

    const prevIdx = dir === 1 ? lastBuyIdx : lastSellIdx;
    if (prevIdx >= 0 && (rSec - rawSweeps[prevIdx].secOfDay) < SWEEP_COOLDOWN_SEC) {
      if (candidate.amountCny > rawSweeps[prevIdx].amountCny) {
        rawSweeps[prevIdx] = candidate;
      }
    } else {
      const nextIdx = rawSweeps.length;
      rawSweeps.push(candidate);
      if (dir === 1) lastBuyIdx = nextIdx;
      else lastSellIdx = nextIdx;
    }
  }

  return rawSweeps;
}

function computeForwardAdjustmentFactors(days) {
  const forwardFactors = new Array(days.length).fill(1);
  const exDivDates = [];
  const exDivDateSet = new Set();
  let lastValidClose = days.length > 0 ? days[0].summary.close : null;

  for (let i = 1; i < days.length; i += 1) {
    const entry = days[i];
    const curPreClose = entry.preClose;
    if (lastValidClose !== null && lastValidClose > 0 && curPreClose !== null && curPreClose > 0) {
      const relDiff = Math.abs(curPreClose - lastValidClose) / lastValidClose;
      if (relDiff > EX_DIV_GAP_THRESHOLD) {
        const ratio = curPreClose / lastValidClose;
        exDivDates.push(entry.summary.tradeDate);
        exDivDateSet.add(entry.summary.tradeDate);
        for (let j = 0; j < i; j += 1) {
          forwardFactors[j] *= ratio;
        }
      }
    }
    if (entry.summary.close !== null && entry.summary.close > 0) {
      lastValidClose = entry.summary.close;
    }
  }

  return { forwardFactors, exDivDates, exDivDateSet };
}

function mergeCausalSweepCandidates(days, ledgers, forwardFactors, decimals, keyLevels, coldStartClusterP95) {
  const output = [];
  let rollingBase = null;

  for (let sIdx = 0; sIdx < days.length; sIdx += 1) {
    const sum = days[sIdx].summary;
    const ledger = ledgers[sIdx];
    const f = forwardFactors[sIdx];
    const adjust = f !== 1;
    const scalePrice = p => (adjust ? roundN(p * f, decimals) : p);
    const scalePriceNullable = p => (p === null || p === undefined ? null : scalePrice(p));
    const scaleVwap = p => (adjust ? roundN(p * f, decimals + 1) : p);

    let activeFloorCny;
    let strictFloorCny;
    let priorRangePct;
    if (rollingBase !== null) {
      activeFloorCny = Math.round(Math.max(
        SWEEP_ACTIVE_MIN_ABS_CNY,
        SWEEP_ACTIVE_P95_MULT * rollingBase.p95TickAmt,
        SWEEP_ACTIVE_ADV_BPS * 1e-4 * rollingBase.totalAmountCny,
      ));
      strictFloorCny = Math.round(Math.max(
        SWEEP_STRICT_MIN_ABS_CNY,
        SWEEP_STRICT_P95_MULT * rollingBase.p95TickAmt,
        SWEEP_STRICT_ADV_BPS * 1e-4 * rollingBase.totalAmountCny,
      ));
      priorRangePct = rollingBase.dayRangePct;
    } else {
      const coldFloor = coldStartClusterP95 > 0 ? coldStartClusterP95 : 0;
      activeFloorCny = Math.round(Math.max(SWEEP_ACTIVE_MIN_ABS_CNY, 0.45 * coldFloor));
      strictFloorCny = Math.round(Math.max(SWEEP_STRICT_MIN_ABS_CNY, 0.65 * coldFloor));
      let coldRange = 0.025;
      if (keyLevels !== null && keyLevels.prevHigh !== null && keyLevels.prevLow !== null && keyLevels.prevHigh > keyLevels.prevLow) {
        const denom = ledger.preClose ?? keyLevels.prevClose ?? keyLevels.prevLow;
        if (denom > 0) coldRange = clamp((keyLevels.prevHigh - keyLevels.prevLow) / denom, 0.005, 0.22);
      }
      priorRangePct = coldRange;
    }

    let lastBuySec = -1e9;
    let lastSellSec = -1e9;
    for (let k = 0; k < sum.rawSweeps.length; k += 1) {
      const sw = sum.rawSweeps[k];
      if (sw.amountCny < activeFloorCny) continue;
      const priorRangeFrac = priorRangePct > 0 ? sw.moveFrac / priorRangePct : 1;
      if (priorRangeFrac < SWEEP_ACTIVE_PRIOR_RANGE_FRAC) continue;
      if (sw.side === 1 && (sw.secOfDay - lastBuySec) < SWEEP_COOLDOWN_SEC) continue;
      if (sw.side === -1 && (sw.secOfDay - lastSellSec) < SWEEP_COOLDOWN_SEC) continue;

      const passesStrict = (sw.amountCny >= strictFloorCny && priorRangeFrac >= SWEEP_STRICT_PRIOR_RANGE_FRAC) ? 1 : 0;
      output.push([
        sIdx,
        ledger.startBarIndex + sw.localBarIdx,
        sw.secOfDay,
        sw.durationMs,
        sw.side,
        sw.levelsSwept,
        scalePrice(sw.startPrice),
        scalePrice(sw.endPrice),
        sw.moveBps,
        roundN(priorRangeFrac, 3),
        sw.purity,
        sw.progressRatio,
        sw.volumeHands,
        sw.amountCny,
        sw.deltaHands,
        scaleVwap(sw.vwap),
        scaleVwap(sw.vwapStd),
        sw.vwapZ,
        scalePriceNullable(sw.prevRunHigh),
        scalePriceNullable(sw.prevRunLow),
        activeFloorCny,
        strictFloorCny,
        passesStrict,
      ]);
      if (sw.side === 1) lastBuySec = sw.secOfDay;
      else lastSellSec = sw.secOfDay;
    }

    if (sum.tickCount > 0) {
      if (rollingBase === null) {
        rollingBase = {
          totalAmountCny: sum.totalAmountCny,
          dayRangePct: sum.dayRangePct,
          p95TickAmt: sum.p95TickAmt,
        };
      } else {
        rollingBase = {
          totalAmountCny: 0.35 * sum.totalAmountCny + 0.65 * rollingBase.totalAmountCny,
          dayRangePct: 0.35 * sum.dayRangePct + 0.65 * rollingBase.dayRangePct,
          p95TickAmt: 0.35 * sum.p95TickAmt + 0.65 * rollingBase.p95TickAmt,
        };
      }
    }
  }

  return output.length > MAX_SWEEPS_MERGED ? output.slice(output.length - MAX_SWEEPS_MERGED) : output;
}
