// 开盘见（KPJ）盘中实时五档流动性热力图（Bookmap-Lite）共享纯模块
// 零外部依赖，纯 Web HTML5 Canvas 2D 五档盘口流缓冲与盘后五档复盘绘制引擎。

const BOOK_LEVEL_WEIGHTS = Object.freeze([1.0, 0.75, 0.55, 0.40, 0.30]);
const HEAT_ALPHA_TIERS = Object.freeze([0.12, 0.24, 0.38, 0.54, 0.72]);
const TWO_PI = 6.2832;
const SHANGHAI_OFFSET_MS = 8 * 3600 * 1000;

export const LIVE_BOOK_MODE_META = Object.freeze({
  live_recording: Object.freeze({
    mode: 'live_recording',
    label: '盘中实时录制',
    notice: '',
  }),
  live_warming: Object.freeze({
    mode: 'live_warming',
    label: '实时盘口预热中',
    notice: '已接入实时五档，等待连续快照形成流动性轨迹',
  }),
  closed_static: Object.freeze({
    mode: 'closed_static',
    label: '收盘静态五档',
    notice: '非交易时段展示收盘五档快照与最新逐笔',
  }),
  historical_unavailable: Object.freeze({
    mode: 'historical_unavailable',
    label: '历史日期无实时五档',
    notice: '历史交易日不提供实时五档热力，请切换至当日盘中查看',
  }),
});

export const LIVE_WALL_EVENT_META = Object.freeze({
  executed_wall: Object.freeze({
    type: 'executed_wall',
    label: '真吃单',
    askLabel: '买盘真吃单',
    bidLabel: '卖盘砸穿',
    symbol: '◆',
  }),
  pulled_liquidity: Object.freeze({
    type: 'pulled_liquidity',
    label: '疑似撤单',
    askLabel: '上方疑似撤单',
    bidLabel: '托单疑似撤单',
    symbol: '×',
  }),
  mixed_wall_shift: Object.freeze({
    type: 'mixed_wall_shift',
    label: '吃撤并存',
    askLabel: '上方吃撤并存',
    bidLabel: '下方吃撤并存',
    symbol: '◇',
  }),
  live_sweep: Object.freeze({
    type: 'live_sweep',
    label: '实时扫单',
    buyLabel: '实时买扫',
    sellLabel: '实时卖扫',
    buySymbol: '▲',
    sellSymbol: '▼',
  }),
});

export const LIVE_BOOK_PALETTES = Object.freeze({
  light: Object.freeze({
    surface: '#FFFFFF',
    panelBg: '#F8FAFC',
    cardBg: 'rgba(255, 255, 255, 0.94)',
    grid: '#E8EDF3',
    border: '#D5DEE8',
    textPrimary: '#1E293B',
    textSecondary: '#475569',
    textMuted: '#64748B',
    axisText: '#475569',
    // Web Base P0-9：严格遵循 A 股红买绿卖惯例 —— 上方卖盘挂单墙（青绿/阻力），下方买盘挂单墙（红色/支撑）
    askHeatRgb: '14, 138, 99',
    bidHeatRgb: '217, 45, 66',
    askBarFill: 'rgba(14, 138, 99, 0.22)',
    bidBarFill: 'rgba(217, 45, 66, 0.22)',
    askText: '#0B6E4F',
    bidText: '#C81E35',
    priceLine: '#0F172A',
    midLine: 'rgba(71, 85, 105, 0.55)',
    microTick: '#D97706',
    spreadBand: 'rgba(100, 116, 139, 0.10)',
    buyPrint: '#D92D42',
    sellPrint: '#0E8A63',
    executedAsk: '#D92D42',
    executedBid: '#0E8A63',
    pulledWall: '#D97706',
    mixedWall: '#64748B',
    sweepBuy: '#D92D42',
    sweepSell: '#0E8A63',
    cvdUp: '#D92D42',
    cvdDown: '#0E8A63',
    cvdZero: '#CBD5E1',
    badgeLiveBg: 'rgba(14, 138, 99, 0.12)',
    badgeLiveFg: '#0B6E4F',
    badgeWarnBg: 'rgba(217, 119, 6, 0.14)',
    badgeWarnFg: '#B45309',
    badgeMutedBg: 'rgba(100, 116, 139, 0.12)',
    badgeMutedFg: '#475569',
  }),
  dark: Object.freeze({
    surface: '#13161C',
    panelBg: '#1B1F27',
    cardBg: 'rgba(27, 31, 39, 0.94)',
    grid: '#232833',
    border: '#303746',
    textPrimary: '#E5E7EB',
    textSecondary: '#A8B2C1',
    textMuted: '#94A3B8',
    axisText: '#94A3B8',
    // Web Base P0-9：严格遵循 A 股红买绿卖惯例 —— 上方卖盘挂单墙（青绿/阻力），下方买盘挂单墙（红玫/支撑）
    askHeatRgb: '20, 184, 166',
    bidHeatRgb: '244, 63, 94',
    askBarFill: 'rgba(20, 184, 166, 0.28)',
    bidBarFill: 'rgba(244, 63, 94, 0.28)',
    askText: '#5EEAD4',
    bidText: '#FDA4AF',
    priceLine: '#F8FAFC',
    midLine: 'rgba(148, 163, 184, 0.55)',
    microTick: '#FBBF24',
    spreadBand: 'rgba(148, 163, 184, 0.12)',
    buyPrint: '#FF6B78',
    sellPrint: '#2DD4BF',
    executedAsk: '#FF6B78',
    executedBid: '#2DD4BF',
    pulledWall: '#FBBF24',
    mixedWall: '#94A3B8',
    sweepBuy: '#FF6B78',
    sweepSell: '#2DD4BF',
    cvdUp: '#FF6B78',
    cvdDown: '#2DD4BF',
    cvdZero: '#334155',
    badgeLiveBg: 'rgba(20, 184, 166, 0.18)',
    badgeLiveFg: '#5EEAD4',
    badgeWarnBg: 'rgba(251, 191, 36, 0.18)',
    badgeWarnFg: '#FCD34D',
    badgeMutedBg: 'rgba(148, 163, 184, 0.16)',
    badgeMutedFg: '#CBD5E1',
  }),
});

export function getLiveBookPalette(theme = 'light') {
  return theme === 'dark' ? LIVE_BOOK_PALETTES.dark : LIVE_BOOK_PALETTES.light;
}

export function createLiveOrderBookBuffer(options = {}) {
  const cfg = normalizeBufferOptions(options);
  let snapshots = [];
  let latestBook = null;
  let recentTape = [];
  let wallEvents = [];
  let seenTradeKeys = new Set();
  let seenTradeOrder = [];
  let rollingCvdHands = 0;
  let lastPrice = null;
  let isTradingSession = true;
  let isHistoricalDate = false;
  let snapSeq = 0;
  let tradeSeq = 0;
  let eventSeq = 0;
  let lastSweepSignature = '';
  let updatedAt = null;
  let cachedSnapshot = null;

  function reset(nextOptions = null) {
    if (nextOptions && typeof nextOptions === 'object') {
      Object.assign(cfg, normalizeBufferOptions({ ...cfg, ...nextOptions }));
    }
    snapshots = [];
    latestBook = null;
    recentTape = [];
    wallEvents = [];
    seenTradeKeys = new Set();
    seenTradeOrder = [];
    rollingCvdHands = 0;
    lastPrice = null;
    isTradingSession = true;
    isHistoricalDate = false;
    snapSeq = 0;
    tradeSeq = 0;
    eventSeq = 0;
    lastSweepSignature = '';
    updatedAt = null;
    cachedSnapshot = null;
    return getSnapshot();
  }

  function ingestSnapshot(input = {}) {
    if (!input || typeof input !== 'object') return getSnapshot();
    cachedSnapshot = null;

    const hist = input.isHistoricalDate === true;
    const trading = input.isTradingSession !== false;
    isHistoricalDate = hist;
    isTradingSession = trading;

    if (hist) {
      snapshots = [];
      latestBook = null;
      recentTape = [];
      wallEvents = [];
      seenTradeKeys.clear();
      seenTradeOrder = [];
      rollingCvdHands = 0;
      lastPrice = null;
      updatedAt = null;
      return getSnapshot();
    }

    const fallbackTs = resolveSnapshotTimestamp(input, latestBook ? latestBook.ts + 1000 : Date.now());
    snapSeq += 1;

    const newlyAddedTrades = ingestTradeList(
      input.trades,
      fallbackTs,
      cfg,
      snapSeq,
      () => {
        tradeSeq += 1;
        return tradeSeq;
      },
      seenTradeKeys,
      seenTradeOrder,
      recentTape,
    );
    if (newlyAddedTrades.length > 0) {
      for (let i = 0; i < newlyAddedTrades.length; i += 1) {
        const t = newlyAddedTrades[i];
        if (t.side === 1) rollingCvdHands += t.volumeHands;
        else if (t.side === -1) rollingCvdHands -= t.volumeHands;
      }
      const newestTrade = newlyAddedTrades[newlyAddedTrades.length - 1];
      if (newestTrade && newestTrade.price > 0) lastPrice = newestTrade.price;
      trimTape(recentTape, cfg.maxTapeItems);
    }

    const explicitLast = finitePositive(input.lastPrice ?? input.orderBook?.current ?? input.orderBook?.latest);
    if (explicitLast !== null) lastPrice = roundTo(explicitLast, cfg.priceDecimals);

    const parsedBook = normalizeOrderBook(input.orderBook, cfg);
    if (!parsedBook) {
      if (trading && newlyAddedTrades.length > 0) {
        detectLiveSweepAndRecord(newlyAddedTrades);
      }
      updatedAt = fallbackTs;
      return getSnapshot();
    }

    const metrics = computeBookMetrics(parsedBook, cfg);
    const effectiveLast = lastPrice ?? metrics.midPrice;
    const snapTapeRefTs = !trading && recentTape.length > 0 ? recentTape[0].ts : fallbackTs;
    const tapeImb = computeTapeImbalance(recentTape, snapTapeRefTs, cfg.tapeWindowMs);
    const snap = Object.freeze({
      seq: snapSeq,
      ts: fallbackTs,
      timeLabel: formatClockShanghai(fallbackTs),
      bids: parsedBook.bids,
      asks: parsedBook.asks,
      bestBid: metrics.bestBid,
      bestAsk: metrics.bestAsk,
      midPrice: metrics.midPrice,
      spread: metrics.spread,
      spreadTicks: metrics.spreadTicks,
      microPrice: metrics.microPrice,
      bookImbalance: metrics.bookImbalance,
      tapeImbalance: tapeImb,
      lastPrice: effectiveLast,
      rollingCvdHands,
      totalBidHands: metrics.totalBidHands,
      totalAskHands: metrics.totalAskHands,
      maxVolHands: metrics.maxVolHands,
    });

    latestBook = snap;
    updatedAt = fallbackTs;

    if (!trading) {
      return getSnapshot();
    }

    const prevSnap = snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
    if (prevSnap && snap.ts < prevSnap.ts) {
      return getSnapshot();
    }
    if (prevSnap && snap.ts === prevSnap.ts && isIdenticalBook(prevSnap, snap)) {
      return getSnapshot();
    }

    if (prevSnap) {
      const p75 = computeWallP75Hands(snapshots, cfg);
      const detected = detectWallChangeEvents(prevSnap, snap, recentTape, p75, cfg, () => {
        eventSeq += 1;
        return `we-${snap.seq}-${eventSeq}`;
      });
      for (let i = 0; i < detected.length; i += 1) {
        wallEvents.unshift(detected[i]);
      }
    }

    if (newlyAddedTrades.length > 0) {
      detectLiveSweepAndRecord(newlyAddedTrades);
    }

    snapshots.push(snap);
    if (snapshots.length > cfg.maxSnapshots) {
      snapshots.splice(0, snapshots.length - cfg.maxSnapshots);
    }
    if (wallEvents.length > cfg.maxEvents) {
      wallEvents.length = cfg.maxEvents;
    }

    return getSnapshot();
  }

  function detectLiveSweepAndRecord(newlyAddedTrades) {
    const sweep = detectLiveTapeSweep(recentTape, newlyAddedTrades, cfg, lastSweepSignature, () => {
      eventSeq += 1;
      return `sw-${snapSeq}-${eventSeq}`;
    });
    if (sweep) {
      lastSweepSignature = sweep.signature;
      wallEvents.unshift(sweep.event);
      if (wallEvents.length > cfg.maxEvents) wallEvents.length = cfg.maxEvents;
    }
  }

  function getSnapshot() {
    if (cachedSnapshot) return cachedSnapshot;

    const mode = resolveMode(isHistoricalDate, isTradingSession, snapshots.length);
    const modeMeta = LIVE_BOOK_MODE_META[mode];
    const book = mode === 'historical_unavailable' ? null : latestBook;
    const series = mode === 'live_recording' || mode === 'live_warming' ? snapshots.slice() : [];
    const tapeSlice = mode === 'historical_unavailable' ? [] : recentTape.slice();
    const eventsSlice = mode === 'historical_unavailable' ? [] : wallEvents.slice();

    const refTs = ((!isTradingSession || mode === 'closed_static') && tapeSlice.length > 0)
      ? tapeSlice[0].ts
      : (book ? book.ts : (tapeSlice.length > 0 ? tapeSlice[0].ts : (updatedAt || 0)));
    const tapeImbalance = book || tapeSlice.length > 0
      ? computeTapeImbalance(tapeSlice, refTs, cfg.tapeWindowMs)
      : 0;
    const bookImbalance = book ? book.bookImbalance : 0;
    const domLevels = book
      ? Object.freeze({
          asks: book.asks,
          bids: book.bids,
          bestAsk: book.bestAsk,
          bestBid: book.bestBid,
          maxVolHands: book.maxVolHands,
          totalBidHands: book.totalBidHands,
          totalAskHands: book.totalAskHands,
        })
      : Object.freeze({
          asks: Object.freeze([]),
          bids: Object.freeze([]),
          bestAsk: null,
          bestBid: null,
          maxVolHands: 0,
          totalBidHands: 0,
          totalAskHands: 0,
        });

    const wallP75Hands = series.length > 0
      ? computeWallP75Hands(series, cfg)
      : (book ? computeSingleBookP75(book, cfg) : cfg.minWallHands);
    const maxLevelVolHands = computeMaxLevelVol(series, book);
    const priceRange = computePriceRange(series, book, lastPrice, cfg.tickSize, cfg.priceDecimals);
    const regime = classifyBookRegime(bookImbalance, tapeImbalance);

    cachedSnapshot = Object.freeze({
      code: cfg.code,
      mode,
      modeLabel: modeMeta.label,
      marketNotice: modeMeta.notice,
      snapshotCount: series.length,
      maxSnapshots: cfg.maxSnapshots,
      priceDecimals: cfg.priceDecimals,
      tickSize: cfg.tickSize,
      lotSize: cfg.lotSize,
      isTradingSession,
      isHistoricalDate,
      updatedAt,
      bookImbalance,
      tapeImbalance,
      spread: book ? book.spread : null,
      spreadTicks: book ? book.spreadTicks : null,
      midPrice: book ? book.midPrice : null,
      microPrice: book ? book.microPrice : null,
      lastPrice: book ? book.lastPrice : lastPrice,
      latestPrice: book ? book.lastPrice : lastPrice,
      rollingCvdHands,
      wallP75Hands,
      maxLevelVolHands,
      regime,
      domLevels,
      latestBook: book,
      recentTape: Object.freeze(tapeSlice),
      tape: Object.freeze(tapeSlice),
      wallEvents: Object.freeze(eventsSlice),
      events: Object.freeze(eventsSlice),
      heatmapSeries: Object.freeze(series),
      snapshots: Object.freeze(series),
      priceRange,
    });
    return cachedSnapshot;
  }

  return {
    ingestSnapshot,
    getSnapshot,
    getState: getSnapshot,
    reset,
  };
}

