import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_ORDERFLOW_CONFIG,
  TIMELINE_BALL_BASE_PARAMS,
  analyzeOrderFlow,
  analyzeOrderFlowMacro,
  buildTimelineBallsAnalysis,
  decodeOrderFlowTicksResponse,
  computeWindowCostStructure,
  buildRankedKeyLevels,
  computeOrderFlowTrendRegimes,
  detectContinuousSweeps,
  getOrderFlowPalette,
  DEFAULT_ORDERFLOW_LAYERS,
  ORDERFLOW_READING_GUIDE,
  formatBigOrderBallTooltip,
  buildOrderFlowDecisionSummary,
  buildSignalSummaryChips,
  paintOrderFlowFootprint,
  paintOrderFlowTimelineBalls,
  paintOrderFlowSubchart,
  paintOrderFlowOverlayLayer,
  createLiveOrderBookBuffer,
  paintOrderFlowLiquidityHeatmap,
  normalizeVolumeToHands,
  buildOrderFlowDayMacroSummary,
  mergeOrderFlowMacroWindow,
} from '../src/index.mjs';
import { REAL_ASHARE_SAMPLES, SAMPLE_STOCK_LIST } from '../examples/real-a-share-samples.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function createMockCanvas2d() {
  const calls = [];
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '10px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    setLineDash(d) { calls.push(['setLineDash', d]); },
    beginPath() { calls.push('beginPath'); },
    closePath() { calls.push('closePath'); },
    clip() { calls.push('clip'); },
    rect(...a) { calls.push(['rect', ...a]); },
    moveTo(...a) { calls.push(['moveTo', ...a]); },
    lineTo(...a) { calls.push(['lineTo', ...a]); },
    arc(...a) { calls.push(['arc', ...a]); },
    arcTo(...a) { calls.push(['arcTo', ...a]); },
    fill() { calls.push('fill'); },
    stroke() { calls.push('stroke'); },
    fillRect(...a) { calls.push(['fillRect', ...a]); },
    strokeRect(...a) { calls.push(['strokeRect', ...a]); },
    clearRect(...a) { calls.push(['clearRect', ...a]); },
    fillText(...a) { calls.push(['fillText', ...a]); },
    measureText(s) { return { width: String(s || '').length * 6 }; },
  };
}

function tk(time, price, hands, side, extra = {}) {
  return {
    time,
    price,
    volumeHands: hands,
    side,
    tradeSide: side === 1 ? 'buy' : side === -1 ? 'sell' : 'neutral',
    ...extra,
  };
}

test('empty or invalid ticks return honest empty state without fabricating data', () => {
  const r1 = analyzeOrderFlow({ ticks: [], quote: { code: '600519', preClose: 1460 }, keyLevels: { prevHigh: 1480 } });
  assert.equal(r1.ok, false);
  assert.equal(r1.emptyReason, 'no_ticks');
  assert.equal(r1.meta.engineVersion, 'web-base-1.0');
  assert.deepEqual(r1.bars, []);
  assert.equal(r1.decision, null);
  assert.equal(r1.structurePlan, null);
  assert.ok(r1.referenceLevels.some(l => l.key === 'prevHigh' && l.price === 1480));

  const r2 = analyzeOrderFlow({ ticks: [{ price: -5, volumeHands: 10 }, { price: 10, volumeHands: 0 }] });
  assert.equal(r2.ok, false);
  assert.equal(r2.emptyReason, 'no_valid_ticks');
});

