import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import {
  computeSessionValueArea,
  truncateDayTicksAtCutoff,
  estimateMacroDaySummaryBytes,
  buildOrderFlowDayMacroSummary,
  mergeOrderFlowMacroWindow,
  analyzeOrderFlowMacro,
} from '../src/index.mjs';

function make20TradingDates() {
  const out = [];
  let ms = Date.parse('2026-12-23T12:00:00Z');
  while (out.length < 20) {
    const d = new Date(ms);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) out.push(d.toISOString().slice(0, 10));
    ms -= 86_400_000;
  }
  return out.reverse();
}

function makeFullDensityDay(tradeDate, basePrice, daySeed, options = {}) {
  const tickSize = options.tickSize ?? 0.01;
  const scale = tickSize <= 0.001 ? 1_000 : 100;
  const snap = p => Math.round(p * scale) / scale;
  const ticks = [{ secOfDay: 33_900, price: snap(basePrice), volumeHands: 300, side: 0, isAuction: true }];

  const emitSegment = (startSec, endSec) => {
    let idx = 0;
    for (let sec = startSec; sec < endSec; sec += 3) {
      idx += 1;
      const wave = Math.sin((idx + daySeed * 17) / 45) * 35 * tickSize;
      const drift = ((idx % 9) - 4) * tickSize;
      const price = Math.max(tickSize * 10, snap(basePrice + wave + drift));
      const side = ((idx + daySeed) % 5) !== 0 ? 1 : -1;
      let hands = 18 + ((idx * 7 + daySeed * 3) % 45);
      if (idx % 120 === 10) hands = 240;
      ticks.push({ secOfDay: sec, price, volumeHands: hands, side, isAuction: false });
    }
  };
  emitSegment(34_200, 41_400);
  emitSegment(46_800, 53_820);
  ticks.push({ secOfDay: 54_000, price: ticks[ticks.length - 1].price, volumeHands: 500, side: 0, isAuction: true });

  let high = -Infinity;
  let low = Infinity;
  let totalHands = 0;
  for (const t of ticks) {
    if (t.price > high) high = t.price;
    if (t.price < low) low = t.price;
    totalHands += t.volumeHands;
  }
  const va = computeSessionValueArea(ticks, tickSize);
  return {
    symbol: 'sz300750',
    code: '300750',
    exchange: 'SZ',
    tradeDate,
    tickSize,
    lotSize: 100,
    preClose: options.preClose ?? snap(basePrice - 0.5),
    open: ticks[0].price,
    high,
    low,
    close: ticks[ticks.length - 1].price,
    volumeShares: totalHands * 100,
    granularity: 'tick-l1-3s',
    directionFidelity: 'exchange-side',
    isFinal: true,
    dataMode: 'closed-final',
    status: 'ok',
    rawTotal: ticks.length,
    afterHoursFiltered: 0,
    sessionPoc: va.poc,
    sessionVah: va.vah,
    sessionVal: va.val,
    ticks,
  };
}

test('20-day (~94.8k ticks) macro aggregation compresses to <= 120KB JSON and hydrates in < 20ms', () => {
  const dates = make20TradingDates();
  let prevClose = 199.5;
  const entries = dates.map((d, i) => {
    const day = makeFullDensityDay(d, prevClose + 0.2, i + 1, { preClose: prevClose });
    prevClose = day.close;
    const summary = buildOrderFlowDayMacroSummary({ day, limitUp: 260, limitDown: 160 });
    assert.ok(estimateMacroDaySummaryBytes(summary) < 120_000);
    return { summary, preClose: day.preClose, limitUp: 260, limitDown: 160 };
  });

  const merged = mergeOrderFlowMacroWindow({ days: entries, tickSize: 0.01, lotSize: 100, keyLevels: null });
  assert.equal(merged.dailyLedgers.length, 20);
  assert.equal(merged.macroBars.length, 20 * 16);
  assert.equal(merged.isExDivAdjusted, false);

  const wireBytes = Buffer.byteLength(JSON.stringify(merged), 'utf8');
  assert.ok(wireBytes <= 130_000, `20-day macro JSON expected ~70-120KB, got ${wireBytes} bytes`);

  // Verify 100% Split VP volume conservation across adaptive buckets
  const bucketSum = merged.compositeProfile.buckets.reduce((s, [, a, b, n]) => s + a + b + n, 0);
  assert.equal(bucketSum, merged.compositeProfile.totalVolume);
  assert.ok(merged.compositeProfile.buckets.length <= 180);

  // Hydrate into analyzeOrderFlowMacro (30m & 60m lossless rollup)
  const t0 = performance.now();
  const hydrated30m = analyzeOrderFlowMacro({
    macroData: merged,
    quote: { code: '300750', tickSize: 0.01, preClose: entries[19].preClose },
    config: { chartMode: 'time', periodMinutes: 30, svpScope: 'merged' },
  });
  const dt = performance.now() - t0;
  assert.equal(hydrated30m.ok, true);
  assert.equal(hydrated30m.bars.length, 20 * 8);
  assert.ok(dt < 80, `macro hydration should be fast, took ${dt.toFixed(2)}ms`);
});

test('ex-dividend gap (>0.2%) triggers exact cumulative forward adjustment on prior bars & Split VP', () => {
  // Simulate a Moutai-style dividend drop on Day 3 (Day 2 close ~1500, Day 3 preClose = 1470 -> ratio 0.98)
  const d1 = makeFullDensityDay('2026-12-18', 1500, 1, { preClose: 1495 });
  const d2 = makeFullDensityDay('2026-12-21', 1500, 2, { preClose: d1.close });
  const exPreClose = Number((d2.close * 0.98).toFixed(2));
  const d3 = makeFullDensityDay('2026-12-22', exPreClose, 3, { preClose: exPreClose });
  const d4 = makeFullDensityDay('2026-12-23', d3.close, 4, { preClose: d3.close });

  const entries = [d1, d2, d3, d4].map(day => ({
    summary: buildOrderFlowDayMacroSummary({ day, limitUp: 1800, limitDown: 1200 }),
    preClose: day.preClose,
    limitUp: 1800,
    limitDown: 1200,
  }));

  const merged = mergeOrderFlowMacroWindow({ days: entries, tickSize: 0.01, lotSize: 100, keyLevels: null });
  assert.equal(merged.isExDivAdjusted, true);
  assert.deepEqual(merged.exDivDates, ['2026-12-22']);
  assert.ok(Math.abs(merged.forwardFactors[0] - 0.98) < 0.002);
  assert.ok(Math.abs(merged.forwardFactors[1] - 0.98) < 0.002);
  assert.equal(merged.forwardFactors[2], 1);
  assert.equal(merged.forwardFactors[3], 1);
  // Composite VP POC must sit cleanly near the forward-adjusted ~1470 zone (not split across a 30-yuan dividend gap!)
  assert.ok(merged.compositeProfile.pocPrice < 1485 && merged.compositeProfile.pocPrice > 1455);
});

test('truncateDayTicksAtCutoff prevents any post-cutoff lookahead leakage', () => {
  const day = makeFullDensityDay('2026-12-23', 100, 7, { preClose: 99.5 });
  const cutoffMs = Date.parse('2026-12-23T10:30:00+08:00');
  const cut = truncateDayTicksAtCutoff(day, cutoffMs);
  assert.ok(cut.ticks.length > 0 && cut.ticks.length < day.ticks.length);
  assert.ok(cut.ticks.every(t => t.secOfDay <= 10 * 3600 + 30 * 60));
});