export function paintOrderFlowLiquidityHeatmap(rawCtx, state = {}) {
  if (!rawCtx) return { ok: false, reason: 'no_context' };

  const width = Math.max(120, Math.floor(Number(state.width) || 640));
  const height = Math.max(110, Math.floor(Number(state.height) || 300));
  const dpr = Math.max(1, Number(state.dpr) || 1);
  const isCompactMode = false;
  const scale = state.applyDprScale ? dpr : 1;
  const ctx = adaptContext(rawCtx, scale);
  const c = getLiveBookPalette(state.theme === 'dark' ? 'dark' : 'light');

  const live = state.liveState || state.data || state;
  const mode = live.mode || 'closed_static';
  const series = Array.isArray(live.heatmapSeries)
    ? live.heatmapSeries
    : (Array.isArray(live.snapshots) ? live.snapshots : []);
  const dom = live.domLevels || live.latestBook || null;
  const wallEvents = Array.isArray(live.wallEvents)
    ? live.wallEvents
    : (Array.isArray(live.events) ? live.events : []);
  const recentTape = Array.isArray(live.recentTape)
    ? live.recentTape
    : (Array.isArray(live.tape) ? live.tape : []);
  const decimals = Number.isInteger(live.priceDecimals) ? live.priceDecimals : 2;
  const tickSize = Number.isFinite(Number(live.tickSize)) && Number(live.tickSize) > 0
    ? Number(live.tickSize)
    : Math.pow(10, -decimals);

  // 清空并铺底
  ctx.setFillStyle(c.surface);
  ctx.fillRect(0, 0, width, height);

  const isCompact = width < 480;
  const headerH = 22;
  const padLeft = 6;
  const padRight = 6;
  const intradayReplay = state.intradayReplay || live.intradayReplay || null;
  const replayBarsRaw = Array.isArray(intradayReplay?.timelineBars)
    ? intradayReplay.timelineBars.filter(b => b && !b.isFuture && Number.isFinite(Number(b.close)))
    : (Array.isArray(intradayReplay?.bars) ? intradayReplay.bars.filter(b => b && !b.isFuture && Number.isFinite(Number(b.close))) : []);
  const replayBallsRaw = Array.isArray(intradayReplay?.timelineBalls)
    ? intradayReplay.timelineBalls
    : (Array.isArray(intradayReplay?.bigOrderBalls) ? intradayReplay.bigOrderBalls : (Array.isArray(intradayReplay?.balls) ? intradayReplay.balls : []));
  const replaySweepsRaw = Array.isArray(intradayReplay?.sweeps) ? intradayReplay.sweeps : [];
  const hasClosedReplay = mode === 'closed_static' && (replayBarsRaw.length >= 2 || replayBallsRaw.length > 0);

  const xAxisH = (mode === 'live_recording' || hasClosedReplay) ? 16 : 8;
  const showMiniCvd = state.showMiniCvd !== false
    && mode === 'live_recording'
    && series.length >= 2
    && height >= 200;
  const cvdH = showMiniCvd ? Math.max(40, Math.min(58, Math.round(height * 0.21))) : 0;
  const hasDom = mode !== 'historical_unavailable'
    && dom
    && ((dom.asks && dom.asks.length > 0) || (dom.bids && dom.bids.length > 0));
  const domW = hasDom ? (isCompact ? 92 : 118) : 0;
  const domGap = hasDom ? 4 : 0;

  const heatRect = {
    left: padLeft,
    top: headerH + 2,
    right: Math.max(padLeft + 40, width - padRight - domW - domGap),
    bottom: Math.max(headerH + 40, height - cvdH - xAxisH - 4),
  };
  const domRect = hasDom
    ? { left: heatRect.right + domGap, top: heatRect.top, right: width - padRight, bottom: heatRect.bottom }
    : null;
  const cvdRect = showMiniCvd
    ? { left: heatRect.left, top: heatRect.bottom + xAxisH + 2, right: heatRect.right, bottom: height - 4 }
    : null;

  paintHeaderStrip(ctx, c, width, headerH, live, mode, decimals, isCompact, {
    hasClosedReplay,
    hideModeBadge: state.hideModeBadge === true,
  });

  if (mode === 'historical_unavailable') {
    paintNoticeOverlay(
      ctx,
      c,
      { left: padLeft, top: headerH + 4, right: width - padRight, bottom: height - 6 },
      '历史交易日无实时五档热力',
      live.marketNotice || LIVE_BOOK_MODE_META.historical_unavailable.notice,
      isCompact,
    );
    return {
      ok: true,
      mode,
      width,
      height,
      colCount: 0,
      heatmapRectCount: 0,
      priceRange: null,
      heatRect,
      domRect: null,
      cvdRect: null,
      markers: [],
    };
  }

  const priceRange = live.priceRange || computePriceRange(series, dom, live.lastPrice, tickSize, decimals);
  if (!priceRange || !(priceRange.max > priceRange.min)) {
    paintNoticeOverlay(
      ctx,
      c,
      heatRect,
      mode === 'closed_static' ? '收盘静态五档' : '等待实时五档接入',
      live.marketNotice || '暂无有效五档挂单数据',
      isCompact,
    );
    return {
      ok: true,
      mode,
      width,
      height,
      colCount: 0,
      heatmapRectCount: 0,
      priceRange: null,
      heatRect,
      domRect,
      cvdRect,
      markers: [],
    };
  }

  const heatH = Math.max(20, heatRect.bottom - heatRect.top);
  const heatW = Math.max(40, heatRect.right - heatRect.left);
  const minP = priceRange.min;
  const maxP = priceRange.max;
  const spanP = Math.max(tickSize * 2, maxP - minP);
  const priceToY = p => heatRect.top + ((maxP - p) / spanP) * heatH;
  const rowH = Math.max(2.5, Math.min(18, (tickSize / spanP) * heatH * 0.88));

  // 背景网格线（热力区与 DOM 共用水平价位网格）
  paintPriceGrid(ctx, c, heatRect, domRect, minP, maxP, priceToY, decimals, isCompact);

  let colCount = 0;
  let heatmapRectCount = 0;
  let replayRendered = false;
  let replayBarCount = 0;
  let replayBallCount = 0;
  let replaySweepCount = 0;
  const renderedMarkers = [];

  if (mode === 'live_recording' && series.length >= 2) {
    const maxCols = Math.max(60, Math.min(180, Number(state.maxDesktopColumns) || 180));
    const buckets = bucketSnapshotsForHeatmap(series, maxCols);
    colCount = buckets.length;

    heatmapRectCount = paintHeatmapBandsRle(
      ctx,
      c,
      buckets,
      heatRect,
      priceToY,
      rowH,
      isCompactMode,
    );

    paintPriceTrajectory(ctx, c, buckets, recentTape, heatRect, priceToY, isCompactMode);

    const drawn = paintWallEventMarkers(
      ctx,
      c,
      wallEvents,
      buckets,
      heatRect,
      priceToY,
      minP,
      maxP,
      isCompactMode,
      isCompact,
    );
    for (let i = 0; i < drawn.length; i += 1) renderedMarkers.push(drawn[i]);

    paintTimeAxis(ctx, c, buckets, heatRect, isCompact);

    if (cvdRect) {
      paintMiniRollingCvd(ctx, c, buckets, cvdRect, live.rollingCvdHands, isCompact);
    }
  } else if (hasClosedReplay) {
    // Web Base P0-6：收盘静态态左侧诚实渲染当日真实分时曲线 + 3S 大单球/扫单复盘（零伪造历史流动性热力带！）
    const rp = paintClosedIntradayReplay(ctx, c, {
      heatRect,
      bars: replayBarsRaw,
      balls: replayBallsRaw,
      sweeps: replaySweepsRaw,
      preClose: finitePositive(intradayReplay?.preClose),
      lastPrice: finitePositive(live.lastPrice ?? dom?.bestBid ?? dom?.bestAsk),
      tickSize,
      decimals,
      isCompactMode,
      isCompact,
    });
    replayRendered = rp.rendered;
    replayBarCount = rp.barCount;
    replayBallCount = rp.ballCount;
    replaySweepCount = rp.sweepCount;
  } else {
    // 非交易时段无复盘数据 / 预热单帧：诚实画干净底板与提示，绝不伪造热力带
    const lp = finitePositive(live.lastPrice ?? dom?.bestBid ?? dom?.bestAsk);
    if (lp !== null && lp >= minP && lp <= maxP) {
      const ly = priceToY(lp);
      ctx.save();
      ctx.setStrokeStyle(c.midLine);
      ctx.setLineWidth(1);
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(heatRect.left, ly);
      ctx.lineTo(heatRect.right, ly);
      ctx.stroke();
      ctx.restore();
    }
    const cardTitle = mode === 'live_warming' ? '实时五档热力预热中' : '盘中实时录制五档流动性热力';
    const cardSub = live.marketNotice || LIVE_BOOK_MODE_META[mode]?.notice || '';
    paintNoticeOverlay(ctx, c, heatRect, cardTitle, cardSub, isCompact);
  }

  // 右侧实时五档 DOM 水平条 + 价梯（与热力区像素级对齐）
  if (domRect && hasDom) {
    paintRightDomLadder(ctx, c, dom, live.microPrice, domRect, priceToY, rowH, decimals, isCompact);
  }

  return {
    ok: true,
    mode,
    width,
    height,
    colCount,
    heatmapRectCount,
    replayRendered,
    replayBarCount,
    replayBallCount,
    replaySweepCount,
    priceRange,
    heatRect,
    domRect,
    cvdRect,
    markers: renderedMarkers,
  };
}