test('terminal ratios, zero-bucket anti-spoof, and limit-up cell locking work accurately', () => {
  const exactRes = analyzeOrderFlow({
    ticks: [
      tk('09:30:05', 10.01, 8442, -1),
      tk('09:30:10', 10.00, 26, -1),
      tk('09:30:30', 10.02, 180, 1), tk('09:30:35', 10.02, 160, -1),
      tk('09:30:40', 10.03, 220, 1), tk('09:30:45', 10.03, 190, -1),
      tk('09:31:00', 10.04, 1598, 1),
      tk('09:32:00', 10.05, 4, 1),
      tk('09:45:05', 10.01, 32, -1),
      tk('09:45:10', 10.00, 2514, -1),
      tk('09:45:30', 10.02, 210, 1), tk('09:45:35', 10.02, 180, -1),
      tk('09:45:40', 10.03, 240, 1), tk('09:45:45', 10.03, 195, -1),
      tk('09:46:00', 10.04, 2537, 1),
      tk('09:47:00', 10.05, 3352, 1),
    ],
    config: { chartMode: 'time', periodMinutes: 15, stepFactor: 0.01 },
  });
  assert.equal(exactRes.bars[0].topRatio, 399.50);
  assert.equal(exactRes.bars[0].bottomRatio, 324.69);
  assert.equal(exactRes.bars[0].topRatioFlag, 'small_print');
  assert.equal(exactRes.bars[1].bottomRatio, 0.01);
  assert.equal(exactRes.bars[1].bottomRatioFlag, 'large_print');

  const limitRes = analyzeOrderFlow({
    ticks: [
      tk('09:30:05', 248.60, 40, -1), tk('09:32:00', 248.80, 260, 1),
      tk('09:34:00', 249.00, 320, 1), tk('09:36:00', 249.20, 380, 1),
      tk('09:45:05', 249.00, 40, 1),
      tk('09:46:00', 249.20, 1800, -1),
      tk('09:48:00', 249.31, 1500, -1),
      tk('09:50:00', 249.31, 80, 1),
    ],
    quote: { code: '300750', preClose: 207.76, limitUp: 249.31, limitDown: 166.21 },
    config: { periodMinutes: 15, stepFactor: 0.20, minImbVolume: 20 },
  });
  assert.equal(limitRes.bars[1].hasLimitUpTouch, true);
  assert.equal(limitRes.bars[1].sellImbalanceCount, 0);
});

test('all 3 chart modes (time, range, volume) & lunch/after-hours isolation', () => {
  const ticks = [
    tk('09:25:00', 20.00, 500, 0, { isAuction: true }),
    tk('09:30:05', 20.00, 120, 1),
    tk('09:35:00', 20.04, 150, 1),
    tk('09:40:00', 20.08, 180, -1),
    tk('11:29:50', 20.12, 200, 1),
    tk('13:00:05', 20.14, 210, 1),
    tk('14:55:00', 20.20, 300, 1),
    tk('15:05:00', 20.20, 999, 1), // after-hours must be filtered
  ];
  for (const mode of ['time', 'range', 'volume']) {
    const res = analyzeOrderFlow({
      ticks,
      quote: { code: '000001', preClose: 19.95 },
      config: { chartMode: mode, periodMinutes: 15, rangeTicks: 4, volumeThresholdHands: 300 },
    });
    assert.equal(res.ok, true, `mode=${mode} must succeed`);
    assert.ok(res.bars.length >= 1);
    assert.equal(res.meta.afterHoursFilteredTicks, 1);
    assert.ok(res.bars.every(b => !b.label.startsWith('12:')), `mode=${mode} must have zero lunch phantom bars`);
  }
});

test('causal trend coloring satisfies strict zero-lookahead prefix invariance', () => {
  const sample = REAL_ASHARE_SAMPLES['600519'];
  const decoded = decodeOrderFlowTicksResponse(sample);
  const full = analyzeOrderFlow({
    ticks: decoded.ticks,
    sessions: decoded.sessions,
    quote: decoded.quote,
    keyLevels: decoded.keyLevels,
    config: { chartMode: 'time', periodMinutes: 15 },
  });
  const cut = Math.floor(full.bars.length * 0.6);
  const prefixTrend = computeOrderFlowTrendRegimes(full.bars.slice(0, cut), {
    priceStep: full.meta.priceStep,
    tickSize: full.meta.tickSize,
    sessionCount: 3,
  });
  for (let i = 0; i < cut; i += 1) {
    assert.equal(
      prefixTrend.barStates[i].trendRegime,
      full.bars[i].trendRegime,
      `bar ${i} trendRegime must be prefix-invariant (zero lookahead)`
    );
  }
});