// ============================================================================
// 入口归一化与量化计算（单入口校验，内部只传已定型数值）
// ============================================================================

function normalizeBufferOptions(options) {
  const tickRaw = Number(options.tickSize);
  const decRaw = Number(options.priceDecimals);
  const tickSize = Number.isFinite(tickRaw) && tickRaw > 0 ? tickRaw : 0.01;
  const priceDecimals = Number.isInteger(decRaw) && decRaw >= 0 && decRaw <= 4
    ? decRaw
    : (tickSize < 0.01 ? 3 : 2);
  const lotRaw = Number(options.lotSize);
  const lotSize = Number.isFinite(lotRaw) && lotRaw > 0 ? lotRaw : 100;
  const maxSnapRaw = Number(options.maxSnapshots);
  const maxSnapshots = Number.isFinite(maxSnapRaw) && maxSnapRaw >= 2
    ? Math.floor(maxSnapRaw)
    : 180;
  const minWallRaw = Number(options.minWallHands);
  const minWallHands = Number.isFinite(minWallRaw) && minWallRaw >= 1
    ? Math.floor(minWallRaw)
    : 50;
  const dropRatioRaw = Number(options.wallDropRatio);
  const wallDropRatio = Number.isFinite(dropRatioRaw) && dropRatioRaw > 0 && dropRatioRaw < 1
    ? dropRatioRaw
    : 0.40;
  const pctRankRaw = Number(options.wallMinPctRank);
  const wallMinPctRank = Number.isFinite(pctRankRaw) && pctRankRaw > 0 && pctRankRaw < 1
    ? pctRankRaw
    : 0.75;
  const tapeWindowRaw = Number(options.tapeWindowMs);
  const tapeWindowMs = Number.isFinite(tapeWindowRaw) && tapeWindowRaw >= 1000
    ? tapeWindowRaw
    : 30_000;
  const sweepWindowRaw = Number(options.sweepWindowMs);
  const sweepWindowMs = Number.isFinite(sweepWindowRaw) && sweepWindowRaw >= 1000
    ? sweepWindowRaw
    : 10_000;
  const maxTapeRaw = Number(options.maxTapeItems);
  const maxTapeItems = Number.isFinite(maxTapeRaw) && maxTapeRaw >= 10 ? Math.floor(maxTapeRaw) : 80;
  const maxEventsRaw = Number(options.maxEvents);
  const maxEvents = Number.isFinite(maxEventsRaw) && maxEventsRaw >= 5 ? Math.floor(maxEventsRaw) : 60;

  return {
    code: String(options.code || '').trim(),
    tickSize,
    priceDecimals,
    lotSize,
    maxSnapshots,
    minWallHands,
    wallDropRatio,
    wallMinPctRank,
    tapeWindowMs,
    sweepWindowMs,
    maxTapeItems,
    maxEvents,
    defaultVolumeUnit: options.volumeUnit === 'hands' ? 'hands' : 'shares',
  };
}

function finitePositive(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function roundTo(v, decimals) {
  const f = Math.pow(10, decimals);
  return Math.round(v * f) / f;
}

export function normalizeVolumeToHands(rawItem, lotSize = 100, defaultUnit = 'shares') {
  if (rawItem == null || typeof rawItem !== 'object') return 0;

  const explicitHands = Number(rawItem.volumeHands ?? rawItem.hands ?? rawItem.lots);
  if (Number.isFinite(explicitHands) && explicitHands >= 0) {
    return explicitHands === 0 ? 0 : Math.max(1, Math.round(explicitHands));
  }

  const explicitShares = Number(rawItem.volumeShares);
  if (Number.isFinite(explicitShares) && explicitShares >= 0) {
    return explicitShares === 0 ? 0 : Math.max(1, Math.round(explicitShares / lotSize));
  }

  const rawVol = Number(rawItem.volume ?? rawItem.vol ?? rawItem.size);
  if (!Number.isFinite(rawVol) || rawVol <= 0) return 0;
  const unit = rawItem.volumeUnit || rawItem.unit || defaultUnit;
  if (unit === 'hands' || unit === 'lots') {
    return Math.max(1, Math.round(rawVol));
  }
  return Math.max(1, Math.round(rawVol / lotSize));
}

function normalizeBookSide(rows, isBid, cfg) {
  if (!Array.isArray(rows) || rows.length === 0) return Object.freeze([]);
  const byPrice = new Map();
  for (let i = 0; i < rows.length; i += 1) {
    const item = rows[i];
    if (!item || typeof item !== 'object') continue;
    const rawPrice = finitePositive(item.price);
    if (rawPrice === null) continue;
    const hands = normalizeVolumeToHands(item, cfg.lotSize, cfg.defaultVolumeUnit);
    if (hands <= 0) continue;
    const price = roundTo(rawPrice, cfg.priceDecimals);
    byPrice.set(price, (byPrice.get(price) || 0) + hands);
  }
  const merged = [];
  for (const [price, volumeHands] of byPrice.entries()) {
    merged.push({ price, volumeHands });
  }
  merged.sort((a, b) => (isBid ? b.price - a.price : a.price - b.price));
  const top5 = merged.slice(0, 5).map((r, idx) => Object.freeze({
    level: idx + 1,
    price: r.price,
    volumeHands: r.volumeHands,
  }));
  return Object.freeze(top5);
}

function normalizeOrderBook(orderBook, cfg) {
  if (!orderBook || typeof orderBook !== 'object') return null;
  const bids = normalizeBookSide(orderBook.bids, true, cfg);
  const asks = normalizeBookSide(orderBook.asks, false, cfg);
  if (bids.length === 0 && asks.length === 0) return null;
  return { bids, asks };
}

function normalizeTradeSide(raw) {
  if (raw === 1 || raw === '1') return 1;
  if (raw === -1 || raw === '-1') return -1;
  if (raw === 0 || raw === '0' || raw == null) return 0;
  const s = String(raw).trim().toLowerCase();
  if (s === 'buy' || s === 'b' || s === '买' || s === 'up') return 1;
  if (s === 'sell' || s === 's' || s === '卖' || s === 'down') return -1;
  return 0;
}

function resolveSnapshotTimestamp(input, fallbackMs) {
  const candidates = [input.timestamp, input.ts, input.orderBook?.timestamp, input.orderBook?.ts, input.orderBook?.fetchedAt];
  for (let i = 0; i < candidates.length; i += 1) {
    const parsed = parseTimestampValue(candidates[i], fallbackMs);
    if (parsed !== null) return parsed;
  }
  return fallbackMs;
}

function parseTimestampValue(val, refMs) {
  if (val == null || val === '') return null;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val < 0) return null;
    if (val >= 1e9 && val < 1e12) return Math.round(val * 1000);
    return Math.round(val);
  }
  const s = String(val).trim();
  if (!s) return null;
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) {
    return parseClockOnRefDay(s, refMs);
  }
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