test('base timeline_balls engine produces 241 lunch-free slots & strictly causal B/S balls', () => {
  assert.equal(TIMELINE_BALL_BASE_PARAMS.bucketWindowSec, 30);
  const sample = REAL_ASHARE_SAMPLES['002884'];
  const decoded = decodeOrderFlowTicksResponse(sample);
  const dayDate = '2026-12-21';
  const dayTicks = decoded.ticks.filter(t => t.tradeDate === dayDate);
  const sess = decoded.sessions.find(s => s.tradeDate === dayDate);

  const built = buildTimelineBallsAnalysis(dayTicks, {
    tradeDate: dayDate,
    preClose: sess.preClose,
    limitUp: sess.limitUp,
    limitDown: sess.limitDown,
    tickSize: decoded.quote.tickSize,
  });
  assert.equal(built.timelineBars.length, 241);
  assert.ok(built.timelineBalls.length >= 10, `expected >=10 real big-order balls on 002884 ${dayDate}, got ${built.timelineBalls.length}`);
  assert.deepEqual(built.timelineTurns, [], 'Base edition emits objective balls without proprietary turning-point predictions');
  for (const b of built.timelineBalls) {
    assert.ok(b.archetype === 'b_drive' || b.archetype === 's_normal', `unexpected archetype: ${b.archetype}`);
    const tip = formatBigOrderBallTooltip(b, { tickSize: 0.01, preClose: sess.preClose });
    assert.ok(tip && tip.lines.length >= 3);
  }

  // Strict zero-lookahead prefix check at 11:15:00
  const cutoffSec = 11 * 3600 + 15 * 60;
  const prefixTicks = dayTicks.filter(t => String(t.time || '') <= '11:15:00');
  const prefixBuilt = buildTimelineBallsAnalysis(prefixTicks, {
    tradeDate: dayDate,
    preClose: sess.preClose,
    limitUp: sess.limitUp,
    limitDown: sess.limitDown,
    tickSize: decoded.quote.tickSize,
  });
  const fullPrefixBalls = built.timelineBalls.filter(b => b.secOfDay <= cutoffSec);
  assert.ok(fullPrefixBalls.length > 0, 'should have balls before 11:15:00');
  assert.equal(prefixBuilt.timelineBalls.length, fullPrefixBalls.length, 'online causal ball threshold must be 100% prefix-invariant');
});

test('all 3 real A-share 5-day snapshots run end-to-end across footprint, timeline_balls, macro rollup & Web Canvas2D painters', () => {
  assert.equal(SAMPLE_STOCK_LIST.length, 3);
  for (const item of SAMPLE_STOCK_LIST) {
    const raw = REAL_ASHARE_SAMPLES[item.code];
    assert.ok(raw, `missing sample ${item.code}`);
    const decoded = decodeOrderFlowTicksResponse(raw);
    assert.ok(decoded.ticks.length > 5000);
    assert.equal(decoded.sessions.length, 5);

    // 1. 5-day 15m Footprint + Canvas2D 3-Tier LOD + 4-in-1 Subcharts
    const fp = analyzeOrderFlow({
      ticks: decoded.ticks,
      sessions: decoded.sessions,
      quote: decoded.quote,
      keyLevels: decoded.keyLevels,
      config: { chartMode: 'time', periodMinutes: 15 },
    });
    assert.equal(fp.ok, true);
    assert.equal(fp.bars.length, 80);
    assert.equal(fp.structurePlan, null);
    assert.ok(fp.costStructure && Math.round(fp.costStructure.profitRatioPct + fp.costStructure.trappedRatioPct) === 100);
    assert.ok(buildOrderFlowDecisionSummary(fp).ready);
    assert.ok(Array.isArray(buildSignalSummaryChips(fp)));

    const expectedLods = [
      { count: 80, lod: 'macro_candle' },
      { count: 28, lod: 'profile' },
      { count: 9, lod: 'footprint' },
    ];
    for (const tc of expectedLods) {
      const ctx = createMockCanvas2d();
      const hitMap = paintOrderFlowFootprint(ctx, {
        result: fp,
        width: 1120,
        height: 460,
        dpr: 2,
        applyDprScale: true,
        theme: 'dark',
        colorScheme: 'ashare',
        startIndex: Math.max(0, fp.bars.length - tc.count),
        visibleCount: tc.count,
        layers: DEFAULT_ORDERFLOW_LAYERS,
        orderBook: raw.pankou,
      });
      assert.ok(hitMap && hitMap.bars.length > 0);
      assert.equal(hitMap.lod, tc.lod, `${item.code} visibleCount=${tc.count} expected lod=${tc.lod}, got ${hitMap.lod}`);
      assert.ok(ctx.calls.length > 50);
    }

    for (const subMode of ['cvd', 'flow', 'volume']) {
      const subCtx = createMockCanvas2d();
      const subRes = paintOrderFlowSubchart(subCtx, {
        result: fp,
        subchartMode: subMode,
        width: 1120,
        height: 120,
        dpr: 2,
        applyDprScale: true,
        theme: 'dark',
        colorScheme: 'ashare',
        startIndex: 40,
        visibleCount: 40,
      });
      assert.ok(subRes && subCtx.calls.length > 20);
    }

    // 2. Single-day Timeline + 3s Big-Order Balls + Canvas2D
    const dayTicks = decoded.ticks.filter(t => t.tradeDate === item.defaultDate);
    const daySess = decoded.sessions.find(s => s.tradeDate === item.defaultDate);
    const tb = analyzeOrderFlow({
      ticks: dayTicks,
      sessions: [daySess],
      quote: { ...decoded.quote, tradeDate: daySess.tradeDate, preClose: daySess.preClose, open: daySess.open, limitUp: daySess.limitUp, limitDown: daySess.limitDown },
      keyLevels: decoded.keyLevels,
      config: { chartMode: 'timeline_balls' },
    });
    assert.equal(tb.ok, true);
    const tbCtx = createMockCanvas2d();
    const tbHit = paintOrderFlowTimelineBalls(tbCtx, {
      result: tb,
      width: 1120,
      height: 440,
      dpr: 2,
      applyDprScale: true,
      theme: 'dark',
      colorScheme: 'ashare',
    });
    assert.equal(tbHit.lod, 'timeline_balls');
    assert.ok(tbCtx.calls.length > 50);

    // 3. Macro rollup -> analyzeOrderFlowMacro
    const daySummaries = decoded.sessions.map(s => {
      const sTicks = decoded.ticks.filter(t => t.tradeDate === s.tradeDate);
      return {
        summary: buildOrderFlowDayMacroSummary({
          day: {
            symbol: `${raw.exchange.toLowerCase()}${raw.code}`,
            code: raw.code,
            exchange: raw.exchange,
            tradeDate: s.tradeDate,
            tickSize: raw.tickSize,
            lotSize: raw.lotSize,
            preClose: s.preClose,
            open: s.open,
            high: s.high,
            low: s.low,
            close: s.close,
            volumeShares: s.volumeShares || 0,
            granularity: s.granularity || 'tick-l1-3s',
            directionFidelity: s.directionFidelity || 'exchange-side',
            isFinal: true,
            dataMode: 'closed-final',
            status: 'ok',
            rawTotal: sTicks.length,
            afterHoursFiltered: 0,
            sessionPoc: s.sessionPoc ?? null,
            sessionVah: s.sessionVah ?? null,
            sessionVal: s.sessionVal ?? null,
            ticks: sTicks,
          },
          limitUp: s.limitUp ?? null,
          limitDown: s.limitDown ?? null,
        }),
        preClose: s.preClose ?? null,
        limitUp: s.limitUp ?? null,
        limitDown: s.limitDown ?? null,
      };
    });
    const merged = mergeOrderFlowMacroWindow({
      days: daySummaries,
      tickSize: raw.tickSize,
      lotSize: raw.lotSize,
      keyLevels: raw.keyLevels || null,
    });
    assert.equal(merged.macroBars.length, 80, `${item.code} 5-day 15m macroBars must be exactly 80 (not per-tick exploded!)`);
    const mergedBytes = Buffer.byteLength(JSON.stringify(merged), 'utf8');
    assert.ok(mergedBytes < 45_000, `${item.code} 5-day macro payload must be < 45KB, got ${mergedBytes}B`);
    const hydrated = analyzeOrderFlowMacro({
      macroData: {
        macroBars: merged.macroBars,
        compositeProfile: merged.compositeProfile,
        dailyLedgers: merged.dailyLedgers,
        bigOrderClusters: merged.bigOrderClusters,
        bigOrderClusterStats: merged.bigOrderClusterStats,
        sweepCandidates: merged.sweepCandidates,
        isExDivAdjusted: merged.isExDivAdjusted,
        exDivDates: merged.exDivDates,
      },
      quote: decoded.quote,
      keyLevels: decoded.keyLevels,
      config: { chartMode: 'time', periodMinutes: 30, svpScope: 'merged' },
    });
    assert.equal(hydrated.ok, true);
    assert.ok(hydrated.bars.length > 0);
    assert.ok(hydrated.mergedProfile.buckets.length > 0);

    // 4. Closing 5-Level Book Replay (honest closed_static, zero fabricated heatmap)
    const buf = createLiveOrderBookBuffer({ code: raw.code, tickSize: raw.tickSize });
    const latestSess = decoded.sessions[decoded.sessions.length - 1];
    const latestTb = analyzeOrderFlow({
      ticks: decoded.ticks.filter(t => t.tradeDate === latestSess.tradeDate),
      sessions: [latestSess],
      quote: { ...decoded.quote, tradeDate: latestSess.tradeDate, preClose: latestSess.preClose, open: latestSess.open },
      config: { chartMode: 'timeline_balls' },
    });
    const closedSnap = buf.ingestSnapshot({
      timestamp: Date.parse(`${latestSess.tradeDate}T15:05:00+08:00`),
      isTradingSession: false,
      lastPrice: raw.pankou.current,
      orderBook: raw.pankou,
      trades: [],
    });
    assert.equal(closedSnap.mode, 'closed_static');
    const lbCtx = createMockCanvas2d();
    const lbRes = paintOrderFlowLiquidityHeatmap(lbCtx, {
      liveState: closedSnap,
      intradayReplay: {
        preClose: latestSess.preClose,
        timelineBars: latestTb.timelineBars,
        timelineBalls: latestTb.timelineBalls,
        sweeps: [],
      },
      width: 1120,
      height: 360,
      dpr: 2,
      applyDprScale: true,
      theme: 'dark',
    });
    assert.equal(lbRes.ok, true);
    assert.equal(lbRes.heatmapRectCount, 0, 'closed_static replay MUST never fabricate fake heatmap history');
    assert.equal(lbRes.replayRendered, true);
    assert.ok(lbRes.domRect !== null);
  }
});