function parseClockOnRefDay(clockStr, refMs) {
  const parts = clockStr.split(':');
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  const ss = Number(parts[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || !Number.isFinite(ss)) return null;
  const shMs = refMs + SHANGHAI_OFFSET_MS;
  const dayStartUtc = Math.floor(shMs / 86_400_000) * 86_400_000 - SHANGHAI_OFFSET_MS;
  return dayStartUtc + (hh * 3600 + mm * 60 + ss) * 1000;
}

function formatClockShanghai(tsMs) {
  const shifted = Math.floor(tsMs) + SHANGHAI_OFFSET_MS;
  const dayMs = ((shifted % 86_400_000) + 86_400_000) % 86_400_000;
  const totalSec = Math.floor(dayMs / 1000);
  const hh = String(Math.floor(totalSec / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function ingestTradeList(trades, fallbackTs, cfg, snapSeq, nextTradeSeq, seenKeys, seenOrder, tapeOut) {
  if (!Array.isArray(trades) || trades.length === 0) return [];
  const normalized = [];
  const batchSigCounts = new Map();
  for (let i = 0; i < trades.length; i += 1) {
    const raw = trades[i];
    if (!raw || typeof raw !== 'object') continue;
    const rawPrice = finitePositive(raw.price);
    if (rawPrice === null) continue;
    const volumeHands = normalizeVolumeToHands(raw, cfg.lotSize, cfg.defaultVolumeUnit);
    if (volumeHands <= 0) continue;

    const price = roundTo(rawPrice, cfg.priceDecimals);
    const side = normalizeTradeSide(raw.side ?? raw.tradeSide ?? raw.direction ?? raw.bs);
    const ts = parseTimestampValue(raw.timestamp ?? raw.ts ?? raw.tradeTime ?? raw.time, fallbackTs) ?? fallbackTs;
    const timeLabel = typeof raw.time === 'string' && /^\d{2}:\d{2}:\d{2}$/.test(raw.time)
      ? raw.time
      : formatClockShanghai(ts);
    let key;
    if (raw.id != null && String(raw.id).trim() !== '') {
      key = `id:${raw.id}`;
    } else {
      const baseSig = `${ts}|${timeLabel}|${price}|${volumeHands}|${side}`;
      const occ = batchSigCounts.get(baseSig) || 0;
      batchSigCounts.set(baseSig, occ + 1);
      key = `${baseSig}#${occ}`;
    }

    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    seenOrder.push(key);
    if (seenOrder.length > 600) {
      const oldest = seenOrder.shift();
      seenKeys.delete(oldest);
    }

    normalized.push(Object.freeze({
      id: key,
      seq: nextTradeSeq(),
      ts,
      timeLabel,
      price,
      volumeHands,
      amountCny: Math.round(price * volumeHands * cfg.lotSize),
      side,
      ingestedAtSnapSeq: snapSeq,
    }));
  }

  if (normalized.length === 0) return [];
  normalized.sort((a, b) => a.ts - b.ts || a.seq - b.seq);

  // recentTape 保持最新在前
  for (let i = 0; i < normalized.length; i += 1) {
    tapeOut.unshift(normalized[i]);
  }
  tapeOut.sort((a, b) => b.ts - a.ts || b.seq - a.seq);
  return normalized;
}

function trimTape(tape, maxItems) {
  if (tape.length > maxItems) tape.length = maxItems;
}

function computeBookMetrics(book, cfg) {
  const bestBid = book.bids.length > 0 ? book.bids[0].price : null;
  const bestAsk = book.asks.length > 0 ? book.asks[0].price : null;
  const bid1Vol = book.bids.length > 0 ? book.bids[0].volumeHands : 0;
  const ask1Vol = book.asks.length > 0 ? book.asks[0].volumeHands : 0;

  let midPrice = null;
  let spread = null;
  let spreadTicks = null;
  let microPrice = null;

  if (bestBid !== null && bestAsk !== null) {
    midPrice = roundTo((bestBid + bestAsk) / 2, cfg.priceDecimals + 1);
    spread = roundTo(Math.max(0, bestAsk - bestBid), cfg.priceDecimals);
    spreadTicks = Math.round(spread / cfg.tickSize);
    const topSum = bid1Vol + ask1Vol;
    if (topSum > 0) {
      microPrice = roundTo((bestBid * ask1Vol + bestAsk * bid1Vol) / topSum, cfg.priceDecimals + 2);
    } else {
      microPrice = midPrice;
    }
  } else {
    midPrice = bestBid ?? bestAsk;
    microPrice = midPrice;
  }

  let wBid = 0;
  let wAsk = 0;
  let totalBidHands = 0;
  let totalAskHands = 0;
  let maxVolHands = 0;

  for (let i = 0; i < book.bids.length; i += 1) {
    const v = book.bids[i].volumeHands;
    const w = BOOK_LEVEL_WEIGHTS[i] ?? 0.30;
    wBid += w * v;
    totalBidHands += v;
    if (v > maxVolHands) maxVolHands = v;
  }
  for (let i = 0; i < book.asks.length; i += 1) {
    const v = book.asks[i].volumeHands;
    const w = BOOK_LEVEL_WEIGHTS[i] ?? 0.30;
    wAsk += w * v;
    totalAskHands += v;
    if (v > maxVolHands) maxVolHands = v;
  }

  const wSum = wBid + wAsk;
  const bookImbalance = wSum > 0 ? roundTo((wBid - wAsk) / wSum, 4) : 0;

  return {
    bestBid,
    bestAsk,
    midPrice,
    spread,
    spreadTicks,
    microPrice,
    bookImbalance,
    totalBidHands,
    totalAskHands,
    maxVolHands,
  };
}

function computeTapeImbalance(tape, refTs, windowMs) {
  if (!tape.length) return 0;
  const cutoff = refTs - windowMs;
  let buyVol = 0;
  let sellVol = 0;
  for (let i = 0; i < tape.length; i += 1) {
    const t = tape[i];
    if (t.ts < cutoff) break;
    if (t.side === 1) buyVol += t.volumeHands;
    else if (t.side === -1) sellVol += t.volumeHands;
  }
  const total = buyVol + sellVol;
  return total > 0 ? roundTo((buyVol - sellVol) / total, 4) : 0;
}

function isIdenticalBook(a, b) {
  if (a.bids.length !== b.bids.length || a.asks.length !== b.asks.length) return false;
  for (let i = 0; i < a.bids.length; i += 1) {
    if (a.bids[i].price !== b.bids[i].price || a.bids[i].volumeHands !== b.bids[i].volumeHands) return false;
  }
  for (let i = 0; i < a.asks.length; i += 1) {
    if (a.asks[i].price !== b.asks[i].price || a.asks[i].volumeHands !== b.asks[i].volumeHands) return false;
  }
  return true;
}

function computeQuantile(sortedAsc, q) {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.floor((sortedAsc.length - 1) * q)));
  return sortedAsc[idx];
}

function computeWallP75Hands(snapshots, cfg) {
  const start = Math.max(0, snapshots.length - 30);
  const vols = [];
  for (let i = start; i < snapshots.length; i += 1) {
    const s = snapshots[i];
    for (let j = 0; j < s.bids.length; j += 1) vols.push(s.bids[j].volumeHands);
    for (let j = 0; j < s.asks.length; j += 1) vols.push(s.asks[j].volumeHands);
  }
  if (vols.length === 0) return cfg.minWallHands;
  vols.sort((a, b) => a - b);
  return Math.max(cfg.minWallHands, computeQuantile(vols, cfg.wallMinPctRank));
}

function computeSingleBookP75(book, cfg) {
  const vols = [];
  for (let j = 0; j < book.bids.length; j += 1) vols.push(book.bids[j].volumeHands);
  for (let j = 0; j < book.asks.length; j += 1) vols.push(book.asks[j].volumeHands);
  if (vols.length === 0) return cfg.minWallHands;
  vols.sort((a, b) => a - b);
  return Math.max(cfg.minWallHands, computeQuantile(vols, cfg.wallMinPctRank));
}

function detectWallChangeEvents(prevSnap, curSnap, recentTape, wallP75Hands, cfg, nextId) {
  const events = [];
  const halfTick = cfg.tickSize * 0.51;
  const curAskMax = curSnap.asks.length > 0 ? curSnap.asks[curSnap.asks.length - 1].price : null;
  const curBidMin = curSnap.bids.length > 0 ? curSnap.bids[curSnap.bids.length - 1].price : null;

  const inspectSide = (sideKey, prevLevels, curLevels) => {
    const curMap = new Map();
    for (let i = 0; i < curLevels.length; i += 1) {
      curMap.set(curLevels[i].price, curLevels[i].volumeHands);
    }

    for (let i = 0; i < prevLevels.length; i += 1) {
      const lv = prevLevels[i];
      if (lv.volumeHands < wallP75Hands || lv.volumeHands < cfg.minWallHands) continue;

      let curVol = curMap.get(lv.price);
      if (curVol === undefined) {
        // 价格移动导致原档位滚出五档可见外缘时，无法确认是否撤单，直接跳过防误报
        if (sideKey === 'ask' && curAskMax !== null && lv.price > curAskMax + halfTick) continue;
        if (sideKey === 'bid' && curBidMin !== null && lv.price < curBidMin - halfTick) continue;
        curVol = 0;
      }

      const dropVol = lv.volumeHands - curVol;
      if (dropVol <= 0) continue;
      const dropRatio = dropVol / lv.volumeHands;
      if (dropRatio < cfg.wallDropRatio) continue;

      const execVol = sumExecutedAtPrice(
        recentTape,
        lv.price,
        sideKey,
        prevSnap.ts,
        curSnap.ts,
        curSnap.seq,
        halfTick,
      );
      const execRatio = execVol / dropVol;

      let type;
      let label;
      let detailLabel;
      let tone;
      if (execRatio >= 0.50) {
        type = 'executed_wall';
        label = LIVE_WALL_EVENT_META.executed_wall.label;
        detailLabel = sideKey === 'ask'
          ? LIVE_WALL_EVENT_META.executed_wall.askLabel
          : LIVE_WALL_EVENT_META.executed_wall.bidLabel;
        tone = sideKey === 'ask' ? 'bull' : 'bear';
      } else if (execRatio < 0.25) {
        type = 'pulled_liquidity';
        label = LIVE_WALL_EVENT_META.pulled_liquidity.label;
        detailLabel = sideKey === 'ask'
          ? LIVE_WALL_EVENT_META.pulled_liquidity.askLabel
          : LIVE_WALL_EVENT_META.pulled_liquidity.bidLabel;
        tone = 'warn';
      } else {
        type = 'mixed_wall_shift';
        label = LIVE_WALL_EVENT_META.mixed_wall_shift.label;
        detailLabel = sideKey === 'ask'
          ? LIVE_WALL_EVENT_META.mixed_wall_shift.askLabel
          : LIVE_WALL_EVENT_META.mixed_wall_shift.bidLabel;
        tone = 'neutral';
      }

      events.push(Object.freeze({
        id: nextId(),
        type,
        label,
        detailLabel,
        tone,
        side: sideKey,
        price: lv.price,
        ts: curSnap.ts,
        timeLabel: curSnap.timeLabel,
        prevVolHands: lv.volumeHands,
        curVolHands: curVol,
        dropVolHands: dropVol,
        dropRatio: roundTo(dropRatio, 3),
        executedVolHands: execVol,
        executedRatio: roundTo(execRatio, 3),
      }));
    }
  };

  inspectSide('ask', prevSnap.asks, curSnap.asks);
  inspectSide('bid', prevSnap.bids, curSnap.bids);
  return events;
}

function sumExecutedAtPrice(recentTape, price, wallSide, prevTs, curTs, curSnapSeq, halfTick) {
  let sum = 0;
  const expectedTradeSide = wallSide === 'ask' ? 1 : -1;
  for (let i = 0; i < recentTape.length; i += 1) {
    const t = recentTape[i];
    const inInterval = t.ts > prevTs && t.ts <= curTs;
    const arrivedWithCurSnap = t.ingestedAtSnapSeq === curSnapSeq && t.ts >= prevTs - 500 && t.ts <= curTs + 500;
    if (!inInterval && !arrivedWithCurSnap) {
      if (t.ts < prevTs - 1000) break;
      continue;
    }
    if (Math.abs(t.price - price) > halfTick) continue;
    if (t.side === expectedTradeSide || t.side === 0) {
      sum += t.volumeHands;
    }
  }
  return sum;
}

function detectLiveTapeSweep(recentTape, newlyAddedTrades, cfg, lastSweepSignature, nextId) {
  const latest = newlyAddedTrades[newlyAddedTrades.length - 1];
  if (!latest) return null;
  const endTs = latest.ts;
  const startCutoff = endTs - cfg.sweepWindowMs;

  const windowTrades = [];
  for (let i = 0; i < recentTape.length; i += 1) {
    const t = recentTape[i];
    if (t.ts < startCutoff) break;
    if (t.ts <= endTs) windowTrades.push(t);
  }
  if (windowTrades.length < 3) return null;

  let buyVol = 0;
  let sellVol = 0;
  let totalVol = 0;
  for (let i = 0; i < windowTrades.length; i += 1) {
    const t = windowTrades[i];
    totalVol += t.volumeHands;
    if (t.side === 1) buyVol += t.volumeHands;
    else if (t.side === -1) sellVol += t.volumeHands;
  }
  if (totalVol <= 0) return null;

  const dominantSide = buyVol >= sellVol ? 1 : -1;
  const dominantVol = dominantSide === 1 ? buyVol : sellVol;
  if (dominantVol / totalVol < 0.70) return null;

  // 按时间与到达序号正序扫描主方向成交档位
  const sideTrades = windowTrades
    .filter(t => t.side === dominantSide)
    .sort((a, b) => a.ts - b.ts || a.seq - b.seq);
  if (sideTrades.length < 3) return null;

  const levels = new Set();
  for (let i = 0; i < sideTrades.length; i += 1) levels.add(sideTrades[i].price);
  if (levels.size < 3) return null;

  const startPrice = sideTrades[0].price;
  const endPrice = sideTrades[sideTrades.length - 1].price;
  if (dominantSide === 1 && endPrice <= startPrice) return null;
  if (dominantSide === -1 && endPrice >= startPrice) return null;

  const signature = `${dominantSide}|${startPrice}|${endPrice}|${levels.size}|${Math.floor(endTs / cfg.sweepWindowMs)}`;
  if (signature === lastSweepSignature) return null;

  return {
    signature,
    event: Object.freeze({
      id: nextId(),
      type: 'live_sweep',
      label: dominantSide === 1
        ? LIVE_WALL_EVENT_META.live_sweep.buyLabel
        : LIVE_WALL_EVENT_META.live_sweep.sellLabel,
      detailLabel: dominantSide === 1
        ? `买方连扫${levels.size}档`
        : `卖方连扫${levels.size}档`,
      tone: dominantSide === 1 ? 'bull' : 'bear',
      side: dominantSide === 1 ? 'buy' : 'sell',
      price: endPrice,
      startPrice,
      endPrice,
      levelCount: levels.size,
      volumeHands: dominantVol,
      ts: endTs,
      timeLabel: latest.timeLabel,
    }),
  };
}

function resolveMode(isHistoricalDate, isTradingSession, recordedCount) {
  if (isHistoricalDate) return 'historical_unavailable';
  if (!isTradingSession) return 'closed_static';
  return recordedCount >= 2 ? 'live_recording' : 'live_warming';
}

function classifyBookRegime(bookImbalance, tapeImbalance) {
  if (bookImbalance >= 0.20 && tapeImbalance >= 0.20) {
    return Object.freeze({
      code: 'bull_resonance',
      label: '买盘共振占优',
      tone: 'bull',
      detail: '盘口买盘承接与主动买单同向占优',
    });
  }
  if (bookImbalance <= -0.20 && tapeImbalance <= -0.20) {
    return Object.freeze({
      code: 'bear_resonance',
      label: '卖压共振偏重·防回撤',
      tone: 'bear',
      detail: '上方抛压与主动卖单同步偏重，注意控制回撤',
    });
  }
  if (Math.abs(bookImbalance) >= 0.15 && Math.abs(tapeImbalance) >= 0.15 && bookImbalance * tapeImbalance < 0) {
    return Object.freeze({
      code: 'divergence',
      label: '盘口与成交分歧·观察',
      tone: 'warn',
      detail: '盘口挂单方向与主动成交方向存在分歧，留意承接变化',
    });
  }
  return Object.freeze({
    code: 'balanced',
    label: '多空均衡拉锯',
    tone: 'neutral',
    detail: '盘口与主动成交整体均衡，等待方向选择',
  });
}

function computeMaxLevelVol(series, latestBook) {
  let maxVol = latestBook ? (latestBook.maxVolHands || 0) : 0;
  for (let i = 0; i < series.length; i += 1) {
    if (series[i].maxVolHands > maxVol) maxVol = series[i].maxVolHands;
  }
  return maxVol;
}

function computePriceRange(series, latestBook, lastPrice, tickSize, decimals) {
  let minP = Infinity;
  let maxP = -Infinity;

  const visitBook = b => {
    if (!b) return;
    if (Array.isArray(b.bids)) {
      for (let i = 0; i < b.bids.length; i += 1) {
        const p = b.bids[i].price;
        if (p < minP) minP = p;
        if (p > maxP) maxP = p;
      }
    }
    if (Array.isArray(b.asks)) {
      for (let i = 0; i < b.asks.length; i += 1) {
        const p = b.asks[i].price;
        if (p < minP) minP = p;
        if (p > maxP) maxP = p;
      }
    }
    if (Number.isFinite(b.lastPrice) && b.lastPrice > 0) {
      if (b.lastPrice < minP) minP = b.lastPrice;
      if (b.lastPrice > maxP) maxP = b.lastPrice;
    }
  };

  for (let i = 0; i < series.length; i += 1) visitBook(series[i]);
  visitBook(latestBook);
  if (Number.isFinite(lastPrice) && lastPrice > 0) {
    if (lastPrice < minP) minP = lastPrice;
    if (lastPrice > maxP) maxP = lastPrice;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return null;

  const pad = Math.max(tickSize * 1.5, (maxP - minP) * 0.08);
  return Object.freeze({
    min: roundTo(Math.max(tickSize, minP - pad), decimals + 1),
    max: roundTo(maxP + pad, decimals + 1),
  });
}

// ============================================================================
// HTML5 Canvas 2D 流动性热力图与收盘五档复盘绘制子模块
// ============================================================================

function r1(v) {
  return Math.round(v * 10) / 10;
}

function r2(v) {
  return Math.round(v * 100) / 100;
}

function approxTextWidth(text, size = 10) {
  let w = 0;
  const s = String(text || '');
  for (let i = 0; i < s.length; i += 1) {
    w += s.charCodeAt(i) > 255 ? size : size * 0.56;
  }
  return w;
}

function formatHandsCompact(hands) {
  const n = Math.round(Number(hands) || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 100000) return `${sign}${(abs / 10000).toFixed(0)}万`;
  if (abs >= 10000) return `${sign}${(abs / 10000).toFixed(1)}万`;
  return String(n);
}

function adaptContext(raw, scale = 1) {
  let curFontKey = '';
  return {
    
    save: () => raw.save(),
    restore: () => { curFontKey = ''; raw.restore(); },
    setFillStyle: v => { raw.fillStyle = v; },
    setStrokeStyle: v => { raw.strokeStyle = v; },
    setLineWidth: v => { raw.lineWidth = v * scale; },
    setLineCap: v => { raw.lineCap = v; },
    setLineJoin: v => { raw.lineJoin = v; },
    setLineDash: arr => raw.setLineDash?.((Array.isArray(arr) ? arr : []).map(v => v * scale)),
    setFontSize: (v, bold = false) => {
      const sz = Number(v) || 10;
      const weight = bold ? 700 : 500;
      const key = `${weight}:${sz}`;
      if (key === curFontKey) return;
      curFontKey = key;
      raw.font = `${weight} ${sz * scale}px "SF Mono", "JetBrains Mono", "PingFang SC", "Microsoft YaHei", monospace`;
    },
    setTextAlign: v => { raw.textAlign = v; },
    setTextBaseline: v => { raw.textBaseline = v; },
    beginPath: () => raw.beginPath(),
    closePath: () => raw.closePath?.(),
    clip: () => raw.clip(),
    rect: (x, y, w, h) => raw.rect(x * scale, y * scale, w * scale, h * scale),
    moveTo: (x, y) => raw.moveTo(x * scale, y * scale),
    lineTo: (x, y) => raw.lineTo(x * scale, y * scale),
    arc: (x, y, r, s, e, ccw) => raw.arc(x * scale, y * scale, r * scale, s, e, !!ccw),
    arcTo: (x1, y1, x2, y2, r) => raw.arcTo?.(x1 * scale, y1 * scale, x2 * scale, y2 * scale, r * scale),
    stroke: () => raw.stroke(),
    fill: () => raw.fill(),
    fillRect: (x, y, w, h) => raw.fillRect(x * scale, y * scale, w * scale, h * scale),
    strokeRect: (x, y, w, h) => raw.strokeRect(x * scale, y * scale, w * scale, h * scale),
    fillText: (text, x, y) => raw.fillText(String(text ?? ''), x * scale, y * scale),
  };
}

function drawRoundedRect(ctx, x, y, w, h, r, fillColor, strokeColor) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (rad > 0.5 && typeof ctx.arcTo === 'function') {
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  } else {
    ctx.rect(x, y, w, h);
  }
  if (fillColor) {
    ctx.setFillStyle(fillColor);
    ctx.fill();
  }
  if (strokeColor) {
    ctx.setStrokeStyle(strokeColor);
    ctx.setLineWidth(1);
    ctx.stroke();
  }
}

function paintHeaderStrip(ctx, c, width, headerH, live, mode, decimals, isCompact, opts = {}) {
  ctx.setFillStyle(c.panelBg);
  ctx.fillRect(0, 0, width, headerH);
  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(1);
  ctx.beginPath();
  ctx.moveTo(0, headerH - 0.5);
  ctx.lineTo(width, headerH - 0.5);
  ctx.stroke();

  const title = isCompact ? '五档热力' : '实时五档流动性热力';
  ctx.setFontSize(isCompact ? 10 : 11, true);
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  ctx.setFillStyle(c.textPrimary);
  ctx.fillText(title, 8, headerH / 2);

  // Web Base P1-1：收盘复盘模式下将画布顶栏徽章精简为“收盘复盘”，避免与外层“收盘静态五档”重复叠印
  const rawBadgeLabel = live.modeLabel || LIVE_BOOK_MODE_META[mode]?.label || '';
  const badgeLabel = opts.hideModeBadge
    ? ''
    : (mode === 'closed_static' && opts.hasClosedReplay ? '收盘复盘' : rawBadgeLabel);
  const badgeBg = mode === 'live_recording'
    ? c.badgeLiveBg
    : (mode === 'live_warming' ? c.badgeWarnBg : c.badgeMutedBg);
  const badgeFg = mode === 'live_recording'
    ? c.badgeLiveFg
    : (mode === 'live_warming' ? c.badgeWarnFg : c.badgeMutedFg);
  const badgeX = 8 + approxTextWidth(title, isCompact ? 10 : 11) + 8;
  const badgeW = approxTextWidth(badgeLabel, 9) + 10;
  if (badgeLabel && badgeX + badgeW < width - 60) {
    drawRoundedRect(ctx, badgeX, 3, badgeW, headerH - 6, 4, badgeBg, null);
    ctx.setFontSize(9, true);
    ctx.setFillStyle(badgeFg);
    ctx.fillText(badgeLabel, badgeX + 5, headerH / 2);
  }

  // 右侧仅展示业务数值（微价/价差/帧数），严禁内部元数据
  const parts = [];
  if (mode === 'live_recording' && Number.isFinite(live.snapshotCount)) {
    parts.push(`${live.snapshotCount}/${live.maxSnapshots || 180}帧`);
  }
  if (Number.isFinite(live.microPrice)) {
    parts.push(`微价 ${Number(live.microPrice).toFixed(decimals)}`);
  }
  if (!isCompact && Number.isFinite(live.spread)) {
    parts.push(`价差 ${Number(live.spread).toFixed(decimals)}`);
  }
  if (parts.length > 0) {
    ctx.setFontSize(9.5, false);
    ctx.setTextAlign('right');
    ctx.setFillStyle(c.textSecondary);
    ctx.fillText(parts.join(' · '), width - 8, headerH / 2);
  }
}

function paintPriceGrid(ctx, c, heatRect, domRect, minP, maxP, priceToY, decimals, isCompact) {
  const steps = isCompact ? 4 : 5;
  ctx.setStrokeStyle(c.grid);
  ctx.setLineWidth(1);
  ctx.beginPath();
  const labels = [];
  for (let i = 0; i <= steps; i += 1) {
    const p = maxP - ((maxP - minP) * i) / steps;
    const y = priceToY(p);
    ctx.moveTo(heatRect.left, y);
    ctx.lineTo(domRect ? domRect.right : heatRect.right, y);
    labels.push({ p, y });
  }
  ctx.stroke();

  // 热力区与 DOM 之间的竖向分割线
  if (domRect) {
    ctx.setStrokeStyle(c.border);
    ctx.beginPath();
    ctx.moveTo(domRect.left - 2, heatRect.top);
    ctx.lineTo(domRect.left - 2, heatRect.bottom);
    ctx.stroke();
  }

  // 左侧内嵌浅色参考价格刻度（仅当无 DOM 时，或左缘留标）
  if (!domRect) {
    ctx.setFontSize(9, false);
    ctx.setTextAlign('left');
    ctx.setTextBaseline('middle');
    ctx.setFillStyle(c.axisText);
    for (let i = 1; i < labels.length - 1; i += 1) {
      ctx.fillText(labels[i].p.toFixed(decimals), heatRect.left + 3, labels[i].y - 6);
    }
  }
}

function bucketSnapshotsForHeatmap(series, maxCols) {
  const len = series.length;
  if (len <= maxCols) {
    return series.map(s => ({
      ts: s.ts,
      timeLabel: s.timeLabel,
      asks: s.asks,
      bids: s.bids,
      midPrice: s.midPrice,
      lastPrice: s.lastPrice,
      rollingCvdHands: s.rollingCvdHands,
    }));
  }

  const stride = Math.ceil(len / maxCols);
  const buckets = [];
  for (let start = 0; start < len; start += stride) {
    const end = Math.min(len, start + stride);
    const askMap = new Map();
    const bidMap = new Map();
    for (let i = start; i < end; i += 1) {
      const snap = series[i];
      for (let j = 0; j < snap.asks.length; j += 1) {
        const lv = snap.asks[j];
        const prev = askMap.get(lv.price) || 0;
        if (lv.volumeHands > prev) askMap.set(lv.price, lv.volumeHands);
      }
      for (let j = 0; j < snap.bids.length; j += 1) {
        const lv = snap.bids[j];
        const prev = bidMap.get(lv.price) || 0;
        if (lv.volumeHands > prev) bidMap.set(lv.price, lv.volumeHands);
      }
    }
    const tail = series[end - 1];
    const asks = [];
    for (const [price, volumeHands] of askMap.entries()) asks.push({ price, volumeHands });
    const bids = [];
    for (const [price, volumeHands] of bidMap.entries()) bids.push({ price, volumeHands });
    buckets.push({
      ts: tail.ts,
      timeLabel: tail.timeLabel,
      asks,
      bids,
      midPrice: tail.midPrice,
      lastPrice: tail.lastPrice,
      rollingCvdHands: tail.rollingCvdHands,
    });
  }
  return buckets;
}

function quantizeTier(vol, refVol) {
  const norm = Math.min(1, Math.sqrt(vol / Math.max(1, refVol)));
  if (norm >= 0.82) return 4;
  if (norm >= 0.62) return 3;
  if (norm >= 0.42) return 2;
  if (norm >= 0.22) return 1;
  return 0;
}

function paintHeatmapBandsRle(ctx, c, buckets, heatRect, priceToY, rowH, isCompactMode) {
  const colCount = buckets.length;
  if (colCount === 0) return 0;

  // 计算 P95 挂单量作为热力强度归一化基准，防止单根极端大墙把常规挂单压黑
  const allVols = [];
  for (let i = 0; i < colCount; i += 1) {
    const b = buckets[i];
    for (let j = 0; j < b.asks.length; j += 1) allVols.push(b.asks[j].volumeHands);
    for (let j = 0; j < b.bids.length; j += 1) allVols.push(b.bids[j].volumeHands);
  }
  if (allVols.length === 0) return 0;
  allVols.sort((a, b) => a - b);
  const p95Vol = Math.max(1, computeQuantile(allVols, 0.95));

  const heatW = heatRect.right - heatRect.left;
  const colW = heatW / colCount;
  const halfRow = rowH / 2;
  const rowQuantum = Math.max(1, Math.round(rowH * 0.65));

  // 按 (side, quantizedRowY) 收集每列最大 tier，便于跨列水平游程合并 (Horizontal RLE)
  const rowGrid = new Map();
  const putCell = (side, price, vol, colIdx) => {
    const cy = priceToY(price);
    if (cy + halfRow < heatRect.top || cy - halfRow > heatRect.bottom) return;
    const yBucket = Math.round((cy - heatRect.top) / rowQuantum);
    const key = `${side}:${yBucket}`;
    let row = rowGrid.get(key);
    if (!row) {
      row = { side, y: heatRect.top + yBucket * rowQuantum - halfRow, tiers: new Int8Array(colCount).fill(-1) };
      rowGrid.set(key, row);
    }
    const tier = quantizeTier(vol, p95Vol);
    if (tier > row.tiers[colIdx]) row.tiers[colIdx] = tier;
  };

  for (let col = 0; col < colCount; col += 1) {
    const b = buckets[col];
    for (let j = 0; j < b.asks.length; j += 1) putCell('ask', b.asks[j].price, b.asks[j].volumeHands, col);
    for (let j = 0; j < b.bids.length; j += 1) putCell('bid', b.bids[j].price, b.bids[j].volumeHands, col);
  }

  // 生成水平 RLE 合并矩形并按 (side, tier) 归入 10 个颜色桶
  const spans = [];
  for (const row of rowGrid.values()) {
    const clampedY = Math.max(heatRect.top, row.y);
    const clampedH = Math.max(1.5, Math.min(rowH, heatRect.bottom - clampedY));
    let runStart = -1;
    let runTier = -1;
    for (let col = 0; col <= colCount; col += 1) {
      const t = col < colCount ? row.tiers[col] : -1;
      if (t === runTier) continue;
      if (runTier >= 0) {
        const x = heatRect.left + runStart * colW;
        const w = (col - runStart) * colW + 0.3;
        spans.push({ side: row.side, tier: runTier, x, y: clampedY, w, h: clampedH, score: (runTier + 1) * (col - runStart) });
      }
      runStart = col;
      runTier = t;
    }
  }

  // Canvas2D 严格指令预算护栏：极端随机噪点场景保留最具视觉显著性的前 240 条游程矩形
  let selectedSpans = spans;
  if (isCompactMode && spans.length > 240) {
    selectedSpans = spans.slice().sort((a, b) => b.score - a.score).slice(0, 240);
  }

  const bucketsByColor = new Map();
  for (let i = 0; i < selectedSpans.length; i += 1) {
    const sp = selectedSpans[i];
    const key = `${sp.side}:${sp.tier}`;
    let list = bucketsByColor.get(key);
    if (!list) {
      list = [];
      bucketsByColor.set(key, list);
    }
    list.push(sp);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(heatRect.left, heatRect.top, heatW, heatRect.bottom - heatRect.top);
  ctx.clip();

  for (const [key, list] of bucketsByColor.entries()) {
    const [side, tierStr] = key.split(':');
    const alpha = HEAT_ALPHA_TIERS[Number(tierStr)] ?? 0.24;
    const rgb = side === 'ask' ? c.askHeatRgb : c.bidHeatRgb;
    ctx.setFillStyle(`rgba(${rgb}, ${alpha})`);
    for (let i = 0; i < list.length; i += 1) {
      const sp = list[i];
      ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
    }
  }
  ctx.restore();
  return selectedSpans.length;
}

function paintPriceTrajectory(ctx, c, buckets, recentTape, heatRect, priceToY, isCompactMode) {
  const colCount = buckets.length;
  if (colCount < 2) return;
  const colW = (heatRect.right - heatRect.left) / colCount;
  const colX = idx => heatRect.left + (idx + 0.5) * colW;

  // 主轨迹线：最新成交价（无成交价时回退中间价）
  ctx.setStrokeStyle(c.priceLine);
  ctx.setLineWidth(1.5);
  ctx.setLineJoin('round');
  ctx.setLineCap('round');
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < colCount; i += 1) {
    const p = buckets[i].lastPrice ?? buckets[i].midPrice;
    if (!Number.isFinite(p)) continue;
    const x = colX(i);
    const y = Math.max(heatRect.top + 1, Math.min(heatRect.bottom - 1, priceToY(p)));
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  if (started) ctx.stroke();

  // 叠加少量真实逐笔圆点（合路 2 次 fill，零性能开销）
  if (!recentTape.length) return;
  const firstTs = buckets[0].ts;
  const lastTs = buckets[colCount - 1].ts;
  const tsSpan = Math.max(1, lastTs - firstTs);
  const maxDots = isCompactMode ? 18 : 36;
  const buyDots = [];
  const sellDots = [];
  for (let i = 0; i < recentTape.length && buyDots.length + sellDots.length < maxDots; i += 1) {
    const t = recentTape[i];
    if (t.ts < firstTs || t.ts > lastTs) continue;
    const x = heatRect.left + ((t.ts - firstTs) / tsSpan) * (heatRect.right - heatRect.left);
    const y = priceToY(t.price);
    if (y < heatRect.top + 2 || y > heatRect.bottom - 2) continue;
    const rad = Math.max(1.8, Math.min(4.2, 1.6 + Math.log10(Math.max(1, t.volumeHands)) * 0.9));
    if (t.side === 1) buyDots.push({ x, y, r: rad });
    else if (t.side === -1) sellDots.push({ x, y, r: rad });
  }

  const drawDotBatch = (dots, color) => {
    if (!dots.length) return;
    ctx.setFillStyle(color);
    ctx.beginPath();
    for (let i = 0; i < dots.length; i += 1) {
      const d = dots[i];
      ctx.moveTo(d.x + d.r, d.y);
      ctx.arc(d.x, d.y, d.r, 0, TWO_PI, false);
    }
    ctx.fill();
  };
  drawDotBatch(buyDots, c.buyPrint);
  drawDotBatch(sellDots, c.sellPrint);
}

function paintWallEventMarkers(ctx, c, wallEvents, buckets, heatRect, priceToY, minP, maxP, isCompactMode, isCompact) {
  if (!wallEvents.length || buckets.length < 2) return [];
  const firstTs = buckets[0].ts;
  const lastTs = buckets[buckets.length - 1].ts;
  const tsSpan = Math.max(1, lastTs - firstTs);
  const heatW = heatRect.right - heatRect.left;
  const maxMarkers = isCompactMode ? 12 : 24;

  const visible = [];
  for (let i = 0; i < wallEvents.length && visible.length < maxMarkers; i += 1) {
    const ev = wallEvents[i];
    if (ev.ts < firstTs || ev.ts > lastTs) continue;
    if (!Number.isFinite(ev.price) || ev.price < minP || ev.price > maxP) continue;
    const x = Math.max(heatRect.left + 6, Math.min(heatRect.right - 6, heatRect.left + ((ev.ts - firstTs) / tsSpan) * heatW));
    const y = Math.max(heatRect.top + 6, Math.min(heatRect.bottom - 6, priceToY(ev.price)));
    visible.push({ event: ev, x, y });
  }
  if (!visible.length) return [];

  // 合路绘制：真吃单实心菱形（买吃单红 / 卖砸穿青绿）
  const drawDiamonds = (items, fillColor) => {
    if (!items.length) return;
    const r = 4.2;
    ctx.setFillStyle(fillColor);
    ctx.beginPath();
    for (let i = 0; i < items.length; i += 1) {
      const { x, y } = items[i];
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
    }
    ctx.fill();
  };

  drawDiamonds(visible.filter(m => m.event.type === 'executed_wall' && m.event.side === 'ask'), c.executedAsk);
  drawDiamonds(visible.filter(m => m.event.type === 'executed_wall' && m.event.side === 'bid'), c.executedBid);

  // 合路绘制：疑似撤单琥珀色交叉 ×
  const pulled = visible.filter(m => m.event.type === 'pulled_liquidity');
  if (pulled.length) {
    const r = 3.5;
    ctx.setStrokeStyle(c.pulledWall);
    ctx.setLineWidth(1.4);
    ctx.beginPath();
    for (let i = 0; i < pulled.length; i += 1) {
      const { x, y } = pulled[i];
      ctx.moveTo(x - r, y - r);
      ctx.lineTo(x + r, y + r);
      ctx.moveTo(x + r, y - r);
      ctx.lineTo(x - r, y + r);
    }
    ctx.stroke();
  }

  // 合路绘制：实时扫单方向三角 ▲ / ▼
  const drawSweepTriangles = (items, isBuy, fillColor) => {
    if (!items.length) return;
    ctx.setFillStyle(fillColor);
    ctx.beginPath();
    for (let i = 0; i < items.length; i += 1) {
      const { x, y } = items[i];
      if (isBuy) {
        ctx.moveTo(x, y - 4.5);
        ctx.lineTo(x + 4, y + 3);
        ctx.lineTo(x - 4, y + 3);
      } else {
        ctx.moveTo(x, y + 4.5);
        ctx.lineTo(x + 4, y - 3);
        ctx.lineTo(x - 4, y - 3);
      }
      ctx.closePath();
    }
    ctx.fill();
  };
  drawSweepTriangles(visible.filter(m => m.event.type === 'live_sweep' && m.event.side === 'buy'), true, c.sweepBuy);
  drawSweepTriangles(visible.filter(m => m.event.type === 'live_sweep' && m.event.side === 'sell'), false, c.sweepSell);

  // 防碰撞微标签（最多标注最近 4 条真吃单/疑似撤单）
  if (!isCompact) {
    const labeled = [];
    ctx.setFontSize(8.5, true);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('bottom');
    for (let i = 0; i < visible.length && labeled.length < 4; i += 1) {
      const m = visible[i];
      if (m.event.type !== 'executed_wall' && m.event.type !== 'pulled_liquidity') continue;
      if (labeled.some(o => Math.abs(o.x - m.x) < 34 && Math.abs(o.y - m.y) < 14)) continue;
      const tag = m.event.type === 'executed_wall' ? '真吃单' : '疑似撤单';
      ctx.setFillStyle(
        m.event.type === 'pulled_liquidity'
          ? c.pulledWall
          : (m.event.side === 'ask' ? c.executedAsk : c.executedBid),
      );
      ctx.fillText(tag, m.x, Math.max(heatRect.top + 11, m.y - 5));
      labeled.push(m);
    }
  }

  return visible.map(m => ({ id: m.event.id, type: m.event.type, label: m.event.label, x: m.x, y: m.y }));
}

function paintTimeAxis(ctx, c, buckets, heatRect, isCompact) {
  const count = buckets.length;
  if (count < 2) return;
  const ticks = isCompact ? 3 : 4;
  ctx.setFontSize(8.5, false);
  ctx.setTextBaseline('top');
  ctx.setFillStyle(c.axisText);
  const y = heatRect.bottom + 3;
  for (let i = 0; i < ticks; i += 1) {
    const frac = i / Math.max(1, ticks - 1);
    const idx = Math.min(count - 1, Math.round(frac * (count - 1)));
    const x = heatRect.left + frac * (heatRect.right - heatRect.left);
    ctx.setTextAlign(i === 0 ? 'left' : (i === ticks - 1 ? 'right' : 'center'));
    ctx.fillText(buckets[idx].timeLabel, x, y);
  }
}

function paintRightDomLadder(ctx, c, dom, microPrice, domRect, priceToY, rowH, decimals, isCompact) {
  const asks = Array.isArray(dom.asks) ? dom.asks : [];
  const bids = Array.isArray(dom.bids) ? dom.bids : [];
  const domW = domRect.right - domRect.left;
  const domH = Math.max(20, domRect.bottom - domRect.top);
  const maxVol = Math.max(1, dom.maxVolHands || 1);
  const totalLevels = asks.length + bids.length;
  const baseBarH = Math.max(isCompact ? 10 : 12, Math.min(16, rowH));
  const barH = totalLevels > 0 && totalLevels * (baseBarH + 1) > domH
    ? Math.max(8, Math.floor(domH / totalLevels) - 1)
    : baseBarH;
  const minGap = barH + 1;

  // 买卖一档价差带
  if (Number.isFinite(dom.bestAsk) && Number.isFinite(dom.bestBid) && dom.bestAsk > dom.bestBid) {
    const yAsk = priceToY(dom.bestAsk);
    const yBid = priceToY(dom.bestBid);
    const top = Math.max(domRect.top, Math.min(yAsk, yBid));
    const h = Math.max(1, Math.min(domRect.bottom, Math.max(yAsk, yBid)) - top);
    ctx.setFillStyle(c.spreadBand);
    ctx.fillRect(domRect.left, top, domW, h);
  }

  // 防重叠垂直松弛（严格保持买五..买一与卖一..卖五单调顺序，避免宽价差高价股五档堆叠）
  const clampY = y => Math.max(domRect.top, Math.min(domRect.bottom - barH, y));
  const askYs = asks.map(lv => clampY(priceToY(lv.price) - barH / 2));
  const bidYs = bids.map(lv => clampY(priceToY(lv.price) - barH / 2));

  // asks[0]=卖一(y最大) -> asks[last]=卖五(y最小)：自下向上散开
  for (let i = 1; i < askYs.length; i += 1) {
    if (askYs[i] > askYs[i - 1] - minGap) askYs[i] = askYs[i - 1] - minGap;
  }
  if (askYs.length > 0 && askYs[askYs.length - 1] < domRect.top) {
    askYs[askYs.length - 1] = domRect.top;
    for (let i = askYs.length - 2; i >= 0; i -= 1) {
      if (askYs[i] < askYs[i + 1] + minGap) askYs[i] = askYs[i + 1] + minGap;
    }
  }

  // bids[0]=买一(y最小) -> bids[last]=买五(y最大)：自上向下散开，并避开卖一
  if (bidYs.length > 0 && askYs.length > 0 && bidYs[0] < askYs[0] + minGap) {
    bidYs[0] = askYs[0] + minGap;
  }
  for (let i = 1; i < bidYs.length; i += 1) {
    if (bidYs[i] < bidYs[i - 1] + minGap) bidYs[i] = bidYs[i - 1] + minGap;
  }
  if (bidYs.length > 0 && bidYs[bidYs.length - 1] > domRect.bottom - barH) {
    bidYs[bidYs.length - 1] = domRect.bottom - barH;
    for (let i = bidYs.length - 2; i >= 0; i -= 1) {
      if (bidYs[i] > bidYs[i + 1] - minGap) bidYs[i] = bidYs[i + 1] - minGap;
    }
    if (askYs.length > 0 && askYs[0] > bidYs[0] - minGap) {
      askYs[0] = Math.max(domRect.top, bidYs[0] - minGap);
      for (let i = 1; i < askYs.length; i += 1) {
        askYs[i] = Math.max(domRect.top, Math.min(askYs[i], askYs[i - 1] - minGap));
      }
    }
  }

  const drawSide = (levels, ys, barColor, textColor) => {
    const maxBarW = Math.max(8, domW - 6);
    for (let i = 0; i < levels.length; i += 1) {
      const lv = levels[i];
      const yTop = clampY(ys[i]);
      const bw = Math.max(4, (lv.volumeHands / maxVol) * maxBarW);
      ctx.setFillStyle(barColor);
      ctx.fillRect(domRect.right - 2 - bw, yTop, bw, barH);

      ctx.setFontSize(isCompact ? 8.5 : 9.5, false);
      ctx.setTextBaseline('middle');
      ctx.setTextAlign('left');
      ctx.setFillStyle(textColor);
      ctx.fillText(lv.price.toFixed(decimals), domRect.left + 3, yTop + barH / 2);

      ctx.setTextAlign('right');
      ctx.setFillStyle(c.textPrimary);
      ctx.fillText(formatHandsCompact(lv.volumeHands), domRect.right - 6, yTop + barH / 2);
    }
  };

  drawSide(asks, askYs, c.askBarFill, c.askText);
  drawSide(bids, bidYs, c.bidBarFill, c.bidText);

  // 微价指示游标
  if (Number.isFinite(microPrice)) {
    const my = priceToY(microPrice);
    if (my >= domRect.top && my <= domRect.bottom) {
      ctx.setFillStyle(c.microTick);
      ctx.fillRect(domRect.left - 3, my - 1.5, 6, 3);
    }
  }
}

function paintMiniRollingCvd(ctx, c, buckets, cvdRect, latestCvd, isCompact) {
  const count = buckets.length;
  if (count < 2) return;
  const h = cvdRect.bottom - cvdRect.top;
  const w = cvdRect.right - cvdRect.left;

  ctx.setFillStyle(c.panelBg);
  ctx.fillRect(cvdRect.left, cvdRect.top, w, h);
  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(1);
  ctx.strokeRect(cvdRect.left, cvdRect.top, w, h);

  let minV = 0;
  let maxV = 0;
  for (let i = 0; i < count; i += 1) {
    const v = Number(buckets[i].rollingCvdHands) || 0;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const absMax = Math.max(10, Math.abs(minV), Math.abs(maxV)) * 1.15;
  const plotTop = cvdRect.top + 13;
  const plotH = Math.max(10, cvdRect.bottom - plotTop - 3);
  const yZero = plotTop + plotH / 2;
  const valToY = v => yZero - (v / absMax) * (plotH / 2);

  // 零轴
  ctx.setStrokeStyle(c.cvdZero);
  ctx.setLineWidth(1);
  ctx.beginPath();
  ctx.moveTo(cvdRect.left + 2, yZero);
  ctx.lineTo(cvdRect.right - 2, yZero);
  ctx.stroke();

  // CVD 曲线
  const finalVal = Number(latestCvd) || 0;
  ctx.setStrokeStyle(finalVal >= 0 ? c.cvdUp : c.cvdDown);
  ctx.setLineWidth(1.4);
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const x = cvdRect.left + (i / (count - 1)) * w;
    const y = valToY(Number(buckets[i].rollingCvdHands) || 0);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 标题与最新值
  ctx.setFontSize(isCompact ? 8.5 : 9, true);
  ctx.setTextBaseline('top');
  ctx.setTextAlign('left');
  ctx.setFillStyle(c.textSecondary);
  ctx.fillText('实时净主动量', cvdRect.left + 4, cvdRect.top + 2);

  const sign = finalVal > 0 ? '+' : '';
  ctx.setTextAlign('right');
  ctx.setFillStyle(finalVal >= 0 ? c.cvdUp : c.cvdDown);
  ctx.fillText(`${sign}${formatHandsCompact(finalVal)}手`, cvdRect.right - 4, cvdRect.top + 2);
}

function paintNoticeOverlay(ctx, c, rect, title, subtitle, isCompact) {
  const rw = rect.right - rect.left;
  const rh = rect.bottom - rect.top;
  const cardW = Math.min(rw - 12, isCompact ? 236 : 340);
  const maxChars = isCompact ? 20 : 34;
  const rawSub = String(subtitle || '').trim();
  const subLines = [];
  if (rawSub) {
    if (rawSub.length <= maxChars) {
      subLines.push(rawSub);
    } else {
      const splitComma = rawSub.indexOf('，');
      if (splitComma > 4 && splitComma <= maxChars && rawSub.length - splitComma - 1 <= maxChars) {
        subLines.push(rawSub.slice(0, splitComma));
        subLines.push(rawSub.slice(splitComma + 1));
      } else {
        subLines.push(rawSub.slice(0, maxChars));
        subLines.push(rawSub.slice(maxChars, maxChars * 2));
      }
    }
  }
  const cardH = subLines.length >= 2 ? 60 : (subLines.length === 1 ? 46 : 30);
  const cx = rect.left + (rw - cardW) / 2;
  const cy = rect.top + (rh - cardH) / 2;

  drawRoundedRect(ctx, cx, cy, cardW, cardH, 6, c.cardBg, c.border);

  ctx.setTextAlign('center');
  ctx.setTextBaseline('middle');
  ctx.setFontSize(isCompact ? 10 : 11, true);
  ctx.setFillStyle(c.textPrimary);
  ctx.fillText(title, cx + cardW / 2, subLines.length ? cy + 16 : cy + cardH / 2);

  if (subLines.length) {
    ctx.setFontSize(isCompact ? 8.5 : 9.5, false);
    ctx.setFillStyle(c.textSecondary);
    for (let i = 0; i < subLines.length; i += 1) {
      ctx.fillText(subLines[i], cx + cardW / 2, cy + 33 + i * 13);
    }
  }
}

// Web Base P0-6：收盘静态态左侧诚实复盘（真实当日 1m 分时曲线 + 真实 3S 大单球与扫单，绝不编造历史挂单热力带）
function replaySecToSlot(secOfDay) {
  if (!Number.isFinite(secOfDay)) return 0;
  const amOpen = 9 * 3600 + 30 * 60;
  const amClose = 11 * 3600 + 30 * 60;
  const pmOpen = 13 * 3600;
  if (secOfDay <= amClose + 59) return Math.max(0, Math.min(120, (secOfDay - amOpen) / 60));
  return Math.max(121, Math.min(240, 121 + Math.max(0, secOfDay - pmOpen) / 60));
}

function paintClosedIntradayReplay(ctx, c, {
  heatRect,
  bars,
  balls,
  sweeps,
  preClose,
  lastPrice,
  tickSize,
  decimals,
  isCompactMode,
  isCompact,
}) {
  const w = Math.max(40, heatRect.right - heatRect.left);
  const bannerH = 18;
  const plotTop = heatRect.top + bannerH + 4;
  const plotBottom = Math.max(plotTop + 24, heatRect.bottom - 4);
  const plotH = plotBottom - plotTop;

  // 计算复盘独立价区
  let minP = Infinity;
  let maxP = -Infinity;
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i];
    const hi = Number.isFinite(Number(b.high)) ? Number(b.high) : Number(b.close);
    const lo = Number.isFinite(Number(b.low)) ? Number(b.low) : Number(b.close);
    if (lo < minP) minP = lo;
    if (hi > maxP) maxP = hi;
  }
  for (let i = 0; i < balls.length; i += 1) {
    const p = Number(balls[i].price);
    if (Number.isFinite(p) && p > 0) {
      if (p < minP) minP = p;
      if (p > maxP) maxP = p;
    }
  }
  if (lastPrice != null && Number.isFinite(lastPrice)) {
    if (lastPrice < minP) minP = lastPrice;
    if (lastPrice > maxP) maxP = lastPrice;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP)) {
    return { rendered: false, barCount: 0, ballCount: 0, sweepCount: 0 };
  }
  const spanRaw = Math.max(tickSize * 4, maxP - minP);
  const padP = Math.max(tickSize, spanRaw * 0.08);
  const rpMin = minP - padP;
  const rpMax = maxP + padP;
  const rpSpan = Math.max(tickSize, rpMax - rpMin);
  const rpY = p => plotBottom - ((p - rpMin) / rpSpan) * plotH;
  const xOfSlot = s => heatRect.left + 3 + (Math.max(0, Math.min(240, Number(s) || 0)) / 240) * Math.max(20, w - 6);

  // 顶部诚实状态横幅（明确标注收盘静态与盘中自动录制，零伪造承诺）
  ctx.setFillStyle(c.panelBg);
  ctx.fillRect(heatRect.left, heatRect.top, w, bannerH);
  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(0.7);
  ctx.beginPath();
  ctx.moveTo(heatRect.left, heatRect.top + bannerH);
  ctx.lineTo(heatRect.right, heatRect.top + bannerH);
  ctx.stroke();

  // Web Base P1-1：去除冗余“收盘静态五档”前缀，直出当日真实分时与大单复盘说明
  const bannerText = isCompact
    ? '当日真实分时与大单复盘'
    : '当日真实分时与大单复盘（盘中自动录制实时五档热力）';
  ctx.setFontSize(isCompact ? 8 : 8.5, true);
  ctx.setFillStyle(c.textSecondary);
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  ctx.fillText(bannerText, heatRect.left + 5, heatRect.top + bannerH / 2);

  // 裁剪复盘绘图区
  ctx.save();
  ctx.beginPath();
  ctx.rect(heatRect.left, plotTop, w, plotH);
  ctx.clip();

  // 午休分隔虚线 + 昨收虚线
  const xLunch = xOfSlot(120);
  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(0.7);
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(xLunch, plotTop);
  ctx.lineTo(xLunch, plotBottom);
  if (preClose != null && preClose >= rpMin && preClose <= rpMax) {
    const yPre = rpY(preClose);
    ctx.moveTo(heatRect.left, yPre);
    ctx.lineTo(heatRect.right, yPre);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // 金色日内 VWAP 曲线
  const decimatePx = isCompactMode ? 1.8 : 0;
  if (bars.length >= 2) {
    ctx.setStrokeStyle(c.microTick);
    ctx.setLineWidth(1.1);
    ctx.beginPath();
    let started = false;
    let lastVx = -1e9;
    let lastVy = -1e9;
    for (let i = 0; i < bars.length; i += 1) {
      const vw = Number(bars[i].vwap);
      if (!Number.isFinite(vw) || vw <= 0) continue;
      const slot = Number.isFinite(Number(bars[i].slotIndex)) ? Number(bars[i].slotIndex) : (bars.length > 1 ? (i / (bars.length - 1)) * 240 : 0);
      const vx = xOfSlot(slot);
      const vy = rpY(vw);
      if (!started) { ctx.moveTo(vx, vy); started = true; lastVx = vx; lastVy = vy; }
      else if (i === bars.length - 1 || !decimatePx || Math.abs(vx - lastVx) >= decimatePx || Math.abs(vy - lastVy) >= 1.2) {
        ctx.lineTo(vx, vy);
        lastVx = vx;
        lastVy = vy;
      }
    }
    if (started) ctx.stroke();
  }

  // 3-batch 趋势分时曲线
  if (bars.length >= 2) {
    const bullSegs = [];
    const bearSegs = [];
    const neuSegs = [];
    const getSlot = (b, idx) => (Number.isFinite(Number(b.slotIndex)) ? Number(b.slotIndex) : (bars.length > 1 ? (idx / (bars.length - 1)) * 240 : 0));
    let px = xOfSlot(getSlot(bars[0], 0));
    let py = rpY(Number(bars[0].close));
    for (let i = 1; i < bars.length; i += 1) {
      const b = bars[i];
      const cx = xOfSlot(getSlot(b, i));
      const cy = rpY(Number(b.close));
      const regChanged = (b.trendRegime || 'neutral') !== (bars[i - 1].trendRegime || 'neutral');
      if (i === bars.length - 1 || regChanged || !decimatePx || Math.abs(cx - px) >= decimatePx || Math.abs(cy - py) >= 1.2) {
        const seg = [px, py, cx, cy];
        if (b.trendRegime === 'bull_trend') bullSegs.push(seg);
        else if (b.trendRegime === 'bear_trend') bearSegs.push(seg);
        else neuSegs.push(seg);
        px = cx;
        py = cy;
      }
    }
    const drawSegs = (segs, col) => {
      if (!segs.length) return;
      ctx.setStrokeStyle(col);
      ctx.setLineWidth(1.5);
      ctx.setLineCap('round');
      ctx.setLineJoin('round');
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 1) {
        ctx.moveTo(segs[i][0], segs[i][1]);
        ctx.lineTo(segs[i][2], segs[i][3]);
      }
      ctx.stroke();
    };
    drawSegs(neuSegs, c.priceLine);
    drawSegs(bearSegs, c.sellPrint);
    drawSegs(bullSegs, c.buyPrint);
  }

  // 真实 3S 大单球（B/S 实心球 + 居中白字）
  const maxBalls = isCompactMode ? 18 : 28;
  let selBalls = balls.slice();
  if (selBalls.length > maxBalls) {
    selBalls = selBalls
      .sort((a, b) => (Number(b.amountCny) || 0) - (Number(a.amountCny) || 0))
      .slice(0, maxBalls);
  }
  const buyBalls = [];
  const sellBalls = [];
  const glyphs = [];
  for (let i = 0; i < selBalls.length; i += 1) {
    const b = selBalls[i];
    const p = Number(b.price);
    if (!Number.isFinite(p) || p <= 0) continue;
    const slot = Number.isFinite(Number(b.slotFloat))
      ? Number(b.slotFloat)
      : (Number.isFinite(Number(b.minuteIdx ?? b.slotIndex)) ? Number(b.minuteIdx ?? b.slotIndex) : replaySecToSlot(Number(b.secOfDay)));
    const bx = Math.max(heatRect.left + 7, Math.min(heatRect.right - 7, xOfSlot(slot)));
    const by = Math.max(plotTop + 7, Math.min(plotBottom - 7, rpY(p)));
    const sw = Math.max(0, Math.min(1, Number(b.sizeWeight) || 0.35));
    const r = isCompact ? (4.5 + 3.5 * Math.sqrt(sw)) : (5.5 + 5.0 * Math.sqrt(sw));
    const isBuy = b.side === 'buy' || b.side === 1 || b.sideCode === 1;
    (isBuy ? buyBalls : sellBalls).push({ x: bx, y: by, r });
    glyphs.push({ x: bx, y: by, r, ch: isBuy ? 'B' : 'S' });
  }
  const drawReplayBalls = (list, fillCol) => {
    if (!list.length) return;
    ctx.setFillStyle(fillCol);
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 1) {
      const d = list[i];
      ctx.moveTo(d.x + d.r, d.y);
      ctx.arc(d.x, d.y, d.r, 0, TWO_PI, false);
    }
    ctx.fill();
  };
  drawReplayBalls(buyBalls, c.buyPrint);
  drawReplayBalls(sellBalls, c.sellPrint);
  if (glyphs.length) {
    ctx.setFillStyle('#FFFFFF');
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.setFontSize(isCompact ? 7.5 : 8.5, true);
    for (let i = 0; i < glyphs.length; i += 1) {
      ctx.fillText(glyphs[i].ch, glyphs[i].x, glyphs[i].y + 0.3);
    }
  }

  // 真实扫单三角（▲ / ▼）
  const maxSweeps = isCompactMode ? 12 : 20;
  const buySw = [];
  const sellSw = [];
  for (let i = 0; i < sweeps.length && buySw.length + sellSw.length < maxSweeps; i += 1) {
    const sw = sweeps[i];
    const p = Number(sw.endPrice ?? sw.price);
    if (!Number.isFinite(p) || p <= 0) continue;
    const slot = Number.isFinite(Number(sw.secOfDay)) ? replaySecToSlot(Number(sw.secOfDay)) : 120;
    const sx = Math.max(heatRect.left + 6, Math.min(heatRect.right - 6, xOfSlot(slot)));
    const sy = Math.max(plotTop + 6, Math.min(plotBottom - 6, rpY(p)));
    if (sw.side === 1 || sw.side === 'buy') buySw.push({ x: sx, y: sy });
    else sellSw.push({ x: sx, y: sy });
  }
  const drawSwTri = (list, isBuy, col) => {
    if (!list.length) return;
    ctx.setFillStyle(col);
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 1) {
      const { x, y } = list[i];
      if (isBuy) { ctx.moveTo(x, y - 4); ctx.lineTo(x + 3.5, y + 3); ctx.lineTo(x - 3.5, y + 3); }
      else { ctx.moveTo(x, y + 4); ctx.lineTo(x + 3.5, y - 3); ctx.lineTo(x - 3.5, y - 3); }
      ctx.closePath();
    }
    ctx.fill();
  };
  drawSwTri(buySw, true, c.sweepBuy);
  drawSwTri(sellSw, false, c.sweepSell);

  // 左缘高低参考价刻度
  ctx.setFontSize(8, false);
  ctx.setFillStyle(c.axisText);
  ctx.setTextAlign('left');
  ctx.setTextBaseline('top');
  ctx.fillText(rpMax.toFixed(decimals), heatRect.left + 3, plotTop + 2);
  ctx.setTextBaseline('bottom');
  ctx.fillText(rpMin.toFixed(decimals), heatRect.left + 3, plotBottom - 2);

  ctx.restore();

  // 底部零碰撞合并时间轴刻度
  ctx.setFontSize(8, false);
  ctx.setFillStyle(c.axisText);
  ctx.setTextBaseline('top');
  const ty = heatRect.bottom + 3;
  ctx.setTextAlign('left');
  ctx.fillText('09:30', heatRect.left + 2, ty);
  ctx.setTextAlign('center');
  ctx.fillText('11:30/13:00', xOfSlot(120), ty);
  ctx.setTextAlign('right');
  ctx.fillText('15:00', heatRect.right - 2, ty);

  return {
    rendered: true,
    barCount: bars.length,
    ballCount: glyphs.length,
    sweepCount: buySw.length + sellSw.length,
  };
}