test('base edition invariants: equal factor weights, consistent reading guide schema, subchart X-axis alignment & BMP-safe src', () => {
  assert.deepEqual(DEFAULT_ORDERFLOW_CONFIG.decisionFactorWeights, {
    delta_cvd: 25,
    imbalance_stack: 25,
    poc_migration: 25,
    vwap_va: 25,
  });

  // All reading guide sections share uniform .points array schema
  assert.ok(Array.isArray(ORDERFLOW_READING_GUIDE) && ORDERFLOW_READING_GUIDE.length === 9);
  for (const sec of ORDERFLOW_READING_GUIDE) {
    assert.ok(typeof sec.title === 'string' && sec.title.length > 0);
    assert.ok(Array.isArray(sec.points) && sec.points.length > 0, `section ${sec.id} must expose .points array`);
  }

  // Main footprint canvas & subchart X-axes align when given matching layers + orderBook
  const raw = REAL_ASHARE_SAMPLES['600519'];
  const decoded = decodeOrderFlowTicksResponse(raw);
  const fp = analyzeOrderFlow({
    ticks: decoded.ticks,
    sessions: decoded.sessions,
    quote: decoded.quote,
    keyLevels: decoded.keyLevels,
    config: { chartMode: 'time', periodMinutes: 15 },
  });
  const layers = { ...DEFAULT_ORDERFLOW_LAYERS, pctAxis: true };
  const lotSize = raw.lotSize || 100;
  const orderBookHands = {
    asks: raw.pankou.asks.map(l => ({ price: l.price, volume: Math.max(1, Math.round(l.volume / lotSize)) })),
    bids: raw.pankou.bids.map(l => ({ price: l.price, volume: Math.max(1, Math.round(l.volume / lotSize)) })),
  };
  const fpHit = paintOrderFlowFootprint(createMockCanvas2d(), {
    result: fp,
    width: 1120,
    height: 460,
    dpr: 2,
    applyDprScale: true,
    startIndex: 71,
    visibleCount: 9,
    layers,
    orderBook: orderBookHands,
  });
  const subHit = paintOrderFlowSubchart(createMockCanvas2d(), {
    result: fp,
    subchartMode: 'cvd',
    width: 1120,
    height: 125,
    dpr: 2,
    applyDprScale: true,
    startIndex: 71,
    visibleCount: 9,
    layers,
    orderBook: orderBookHands,
  });
  const fpFootprintRight = fpHit.bars[fpHit.bars.length - 1].slotRight;
  assert.ok(Math.abs(fpFootprintRight - subHit.plotRect.right) <= 1, `footprintRight vs subchart right mismatch: ${fpFootprintRight} vs ${subHit.plotRect.right}`);
  assert.ok(Math.abs(fpHit.plotRect.left - subHit.plotRect.left) <= 1, `plotRect.left mismatch: ${fpHit.plotRect.left} vs ${subHit.plotRect.left}`);

  // All src/ files stay pure BMP (zero 4-byte surrogate pairs)
  for (const rel of [
    'src/index.mjs',
    'src/orderflow-engine.mjs',
    'src/orderflow-presentation.mjs',
    'src/orderflow-canvas-painter.mjs',
    'src/orderflow-live-book.mjs',
    'src/orderflow-macro-aggregator.mjs',
  ]) {
    const txt = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.equal(/[\u{10000}-\u{10FFFF}]/u.test(txt), false, `4-byte emoji found in ${rel}`);
  }
});
