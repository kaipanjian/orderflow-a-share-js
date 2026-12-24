// 开盘见（KaiPanJian）A 股订单流 Web HTML5 Canvas 2D 绘制引擎（零外部依赖）
// 支持三档无级缩放 LOD（宏观大单气泡 / 中观剖面 / 微观 Bid|Ask 足迹）、分时 3 秒大单球、买卖拆分 SVP 与四合一联动副图。

import { computeMergedVolumeProfile } from './orderflow-engine.mjs';
import {
  getOrderFlowPalette,
  formatOrderFlowPrice,
  formatOrderFlowVolume,
  formatOrderFlowDelta,
  formatOrderFlowRatio,
  formatCnyWan,
  formatPctFromPreClose,
  ORDERFLOW_SIGNAL_META,
  ORDERFLOW_SETUP_META,
} from './orderflow-presentation.mjs';

const TWO_PI = 6.2832;

function r1(v) {
  return Math.round(v * 10) / 10;
}

function r2(v) {
  return Math.round(v * 100) / 100;
}

function approxTextWidth(text, size = 10) {
  let width = 0;
  for (const ch of String(text || '')) {
    width += ch.charCodeAt(0) > 255 ? size : size * 0.56;
  }
  return width;
}

function adaptContext(raw, scale = 1) {
  let curSize = 10;
  let curFontKey = '';
  return {
    save: () => raw.save(),
    restore: () => {
      curFontKey = '';
      raw.restore();
    },
    setFillStyle: v => { raw.fillStyle = v; },
    setStrokeStyle: v => { raw.strokeStyle = v; },
    setLineWidth: v => { raw.lineWidth = v * scale; },
    setLineCap: v => { raw.lineCap = v; },
    setLineJoin: v => { raw.lineJoin = v; },
    setLineDash: arr => raw.setLineDash?.((Array.isArray(arr) ? arr : []).map(v => v * scale)),
    setFontSize: (v, bold = false) => {
      curSize = Number(v) || 10;
      const weight = bold ? 700 : 500;
      const key = `${weight}:${curSize}`;
      if (key === curFontKey) return;
      curFontKey = key;
      raw.font = `${weight} ${curSize * scale}px "SF Mono", "JetBrains Mono", "PingFang SC", "Microsoft YaHei", monospace`;
    },
    setTextAlign: v => { raw.textAlign = v; },
    setTextBaseline: v => { raw.textBaseline = v; },
    measureText: text => {
      const m = raw.measureText?.(String(text ?? ''));
      return m && Number.isFinite(m.width) ? { width: m.width / scale } : { width: approxTextWidth(text, curSize) };
    },
    beginPath: () => raw.beginPath(),
    closePath: () => raw.closePath?.(),
    clip: () => raw.clip(),
    rect: (x, y, w, h) => raw.rect(x * scale, y * scale, w * scale, h * scale),
    moveTo: (x, y) => raw.moveTo(x * scale, y * scale),
    lineTo: (x, y) => raw.lineTo(x * scale, y * scale),
    arc: (x, y, r, s, e, ccw) => raw.arc(x * scale, y * scale, r * scale, s, e, ccw),
    arcTo: (x1, y1, x2, y2, r) => raw.arcTo?.(x1 * scale, y1 * scale, x2 * scale, y2 * scale, r * scale),
    stroke: () => raw.stroke(),
    fill: () => raw.fill(),
    fillRect: (x, y, w, h) => raw.fillRect(x * scale, y * scale, w * scale, h * scale),
    strokeRect: (x, y, w, h) => raw.strokeRect(x * scale, y * scale, w * scale, h * scale),
    clearRect: (x, y, w, h) => raw.clearRect?.(x * scale, y * scale, w * scale, h * scale),
    fillText: (text, x, y) => raw.fillText(String(text ?? ''), x * scale, y * scale),
  };
}

function drawRoundedRect(ctx, x, y, w, h, r, fillColor, strokeColor, lineWidth = 1) {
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
    ctx.setLineWidth(lineWidth);
    ctx.stroke();
  }
}

function drawLine(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function quantizeHeatAlpha(intensity) {
  if (intensity >= 0.82) return 0.25;
  if (intensity >= 0.62) return 0.20;
  if (intensity >= 0.42) return 0.15;
  if (intensity >= 0.22) return 0.10;
  return 0.05;
}

function formatCellVol(v) {
  if (!Number.isFinite(v) || v <= 0) return '0';
  if (v >= 100000) return `${(v / 10000).toFixed(0)}w`;
  if (v >= 10000) return `${(v / 10000).toFixed(1)}w`;
  return String(Math.round(v));
}

function formatCompactRatioPill(flag, ratio, isTop) {
  if (flag === 'small_print') {
    const val = ratio >= 999 ? '999+' : String(Math.round(ratio));
    return isTop ? `顶微 ${val}` : `底微 ${val}`;
  }
  if (flag === 'large_print') {
    return isTop ? `顶大 ${ratio.toFixed(2)}` : `底大 ${ratio.toFixed(2)}`;
  }
  return '';
}

function computeViewport(totalBars, plotW, startIndex, visibleCount) {
  if (totalBars <= 0) return { start: 0, end: -1, count: 0 };
  const targetSlot = plotW >= 900 ? 84 : 74;
  const defaultVisible = Math.max(4, Math.min(totalBars, Math.floor(plotW / targetSlot)));
  const count = Number.isFinite(visibleCount) && visibleCount > 0
    ? Math.max(1, Math.min(totalBars, Math.round(visibleCount)))
    : defaultVisible;
  let start = Number.isFinite(startIndex) ? Math.round(startIndex) : (totalBars - count);
  start = Math.max(0, Math.min(Math.max(0, totalBars - count), start));
  const end = Math.min(totalBars - 1, start + count - 1);
  return { start, end, count: Math.max(1, end - start + 1) };
}

function normalizeLiveOrderBook(orderBook) {
  if (!orderBook || typeof orderBook !== 'object') return null;
  const parseSide = list => (Array.isArray(list) ? list : [])
    .slice(0, 5)
    .map(item => ({
      price: Number(item?.price),
      volume: Number(item?.volume ?? item?.volumeHands ?? item?.hands ?? 0),
    }))
    .filter(r => Number.isFinite(r.price) && r.price > 0 && Number.isFinite(r.volume) && r.volume > 0);
  const asks = parseSide(orderBook.asks);
  const bids = parseSide(orderBook.bids);
  if (!asks.length && !bids.length) return null;
  return { asks, bids };
}

function resolveRightLayoutMetrics(state, width, isDesktop, result, allBars) {
  const layers = state.layers || {};
  const showSvp = state.showSessionProfile !== false && layers.sessionProfile !== false;
  const isTimelineBalls = Boolean(state.chartMode === 'timeline_balls' || result?.meta?.chartMode === 'timeline_balls');
  const sessionCount = result?.sessionBreaks?.length || result?.meta?.sessionCount || 1;
  const isMultiDay = sessionCount > 1;

  const preClose = result?.summary?.preClose ?? result?.sessionBreaks?.[result.sessionBreaks.length - 1]?.preClose ?? null;
  const showPctAxis = Boolean((state.showPctAxis === true || layers.pctAxis === true) && Number.isFinite(preClose) && preClose > 0);
  const defaultAxisW = showPctAxis ? (isDesktop ? 92 : 76) : (isDesktop ? 68 : 54);
  const axisW = state.padding?.right ?? defaultAxisW;

  // 估算语义 LOD（主图与副图完全一致，确保像素级垂直对齐）
  let estimatedLod = state.mainLod || (isTimelineBalls ? 'timeline_balls' : 'footprint');
  if (!state.mainLod && !isTimelineBalls && Array.isArray(allBars) && allBars.length > 0) {
    const padLeftEst = state.padding?.left ?? (isDesktop ? 8 : 4);
    const tier3SvpEst = isDesktop ? 52 : (width >= 520 ? 34 : 26);
    const estFpW = Math.max(36, width - axisW - tier3SvpEst - padLeftEst);
    const vpEst = computeViewport(allBars.length, estFpW, state.startIndex, (state.visibleCount ?? state.visibleBars));
    const slotWEst = estFpW / Math.max(1, vpEst.count);
    const barWEst = Math.max(3, slotWEst - Math.max(2, Math.min(8, slotWEst * 0.09)));
    estimatedLod = barWEst < 18 ? 'macro_candle' : (barWEst >= 52 ? 'footprint' : 'profile');
  }

  // Web Base P0-2：按模式 × LOD × 视口自适应宽体 SVP 宽度矩阵
  let defaultSvpW;
  if (isTimelineBalls) {
    if (isDesktop && width >= 1120) defaultSvpW = 124;
    else if (isDesktop && width >= 1000) defaultSvpW = 112;
    else if (isDesktop) defaultSvpW = 88;
    else if (width >= 520) defaultSvpW = 68;
    else defaultSvpW = 38;
  } else if (estimatedLod === 'macro_candle') {
    if (isDesktop && width >= 1120) defaultSvpW = 128;
    else if (isDesktop && width >= 1000) defaultSvpW = 116;
    else if (isDesktop) defaultSvpW = 88;
    else if (width >= 520) defaultSvpW = 68;
    else defaultSvpW = 38;
  } else if (estimatedLod === 'profile') {
    if (isDesktop && width >= 1000) defaultSvpW = 76;
    else if (isDesktop) defaultSvpW = 64;
    else if (width >= 520) defaultSvpW = 48;
    else defaultSvpW = 32;
  } else {
    // Tier 3 高清足迹：保护 Bid | Ask 数字列最大宽度
    if (isDesktop) defaultSvpW = 52;
    else if (width >= 520) defaultSvpW = 34;
    else defaultSvpW = 26;
  }

  const svpW = showSvp
    ? (Number.isFinite(Number(state.svpWidth)) && Number(state.svpWidth) >= 0 ? Number(state.svpWidth) : defaultSvpW)
    : 0;

  const parsedBook = layers.orderBook === false || state.isHistoricalDate === true
    ? null
    : normalizeLiveOrderBook(state.orderBook);
  // Web Base P0-2：多日宏观（isMultiDay && macro_candle）自动收起五档为 0px（收回 54px 给宽体 SVP！），分时球非盘中/窄屏亦收起
  const autoCollapseBookMacro = Boolean(isMultiDay && estimatedLod === 'macro_candle' && state.forceOrderBook !== true);
  const autoCollapseBookTimeline = Boolean(
    isTimelineBalls
    && (result?.meta?.dataMode === 'closed-final' || width < 1280)
    && state.forceOrderBook !== true,
  );
  const canShowBook = Boolean(
    parsedBook
    && !autoCollapseBookMacro
    && !autoCollapseBookTimeline
    && (width >= 520 || state.forceOrderBook === true),
  );
  const orderBookW = canShowBook
    ? (Number.isFinite(Number(state.orderBookWidth)) && Number(state.orderBookWidth) >= 0
      ? Number(state.orderBookWidth)
      : (isTimelineBalls ? 44 : (isDesktop ? 54 : 44)))
    : 0;

  return { svpW, axisW, orderBookW, showPctAxis, preClose, parsedBook, estimatedLod, isTimelineBalls };
}

function resolveActiveVolumeProfile(result, svpScope, vp, priceStep, decimals) {
  const allBars = result?.bars || [];
  const hasBarLevels = allBars.some(b => Array.isArray(b?.levels) && b.levels.length > 0);
  if ((svpScope === 'merged' || svpScope === 'window') && result?.compositeProfile) {
    return result.compositeProfile;
  }
  if (svpScope === 'visible' && hasBarLevels) {
    return computeMergedVolumeProfile(allBars, vp.start, vp.end, priceStep, decimals, 0.70);
  }
  if ((svpScope === 'merged' || svpScope === 'window') && hasBarLevels) {
    return computeMergedVolumeProfile(allBars, 0, allBars.length - 1, priceStep, decimals, 0.70);
  }
  if (result?.compositeProfile && (Array.isArray(result.compositeProfile.buckets) || Array.isArray(result.compositeProfile.levels))) {
    return result.compositeProfile;
  }
  const sp = result?.sessionProfile;
  if (sp && (Array.isArray(sp.buckets) || Array.isArray(sp.levels))) return sp;
  if (!hasBarLevels) return null;
  return computeMergedVolumeProfile(allBars, 0, allBars.length - 1, priceStep, decimals, 0.70);
}

// Web Base P0-2 共享宽体买卖拆分 SVP + 全宽 VAH/POC/VAL 线 + 内联数值标签 + 右缘 70% 价值区支架
function paintSplitVolumeProfileAndVaLines(ctx, {
  c,
  activeProfile,
  layers,
  svpW,
  plotLeft,
  plotRight,
  footprintRight,
  plotTop,
  plotBottom,
  priceToY,
  minPrice,
  maxPrice,
  priceStep,
  rowH,
  tickSize,
  isMultiDay,
  sessionCount,
  svpScope,
  isTimelineBalls = false,
  isDesktop = true,
}) {
  if (!activeProfile) return;
  const vah = Number.isFinite(Number(activeProfile.vah)) ? Number(activeProfile.vah) : null;
  const val = Number.isFinite(Number(activeProfile.val)) ? Number(activeProfile.val) : null;
  const poc = Number.isFinite(Number(activeProfile.pocPrice)) ? Number(activeProfile.pocPrice) : null;
  const yVah = vah != null && vah >= minPrice && vah <= maxPrice ? priceToY(vah) : null;
  const yVal = val != null && val >= minPrice && val <= maxPrice ? priceToY(val) : null;
  const yPoc = poc != null && poc >= minPrice && poc <= maxPrice ? priceToY(poc) : null;

  const isWideSvp = svpW >= 64;
  const showVaBracket = Boolean(
    layers.valueArea !== false
    && svpW >= 100
    && yVah != null && yVal != null
    && (yVal - yVah) >= 44
    && (isMultiDay || isTimelineBalls),
  );

  // 1) 右侧 SVP 买卖拆分柱体
  if (svpW > 0) {
    const rawBuckets = (activeProfile.buckets || activeProfile.levels || [])
      .filter(bk => bk.price >= minPrice - priceStep && bk.price <= maxPrice + priceStep);
    // Canvas 桥接模式下合并高密价格桶（分时球合并至 <=28 行，其余 <=40 行），兼顾视觉平滑与 <15KB 字节门禁
    let buckets = rawBuckets;
    const recMaxBuckets = isTimelineBalls ? 28 : 40;
    if (false && rawBuckets.length > recMaxBuckets) {
      const groupSize = Math.ceil(rawBuckets.length / recMaxBuckets);
      const binned = [];
      let maxTotal = 1;
      for (let i = 0; i < rawBuckets.length; i += groupSize) {
        const end = Math.min(rawBuckets.length, i + groupSize);
        let sumPrice = 0;
        let sumAsk = 0;
        let sumBid = 0;
        let sumTot = 0;
        let anyVa = false;
        let anyPoc = false;
        for (let k = i; k < end; k += 1) {
          const bk = rawBuckets[k];
          const tv = Number(bk.totalVol ?? ((bk.askVol || 0) + (bk.bidVol || 0))) || 0;
          sumPrice += bk.price;
          sumAsk += Number(bk.askVol) || 0;
          sumBid += Number(bk.bidVol) || 0;
          sumTot += tv;
          if (bk.inValueArea) anyVa = true;
          if (bk.isVpoc) anyPoc = true;
        }
        if (sumTot > maxTotal) maxTotal = sumTot;
        binned.push({
          price: sumPrice / (end - i),
          askVol: sumAsk,
          bidVol: sumBid,
          totalVol: sumTot,
          buyRatio: (sumAsk + sumBid) > 0 ? sumAsk / (sumAsk + sumBid) : 0.5,
          inValueArea: anyVa,
          isVpoc: anyPoc,
          volNorm: 0,
        });
      }
      for (const b of binned) b.volNorm = b.totalVol / maxTotal;
      buckets = binned;
    }
    const bracketPad = showVaBracket ? 16 : 4;
    const maxSvpBarW = Math.max(8, svpW - bracketPad - 2);
    const bucketRowH = buckets.length > 2
      ? Math.max(1.8, Math.min(8, ((plotBottom - plotTop) / Math.max(12, buckets.length)) * 0.85))
      : Math.max(1.5, rowH - 1);
    const svpRowH = isWideSvp
      ? Math.max(2.0, Math.min(buckets.length !== rawBuckets.length ? bucketRowH : (rowH > 1.5 ? rowH - 0.8 : bucketRowH), 7.5))
      : Math.max(1.5, rowH - 1);

    const outSellRects = [];
    const outBuyRects = [];
    const outPlainRects = [];
    const vaSellRects = [];
    const vaBuyRects = [];
    let pocRect = null;

    for (let i = 0; i < buckets.length; i += 1) {
      const bk = buckets[i];
      if (bk.price < minPrice - priceStep || bk.price > maxPrice + priceStep) continue;
      const yTop = priceToY(bk.price) - svpRowH / 2;
      const totalW = Math.max(1.5, (bk.volNorm || 0) * maxSvpBarW);
      // 宽体 SVP 左对齐向右伸展（对标机构宽体分布图），窄版 SVP 右对齐贴近 Y 轴
      const xStart = isWideSvp ? (footprintRight + 2) : (plotRight - 1 - totalW);
      const askShare = bk.buyRatio ?? (bk.askVol / Math.max(1, (bk.askVol || 0) + (bk.bidVol || 0)));
      const buyW = totalW * askShare;
      const sellW = totalW - buyW;

      if (bk.isVpoc) {
        pocRect = [xStart, yTop, totalW, Math.max(2.2, svpRowH)];
        if (sellW > 0.5) vaSellRects.push([xStart, yTop, sellW, svpRowH]);
        if (buyW > 0.5) vaBuyRects.push([xStart + sellW, yTop, buyW, svpRowH]);
      } else if (bk.inValueArea) {
        if (sellW > 0.5) vaSellRects.push([xStart, yTop, sellW, svpRowH]);
        if (buyW > 0.5) vaBuyRects.push([xStart + sellW, yTop, buyW, svpRowH]);
      } else if (layers.splitSvp !== false) {
        if (sellW > 0.5) outSellRects.push([xStart, yTop, sellW, svpRowH]);
        if (buyW > 0.5) outBuyRects.push([xStart + sellW, yTop, buyW, svpRowH]);
      } else {
        outPlainRects.push([xStart, yTop, totalW, svpRowH]);
      }
    }

    if (outPlainRects.length) {
      ctx.setFillStyle(c.svpOutFill);
      for (const r of outPlainRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (outSellRects.length) {
      ctx.setFillStyle(c.wideSvpOutSell || c.orderBookAskBar || c.svpOutFill);
      for (const r of outSellRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (outBuyRects.length) {
      ctx.setFillStyle(c.wideSvpOutBuy || c.orderBookBidBar || c.svpOutFill);
      for (const r of outBuyRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (vaSellRects.length) {
      ctx.setFillStyle(c.wideSvpVaSell || c.svpVaBid);
      for (const r of vaSellRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (vaBuyRects.length) {
      ctx.setFillStyle(c.wideSvpVaBuy || c.svpVaAsk);
      for (const r of vaBuyRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (pocRect) {
      ctx.setFillStyle(isWideSvp ? (c.wideSvpPocGlow || c.svpPocFill) : c.svpPocFill);
      ctx.fillRect(pocRect[0], pocRect[1], pocRect[2], pocRect[3]);
    }
  }

  // 2) 全宽水平 VAH（金）/ POC（靛紫）/ VAL（青绿）参考线（主图细虚线 + 宽 SVP 实线）
  const drawHorizontalRef = (y, color, fpDash, fpLw, svpLw) => {
    if (y == null || y < plotTop + 1 || y > plotBottom - 1) return;
    ctx.setStrokeStyle(color);
    ctx.setLineWidth(fpLw);
    ctx.setLineDash(fpDash);
    drawLine(ctx, plotLeft, y, footprintRight, y);
    ctx.setLineDash([]);
    if (svpW > 0) {
      ctx.setLineWidth(isWideSvp ? svpLw : fpLw);
      drawLine(ctx, footprintRight, y, plotRight, y);
    }
  };
  if (layers.valueArea !== false) {
    drawHorizontalRef(yVah, c.vahLine || c.warn, [4, 3], 0.85, 1.3);
    drawHorizontalRef(yVal, c.valLine || c.down, [4, 3], 0.85, 1.3);
  }
  if (layers.sessionProfile !== false) {
    drawHorizontalRef(yPoc, c.pocLine || c.svpPocFill, [2, 3], 0.9, 1.5);
  }

  // 3) 宽体 SVP 内联 VAH / POC / VAL 数值标签（三标签垂直防碰撞）
  const placedSvpTags = [];
  if (isWideSvp) {
    const tagCandidates = [];
    if (layers.valueArea !== false && yVah != null && yVah >= plotTop + 8 && yVah <= plotBottom - 6) {
      tagCandidates.push({ key: 'VAH', y: yVah, price: vah, color: c.vahLine || c.warn });
    }
    if (layers.sessionProfile !== false && yPoc != null && yPoc >= plotTop + 8 && yPoc <= plotBottom - 6) {
      tagCandidates.push({ key: 'POC', y: yPoc, price: poc, color: c.pocLine || c.svpPocFill });
    }
    if (layers.valueArea !== false && yVal != null && yVal >= plotTop + 8 && yVal <= plotBottom - 6) {
      tagCandidates.push({ key: 'VAL', y: yVal, price: val, color: c.valLine || c.down });
    }
    tagCandidates.sort((a, b) => a.y - b.y);
    const minTagGap = 14;
    const minY = plotTop + 16;
    const maxY = plotBottom - 9;
    for (let i = 0; i < tagCandidates.length; i += 1) {
      tagCandidates[i].drawY = Math.max(minY, Math.min(maxY, tagCandidates[i].y - 6));
      if (i > 0 && tagCandidates[i].drawY - tagCandidates[i - 1].drawY < minTagGap) {
        tagCandidates[i - 1].drawY = Math.max(minY, tagCandidates[i - 1].drawY - 5);
        tagCandidates[i].drawY = Math.min(maxY, tagCandidates[i - 1].drawY + minTagGap);
      }
    }
    const tagFont = svpW >= 100 ? 8 : 7.5;
    const maxTagW = svpW - (showVaBracket ? 18 : 6);
    ctx.setFontSize(tagFont, true);
    ctx.setTextAlign('left');
    ctx.setTextBaseline('middle');
    for (const tc of tagCandidates) {
      const pTxt = formatOrderFlowPrice(tc.price, tickSize);
      let labelTxt = `${tc.key} ${pTxt}`;
      if (ctx.measureText(labelTxt).width + 6 > maxTagW) {
        const shortP = tc.price >= 100 ? Math.round(tc.price).toString() : pTxt;
        labelTxt = `${tc.key} ${shortP}`;
      }
      if (ctx.measureText(labelTxt).width + 6 > maxTagW) labelTxt = tc.key;
      const tw = Math.min(maxTagW, ctx.measureText(labelTxt).width + 6);
      const th = 12;
      const tx = footprintRight + 3;
      const ty = tc.drawY - th / 2;
      if (false && isTimelineBalls) {
        ctx.setFillStyle(c.keyLevelBg);
        ctx.fillRect(tx, ty, tw, th);
        ctx.setStrokeStyle(tc.color);
        ctx.setLineWidth(0.75);
        ctx.strokeRect(tx, ty, tw, th);
      } else {
        drawRoundedRect(ctx, tx, ty, tw, th, 2, c.keyLevelBg, tc.color, 0.75);
      }
      ctx.setFillStyle(tc.color);
      ctx.fillText(labelTxt, tx + 3, tc.drawY);
      placedSvpTags.push({ y: tc.drawY, ty, th });
    }
  }

  // 4) 右缘 70% 价值区纵向跨度支架（5日/10日/20日 & 分时球宽 SVP）
  if (showVaBracket) {
    const xBr = plotRight - 6.5;
    const topBr = Math.max(plotTop + 14, yVah);
    const botBr = Math.min(plotBottom - 4, yVal);
    if (botBr - topBr >= 36) {
      ctx.setStrokeStyle(c.vaBracket || c.axisText);
      ctx.setLineWidth(1.0);
      ctx.beginPath();
      ctx.moveTo(xBr, topBr);
      ctx.lineTo(xBr, botBr);
      ctx.moveTo(xBr - 3, topBr);
      ctx.lineTo(xBr + 2.5, topBr);
      ctx.moveTo(xBr - 3, botBr);
      ctx.lineTo(xBr + 2.5, botBr);
      // 顶部小向上箭头
      ctx.moveTo(xBr - 2.5, topBr + 4);
      ctx.lineTo(xBr, topBr);
      ctx.lineTo(xBr + 2.5, topBr + 4);
      ctx.stroke();

      const vaPctWidth = val > 0 ? (((vah - val) / val) * 100).toFixed(1) : '';
      const brLabel = (svpW >= 120 && vaPctWidth) ? `70%价值区 ${vaPctWidth}%` : '70%价值区';
      ctx.setFontSize(7.5, true);
      const bw = ctx.measureText(brLabel).width + 6;
      let midY = (topBr + botBr) / 2;
      if (placedSvpTags.some(t => Math.abs(t.y - midY) < 13)) {
        const upCand = topBr + 16;
        const dnCand = botBr - 12;
        if (!placedSvpTags.some(t => Math.abs(t.y - upCand) < 13)) midY = upCand;
        else if (!placedSvpTags.some(t => Math.abs(t.y - dnCand) < 13)) midY = dnCand;
      }
      if (!placedSvpTags.some(t => Math.abs(t.y - midY) < 12) && bw < svpW - 14) {
        const bx = Math.max(footprintRight + 3, xBr - bw - 3);
        drawRoundedRect(ctx, bx, midY - 6, bw, 12, 2, c.keyLevelBg, c.vaBracket || c.border, 0.7);
        ctx.setFillStyle(c.textSecondary);
        ctx.setTextAlign('center');
        ctx.setTextBaseline('middle');
        ctx.fillText(brLabel, bx + bw / 2, midY);
      }
    }
  }

  // 5) SVP 顶角口径微标
  if (svpW >= 36 && (isMultiDay || isTimelineBalls || isWideSvp)) {
    const svpTag = isTimelineBalls
      ? '日内分布'
      : svpScope === 'visible'
        ? '视窗分布'
        : (svpScope === 'merged' || svpScope === 'window')
          ? (sessionCount >= 18 ? '20日分布' : '多日分布')
          : '当日分布';
    ctx.setFontSize(7.5, true);
    ctx.setFillStyle(c.textMuted);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(svpTag, footprintRight + svpW / 2, plotTop + 7.5);
  }
}

function buildCellHitTester({ hitBars, rowH, priceToY, imbalanceMode, plotRect }) {
  const makeHalfRect = (hb, lv, side) => {
    const ym = priceToY(lv.price);
    const yTop = ym - rowH / 2;
    const halfW = Math.max(2, (hb.gridRight - hb.gridLeft) / 2);
    return side === 'bid'
      ? { x: hb.gridLeft, y: yTop, w: halfW, h: rowH }
      : { x: hb.gridMid, y: yTop, w: halfW, h: rowH };
  };

  return (x, y) => {
    if (x < plotRect.left || x > plotRect.footprintRight || y < plotRect.top || y > plotRect.bottom) return null;
    const hb = hitBars.find(b => x >= b.slotLeft && x <= b.slotRight);
    if (!hb || !hb.bar?.levels?.length) return null;

    const lvs = hb.bar.levels;
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let j = 0; j < lvs.length; j += 1) {
      const ym = priceToY(lvs[j].price);
      const d = Math.abs(y - ym);
      if (d <= rowH * 0.65 && d < bestDist) {
        bestDist = d;
        bestIdx = j;
      }
    }
    if (bestIdx < 0) return null;
    const lv = lvs[bestIdx];
    const side = x < hb.gridMid ? 'bid' : 'ask';

    let pairLevelIndex = -1;
    const pairSide = side === 'ask' ? 'bid' : 'ask';
    if (imbalanceMode === 'horizontal') {
      pairLevelIndex = bestIdx;
    } else if (side === 'ask' && bestIdx >= 1) {
      const prevLv = lvs[bestIdx - 1];
      if (lv.bucketIdx == null || prevLv.bucketIdx == null || lv.bucketIdx === prevLv.bucketIdx + 1) {
        pairLevelIndex = bestIdx - 1;
      }
    } else if (side === 'bid' && bestIdx <= lvs.length - 2) {
      const nextLv = lvs[bestIdx + 1];
      if (lv.bucketIdx == null || nextLv.bucketIdx == null || nextLv.bucketIdx === lv.bucketIdx + 1) {
        pairLevelIndex = bestIdx + 1;
      }
    }
    const pairLevel = pairLevelIndex >= 0 ? lvs[pairLevelIndex] : null;
    const pairRatio = side === 'ask' ? (lv.diagBuyRatio ?? lv.buyRatio) : (lv.diagSellRatio ?? lv.sellRatio);
    const isPairImbalanced = side === 'ask' ? Boolean(lv.buyImb) : Boolean(lv.sellImb);
    const imbalanceDir = isPairImbalanced ? (side === 'ask' ? 'buy' : 'sell') : null;

    return {
      barIndex: hb.barIndex,
      bar: hb.bar,
      levelIndex: bestIdx,
      side,
      price: lv.price,
      level: lv,
      pairLevelIndex,
      pairSide,
      pairLevel,
      pairRatio,
      isPairImbalanced,
      imbalanceDir,
      cellRect: makeHalfRect(hb, lv, side),
      pairRect: pairLevel ? makeHalfRect(hb, pairLevel, pairSide) : null,
    };
  };
}

function buildBubbleHitTester(hitBubbles) {
  return (x, y) => {
    if (!hitBubbles.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < hitBubbles.length; i += 1) {
      const hb = hitBubbles[i];
      const dx = x - hb.cx;
      const dy = y - hb.cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const hitRad = Math.max(hb.r + 4, 8.5);
      if (dist <= hitRad && dist < bestDist) {
        bestDist = dist;
        best = hb;
      }
    }
    return best;
  };
}

function buildSweepHitTester(hitSweeps) {
  return (x, y) => {
    if (!hitSweeps.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < hitSweeps.length; i += 1) {
      const hs = hitSweeps[i];
      const dx = x - hs.cx;
      const dy = y - hs.cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const hitRad = Math.max(hs.r || 9, 9);
      if (dist <= hitRad && dist < bestDist) {
        bestDist = dist;
        best = hs;
      }
    }
    return best;
  };
}

function createHitTest(bars, signals, zones, plotRect, yToPrice, hitTestCell, hitTestBubble, hitTestSweep) {
  return (x, y) => {
    const cell = hitTestCell(x, y);
    const bubbleHit = hitTestBubble(x, y);
    const sweepHit = hitTestSweep ? hitTestSweep(x, y) : null;
    for (let i = signals.length - 1; i >= 0; i -= 1) {
      const s = signals[i];
      if (x >= s.x - 4 && x <= s.x + s.width + 4 && y >= s.y - 4 && y <= s.y + s.height + 4) {
        return { kind: 'signal', signal: s.signal, setup: s.setup, opportunity: s.setup, barIndex: s.barIndex, cell, bubble: bubbleHit?.bubble || null, sweep: sweepHit?.sweep || null, price: yToPrice(y) };
      }
    }
    if (sweepHit) {
      const matchedBar = bars.find(b => b.barIndex === sweepHit.barIndex) || null;
      return {
        kind: 'sweep',
        sweep: sweepHit.sweep,
        barIndex: sweepHit.barIndex,
        bar: matchedBar?.bar || null,
        cell,
        bubble: bubbleHit?.bubble || null,
        price: sweepHit.sweep.endPrice,
      };
    }
    if (bubbleHit) {
      const matchedBar = bars.find(b => b.barIndex === bubbleHit.bubble.barIndex) || null;
      return {
        kind: 'bubble',
        bubble: bubbleHit.bubble,
        barIndex: bubbleHit.bubble.barIndex,
        bar: matchedBar?.bar || null,
        cell,
        sweep: null,
        price: bubbleHit.bubble.price,
      };
    }
    let matchedBar = null;
    for (let i = 0; i < bars.length; i += 1) {
      const b = bars[i];
      if (x >= b.slotLeft && x <= b.slotRight && y >= plotRect.top - 28 && y <= plotRect.bottom + 24) {
        matchedBar = b;
        break;
      }
    }
    let matchedZone = null;
    for (let i = zones.length - 1; i >= 0; i -= 1) {
      const z = zones[i];
      if (x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height) {
        matchedZone = z;
        break;
      }
    }
    if (matchedBar) {
      return {
        kind: 'bar',
        barIndex: matchedBar.barIndex,
        bar: matchedBar.bar,
        cell,
        bubble: null,
        sweep: null,
        zone: matchedZone ? matchedZone.zone : null,
        price: yToPrice(y),
      };
    }
    if (matchedZone) {
      return { kind: 'zone', zone: matchedZone.zone, zoneKind: matchedZone.kind, cell: null, bubble: null, sweep: null, price: yToPrice(y) };
    }
    return { kind: 'empty', barIndex: -1, cell: null, bubble: null, sweep: null, price: yToPrice(y) };
  };
}

function paintDiagonalHoverHighlight(ctx, { hitBars, hoveredSpec, rowH, priceToY, imbalanceMode, c }) {
  if (!hoveredSpec || !Number.isInteger(hoveredSpec.barIndex) || !Number.isInteger(hoveredSpec.levelIndex)) return;
  const hb = hitBars.find(b => b.barIndex === hoveredSpec.barIndex);
  const lv = hb?.bar?.levels?.[hoveredSpec.levelIndex];
  if (!hb || !lv) return;

  const side = hoveredSpec.side === 'bid' ? 'bid' : 'ask';
  const halfW = Math.max(2, (hb.gridRight - hb.gridLeft) / 2);
  const yMid = priceToY(lv.price);
  const cellRect = { x: side === 'bid' ? hb.gridLeft : hb.gridMid, y: yMid - rowH / 2, w: halfW, h: rowH };

  let pairIdx = -1;
  const pairSide = side === 'ask' ? 'bid' : 'ask';
  if (imbalanceMode === 'horizontal') pairIdx = hoveredSpec.levelIndex;
  else if (side === 'ask' && hoveredSpec.levelIndex >= 1) {
    const prevLv = hb.bar.levels[hoveredSpec.levelIndex - 1];
    if (lv.bucketIdx == null || prevLv.bucketIdx == null || lv.bucketIdx === prevLv.bucketIdx + 1) pairIdx = hoveredSpec.levelIndex - 1;
  } else if (side === 'bid' && hoveredSpec.levelIndex <= hb.bar.levels.length - 2) {
    const nextLv = hb.bar.levels[hoveredSpec.levelIndex + 1];
    if (lv.bucketIdx == null || nextLv.bucketIdx == null || nextLv.bucketIdx === lv.bucketIdx + 1) pairIdx = hoveredSpec.levelIndex + 1;
  }
  const pairLv = pairIdx >= 0 ? hb.bar.levels[pairIdx] : null;
  const isImb = side === 'ask' ? Boolean(lv.buyImb) : Boolean(lv.sellImb);
  const pairColor = isImb ? (side === 'ask' ? c.buyImbText : c.sellImbText) : c.diagLine;

  if (pairLv) {
    const pMid = priceToY(pairLv.price);
    const pairRect = { x: pairSide === 'bid' ? hb.gridLeft : hb.gridMid, y: pMid - rowH / 2, w: halfW, h: rowH };
    ctx.setStrokeStyle(pairColor);
    ctx.setLineWidth(1.3);
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(pairRect.x + 0.5, pairRect.y + 0.5, pairRect.w - 1, Math.max(1, pairRect.h - 1));
    ctx.setLineDash([]);
    const xFrom = side === 'ask' ? cellRect.x : cellRect.x + cellRect.w;
    const xTo = pairSide === 'bid' ? pairRect.x + pairRect.w : pairRect.x;
    ctx.setLineWidth(1.2);
    drawLine(ctx, xFrom, yMid, xTo, pMid);
  }
  ctx.setStrokeStyle(c.diagHighlight);
  ctx.setLineWidth(1.5);
  ctx.strokeRect(cellRect.x + 0.5, cellRect.y + 0.5, cellRect.w - 1, Math.max(1, cellRect.h - 1));
}

function drawBatchedCircles(ctx, circles, { fillStyle = null, strokeStyle = null, lineWidth = 1.2, dash = [] }) {
  if (!circles.length) return;
  ctx.setLineDash(dash);
  ctx.beginPath();
  for (let i = 0; i < circles.length; i += 1) {
    const { cx, cy, r } = circles[i];
    const rx = r1(cx);
    const ry = r1(cy);
    const rr = r1(r);
    ctx.moveTo(rx + rr, ry);
    ctx.arc(rx, ry, rr, 0, TWO_PI);
  }
  if (fillStyle) {
    ctx.setFillStyle(fillStyle);
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.setStrokeStyle(strokeStyle);
    ctx.setLineWidth(lineWidth);
    ctx.stroke();
  }
  if (dash.length) ctx.setLineDash([]);
}

function drawBatchedArcs(ctx, arcs, { strokeStyle, lineWidth = 2.0, lineCap = 'round' }) {
  if (!arcs.length) return;
  ctx.setStrokeStyle(strokeStyle);
  ctx.setLineWidth(lineWidth);
  ctx.setLineCap(lineCap);
  ctx.beginPath();
  for (let i = 0; i < arcs.length; i += 1) {
    const { cx, cy, r, sAng, eAng } = arcs[i];
    const rx = r1(cx);
    const ry = r1(cy);
    const rr = r1(r);
    ctx.moveTo(r1(rx + rr * Math.cos(sAng)), r1(ry + rr * Math.sin(sAng)));
    ctx.arc(rx, ry, rr, sAng, eAng, false);
  }
  ctx.stroke();
  ctx.setLineCap('butt');
}

function resolveAnnotationColor(colorKey, c) {
  switch (colorKey) {
    case 'planFocus': return c.planFocusBorder || c.accent;
    case 'planDefense': return c.planDefenseLine || c.up;
    case 'planTarget1': return c.planTarget1Line || c.diagLine;
    case 'planTarget2': return c.planTarget2Line || c.sellImbText;
    case 'costAvg': return c.costAvgLine || c.diagLine;
    case 'svpPoc': return c.svpPocFill || c.warn;
    case 'vaBorder': return c.vaBorder || c.accent;
    default: return c.keyLevelLine;
  }
}

export function paintOrderFlowFootprint(rawCtx, state = {}) {
  if (!rawCtx) return null;
  if (state.chartMode === 'timeline_balls' || state.result?.meta?.chartMode === 'timeline_balls') {
    return paintOrderFlowTimelineBalls(rawCtx, state);
  }
  const width = Math.max(120, Number(state.width) || 375);
  const height = Math.max(160, Number(state.height) || 360);
  const dpr = Math.max(1, Number(state.dpr) || 1);
  const scale = Number.isFinite(state.scale) && state.scale > 0
    ? Number(state.scale)
    : (state.applyDprScale ? dpr : 1);
  const theme = state.theme === 'dark' ? 'dark' : 'light';
  const colorScheme = state.colorScheme === 'ashare' ? 'ashare' : 'book';
  const c = getOrderFlowPalette(theme, colorScheme);
  const ctx = adaptContext(rawCtx, scale, { supportsBoldFont: state.supportsBoldFont });

  const layers = {
    poc: true,
    sessionProfile: true,
    splitSvp: true,
    heatmap: true,
    stackedZones: true,
    allStackedZones: false,
    ratios: true,
    allRatios: false,
    vwap: true,
    vwapBands: false,
    keyLevels: false,
    absorption: true,
    signals: true,
    topMetrics: true,
    bottomMetrics: true,
    valueArea: true,
    grid: true,
    bigOrderBubbles: true,
    planOverlay: state.showPlanOverlay ?? false,
    trendColoring: true,
    sweepMarkers: true,
    maLines: undefined,
    orderBook: true,
    pctAxis: false,
    ...(state.layers || {}),
  };

  const result = state.result;
  const isTimelineSub = Boolean(state.chartMode === 'timeline_balls' || result?.meta?.chartMode === 'timeline_balls');
  // Web Base P0-8：分时球副图（CVD / 资金流 / 量能）严格剔除未来空槽 b.isFuture，防止盘中 14:02–15:00 绘出虚假红色横条！
  const allBars = isTimelineSub && Array.isArray(result?.timelineBars) && result.timelineBars.length > 0
    ? result.timelineBars.filter(b => b && !b.isFuture)
    : (Array.isArray(result?.bars) ? result.bars : []);
  const isDesktop = width >= 640 && state.compact !== true;
  const { svpW, axisW, orderBookW: rawOrderBookW, showPctAxis, preClose, parsedBook } = resolveRightLayoutMetrics(
    { ...state, layers },
    width,
    isDesktop,
    result,
    allBars,
  );
  const pad = {
    left: state.padding?.left ?? (isDesktop ? 8 : 4),
    right: axisW,
    top: state.padding?.top ?? 28,
    bottom: state.padding?.bottom ?? 24,
  };

  const provisionalPlotRight = Math.max(pad.left + 44, width - axisW - rawOrderBookW);
  const provisionalFpW = Math.max(36, provisionalPlotRight - svpW - pad.left);
  const vpCheck = computeViewport(allBars.length, provisionalFpW, state.startIndex, (state.visibleCount ?? state.visibleBars));
  const viewingLatest = allBars.length > 0 && vpCheck.end >= allBars.length - 1;
  const orderBookW = (rawOrderBookW > 0 && (viewingLatest || state.forceOrderBook === true)) ? rawOrderBookW : 0;

  const plotLeft = pad.left;
  const plotRight = Math.max(plotLeft + 44, width - axisW - orderBookW);
  const footprintRight = Math.max(plotLeft + 36, plotRight - svpW);
  const footprintW = footprintRight - plotLeft;
  const plotTop = pad.top;
  const plotBottom = Math.max(plotTop + 44, height - pad.bottom);
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;
  const orderBookLeft = plotRight + axisW;
  const plotRect = {
    left: plotLeft,
    right: plotRight,
    footprintRight,
    svpW,
    axisW,
    orderBookLeft,
    orderBookW,
    top: plotTop,
    bottom: plotBottom,
    width: plotW,
    footprintW,
    height: plotH,
  };

  ctx.save();
  ctx.setFillStyle(c.surface);
  ctx.fillRect(0, 0, width, height);

  if (!result || !result.ok || allBars.length === 0) {
    ctx.setFillStyle(c.textSecondary);
    ctx.setFontSize(12);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    const msg = result?.emptyReason === 'auction_only'
      ? '当前仅有集合竞价记录，等待连续竞价逐笔数据'
      : '暂无逐笔成交数据，无法构建订单流足迹图';
    ctx.fillText(msg, width / 2, height / 2);
    ctx.restore();
    const noopPrice = () => plotTop + plotH / 2;
    const noopY = () => 0;
    return {
      plotRect,
      priceRange: { min: 0, max: 0 },
      barSlotW: 0,
      barW: 0,
      rowH: 0,
      lod: 'empty',
      startIndex: 0,
      endIndex: -1,
      svpScope: 'latest_day',
      imbalanceMode: 'diagonal',
      tickSize: 0.01,
      bars: [],
      bubbles: [],
      sweeps: [],
      signals: [],
      zones: [],
      priceToY: noopPrice,
      yToPrice: noopY,
      hitTestCell: () => null,
      hitTestBubble: () => null,
      hitTestSweep: () => null,
      hitTest: () => ({ kind: 'empty', barIndex: -1, cell: null, bubble: null, sweep: null, price: 0 }),
    };
  }

  const tickSize = result.meta?.tickSize || 0.01;
  const decimals = tickSize < 0.01 ? 3 : 2;
  const priceStep = result.meta?.priceStep || tickSize;
  const imbalanceMode = result.meta?.imbalanceMode || 'diagonal';
  const sessionBreaks = Array.isArray(result.sessionBreaks) ? result.sessionBreaks : [];
  const sessionCount = sessionBreaks.length || result.meta?.sessionCount || 1;
  const isMultiDay = sessionCount > 1;
  const svpScope = state.svpScope || result.meta?.svpScope || 'latest_day';

  const vp = computeViewport(allBars.length, footprintW, state.startIndex, (state.visibleCount ?? state.visibleBars));
  const visibleBars = allBars.slice(vp.start, vp.end + 1);

  // V3+ 纯价格 Y 轴缩放 + P1-1 修复：纳入 bar.levels[0]/levels[last] 避免底桶裁切
  let minP = Infinity;
  let maxP = -Infinity;
  let maxVisibleLevelVol = 1;
  const visibleSideVols = [];
  for (const bar of visibleBars) {
    if (bar.low < minP) minP = bar.low;
    if (bar.high > maxP) maxP = bar.high;
    if (bar.levels && bar.levels.length) {
      const loLvP = bar.levels[0].price;
      const hiLvP = bar.levels[bar.levels.length - 1].price;
      if (loLvP < minP) minP = loLvP;
      if (hiLvP > maxP) maxP = hiLvP;
    }
    for (const lv of bar.levels) {
      if (lv.bidVol > maxVisibleLevelVol) maxVisibleLevelVol = lv.bidVol;
      if (lv.askVol > maxVisibleLevelVol) maxVisibleLevelVol = lv.askVol;
      if (lv.bidVol > 0) visibleSideVols.push(lv.bidVol);
      if (lv.askVol > 0) visibleSideVols.push(lv.askVol);
    }
  }
  visibleSideVols.sort((a, b) => a - b);
  const visibleMedSideVol = visibleSideVols.length ? visibleSideVols[Math.floor(visibleSideVols.length / 2)] : 1;

  if (!Number.isFinite(minP) || !Number.isFinite(maxP)) {
    minP = 0;
    maxP = 1;
  }
  const rawSpan = Math.max(priceStep * 4, maxP - minP);
  const pricePad = Math.max(priceStep * 0.7, rawSpan * 0.04);
  const minPrice = minP - pricePad;
  const maxPrice = maxP + pricePad;
  const priceSpan = Math.max(priceStep, maxPrice - minPrice);

  const headroomTop = (layers.signals || layers.absorption || layers.ratios || isMultiDay) ? 20 : 6;
  const headroomBot = (layers.signals || layers.ratios) ? 20 : 6;
  const innerTop = plotTop + headroomTop;
  const innerBottom = Math.max(innerTop + 24, plotBottom - headroomBot);
  const innerH = innerBottom - innerTop;

  const priceToY = p => innerBottom - ((p - minPrice) / priceSpan) * innerH;
  const yToPrice = y => minPrice + ((innerBottom - y) / innerH) * priceSpan;

  const barSlotW = footprintW / vp.count;
  const barGap = Math.max(2, Math.min(8, barSlotW * 0.09));
  const barW = Math.max(3, barSlotW - barGap);
  const rowH = Math.max(1.5, (priceStep / priceSpan) * innerH);

  // V3+ 三档语义 LOD 判定：Tier 1 macro_candle (<18) | Tier 2 profile (18..51) | Tier 3 footprint (>=52 & rowH>=9.0)
  const lod = barW < 18
    ? 'macro_candle'
    : (barW >= 52 && rowH >= 9.0)
      ? 'footprint'
      : 'profile';
  const isFootprintTextMode = lod === 'footprint';
  const xCenterOf = globalIdx => plotLeft + (globalIdx - vp.start + 0.5) * barSlotW;
  const xLeftOf = globalIdx => xCenterOf(globalIdx) - barW / 2;

  const hitBars = [];
  const hitBubbles = [];
  const hitSweeps = [];
  const hitSignals = [];
  const hitZones = [];
  const placedPills = [];
  // Web Base P0-1：预占位外部浮层矩形（如移动端左下 [全览]/[近柱] 胶囊），防止底背离徽章被悬浮按钮压死！
  if (Array.isArray(state.reservedOverlayRects)) {
    for (let ri = 0; ri < state.reservedOverlayRects.length; ri += 1) {
      const rr = state.reservedOverlayRects[ri];
      if (!rr) continue;
      const rx = Number(rr.x ?? rr.left);
      const ry = Number(rr.y ?? rr.top);
      const rw = Number(rr.w ?? rr.width);
      const rh = Number(rr.h ?? rr.height);
      if (Number.isFinite(rx) && Number.isFinite(ry) && Number.isFinite(rw) && Number.isFinite(rh) && rw > 0 && rh > 0) {
        placedPills.push({ x: rx, y: ry, w: rw, h: rh, reserved: true });
      }
    }
  }
  const useTrendColoring = layers.trendColoring !== false && visibleBars.some(b => Boolean(b.trendRegime));
  const pillOverlaps = (x, y, w, h) => placedPills.some(p => !(x + w + 2 < p.x || p.x + p.w + 2 < x || y + h + 2 < p.y || p.y + p.h + 2 < y));

  const isMacroMultiDayHeader = Boolean(isMultiDay && lod === 'macro_candle');
  const activeProfile = resolveActiveVolumeProfile(result, svpScope, vp, priceStep, decimals);

  // 右侧 Y 轴关键参考位预处理（16px 碰撞间距）
  const lastBar = allBars[allBars.length - 1];
  const latestPriceY = lastBar ? Math.max(plotTop + 8, Math.min(plotBottom - 8, priceToY(lastBar.close))) : null;
  const axisKeyLevelBadges = [];
  const visibleKeyRefs = [];
  if (layers.keyLevels && Array.isArray(result.referenceLevels)) {
    const priorityKeys = new Set(['prevHigh', 'prevLow', 'prevClose', 'priorVah', 'priorVal', 'openingRangeHigh', 'openingRangeLow', 'limitUp', 'limitDown']);
    const shortAxisLabel = { openingRangeHigh: '开盘高', openingRangeLow: '开盘低', limitUp: '涨停', limitDown: '跌停' };
    const candidates = result.referenceLevels
      .filter(r => priorityKeys.has(r.key) && r.price >= minPrice && r.price <= maxPrice)
      .sort((a, b) => b.priority - a.priority);
    for (const ref of candidates) {
      const y = priceToY(ref.price);
      if (y < plotTop + 4 || y > plotBottom - 4) continue;
      const lineColor = ref.key === 'limitUp' ? c.up : ref.key === 'limitDown' ? c.down : c.keyLevelLine;
      visibleKeyRefs.push({ ref, y, lineColor });
      const collidesLatest = latestPriceY != null && Math.abs(latestPriceY - y) < 16;
      const collidesBadge = axisKeyLevelBadges.some(b => Math.abs(b.y - y) < 16);
      if (!collidesLatest && !collidesBadge) {
        axisKeyLevelBadges.push({ ref, y, lineColor, axisLabel: shortAxisLabel[ref.key] || ref.label });
      }
    }
  }
  const sessionVpoc = activeProfile?.pocPrice ?? null;
  const vpocY = (layers.sessionProfile && sessionVpoc != null && sessionVpoc >= minPrice && sessionVpoc <= maxPrice)
    ? priceToY(sessionVpoc)
    : null;
  // Web Base P1-3：宽体 SVP (>=64px) 已在分布区内联绘出 POC 数值标签，右 Y 轴不再重复绘制第二枚 POC 胶囊
  const showVpocAxisPill = svpW < 64
    && vpocY != null
    && vpocY >= plotTop + 8 && vpocY <= plotBottom - 8
    && (latestPriceY == null || Math.abs(latestPriceY - vpocY) >= 16)
    && !axisKeyLevelBadges.some(b => Math.abs(b.y - vpocY) < 16);

  // 1. 价格网格线与右侧 Y 轴价格阶梯（支持可选双标尺 价格 + 较昨收%）
  ctx.setLineDash([]);
  const gridSteps = Math.max(4, Math.min(8, Math.floor(innerH / 34)));
  const gridTicks = [];
  for (let g = 0; g <= gridSteps; g += 1) {
    const p = minPrice + (priceSpan * g) / gridSteps;
    gridTicks.push({ p, y: priceToY(p) });
  }
  if (layers.grid) {
    ctx.setStrokeStyle(c.grid);
    ctx.setLineWidth(0.6);
    ctx.beginPath();
    for (const gt of gridTicks) {
      ctx.moveTo(plotLeft, gt.y);
      ctx.lineTo(plotRight, gt.y);
    }
    ctx.stroke();
  }
  ctx.setFontSize(isDesktop ? 9 : 8.5);
  ctx.setTextBaseline('middle');
  const visibleTicks = gridTicks.filter(gt => !(
    (latestPriceY != null && Math.abs(latestPriceY - gt.y) < 16)
    || (showVpocAxisPill && Math.abs(vpocY - gt.y) < 16)
    || axisKeyLevelBadges.some(b => Math.abs(b.y - gt.y) < 16)
  ));
  ctx.setFillStyle(c.axisText);
  ctx.setTextAlign('left');
  for (const gt of visibleTicks) {
    ctx.fillText(formatOrderFlowPrice(gt.p, tickSize), plotRight + 4, gt.y);
  }
  if (showPctAxis && preClose > 0 && visibleTicks.length) {
    ctx.setFontSize(isDesktop ? 8 : 7.5);
    ctx.setTextAlign('right');
    const pctX = plotRight + axisW - 3;
    for (const gt of visibleTicks) {
      const pctText = formatPctFromPreClose(gt.p, preClose);
      if (!pctText) continue;
      ctx.setFillStyle(gt.p > preClose + 1e-6 ? c.up : gt.p < preClose - 1e-6 ? c.down : c.axisText);
      ctx.fillText(pctText, pctX, gt.y);
    }
  }

  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(0.8);
  ctx.beginPath();
  ctx.moveTo(plotRight, plotTop);
  ctx.lineTo(plotRight, plotBottom);
  ctx.moveTo(plotLeft, plotTop);
  ctx.lineTo(plotRight, plotTop);
  ctx.moveTo(plotLeft, plotBottom);
  ctx.lineTo(plotRight, plotBottom);
  if (orderBookW > 0) {
    ctx.moveTo(orderBookLeft, plotTop);
    ctx.lineTo(orderBookLeft, plotBottom);
  }
  ctx.stroke();
  if (svpW > 0) {
    ctx.setStrokeStyle(c.grid);
    ctx.setLineWidth(0.6);
    drawLine(ctx, footprintRight, plotTop, footprintRight, plotBottom);
  }

  // 主绘图区裁剪
  ctx.save();
  ctx.beginPath();
  ctx.rect(plotLeft, plotTop, plotW, plotH);
  ctx.clip();

  // 1b. 多日交替底纹与垂直交易日分界线
  const dayBadgeQueue = [];
  if (isMultiDay) {
    let runStart = -1;
    let runSess = -1;
    const flushOddTint = endIdx => {
      if (runStart < 0) return;
      const x1 = plotLeft + runStart * barSlotW;
      const x2 = plotLeft + (endIdx + 1) * barSlotW;
      ctx.setFillStyle(c.altDayTint || 'rgba(148, 163, 184, 0.025)');
      ctx.fillRect(x1, plotTop, Math.max(0, x2 - x1), plotH);
      runStart = -1;
      runSess = -1;
    };
    for (let i = 0; i < visibleBars.length; i += 1) {
      const sIdx = visibleBars[i].sessionIndex ?? 0;
      if (sIdx % 2 === 1) {
        if (runStart < 0) { runStart = i; runSess = sIdx; }
        else if (sIdx !== runSess) { flushOddTint(i - 1); runStart = i; runSess = sIdx; }
      } else if (runStart >= 0) {
        flushOddTint(i - 1);
      }
    }
    flushOddTint(visibleBars.length - 1);

    const dividerXs = [];
    for (let i = 0; i < visibleBars.length; i += 1) {
      const b = visibleBars[i];
      const gIdx = vp.start + i;
      const sb = sessionBreaks[b.sessionIndex];
      const dateTxt = b.shortDate || sb?.shortDate || '';
      const suffix = sb?.isExDividend ? '·除权' : (sb?.directionFidelity && sb.directionFidelity !== 'exchange-side' ? '·推算' : '');
      const daySpanPx = (sb?.barCount || 0) * barSlotW;
      const pctSuffix = (daySpanPx >= 56 && Number.isFinite(sb?.changePct))
        ? ` ${sb.changePct > 0 ? '+' : ''}${sb.changePct.toFixed(2)}%`
        : '';
      const pctTone = Number.isFinite(sb?.changePct) ? (sb.changePct > 0 ? 'bull' : sb.changePct < 0 ? 'bear' : 'neutral') : 'neutral';
      if (b.isSessionFirstBar && gIdx > 0) {
        const divX = plotLeft + i * barSlotW;
        dividerXs.push(divX);
        if (dateTxt) dayBadgeQueue.push({ x: divX + 4, label: `${dateTxt}${pctSuffix}${suffix}`, pctTone: pctSuffix ? pctTone : 'neutral' });
      } else if (i === 0 && dateTxt) {
        dayBadgeQueue.push({ x: plotLeft + 4, label: `${dateTxt}${pctSuffix}${suffix}`, pctTone: pctSuffix ? pctTone : 'neutral' });
      }
    }
    if (dividerXs.length) {
      ctx.setStrokeStyle(c.sessionDivider || c.border);
      ctx.setLineWidth(1.0);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (const dx of dividerXs) {
        ctx.moveTo(dx, plotTop);
        ctx.lineTo(dx, plotBottom);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 2. 70% 价值区间微淡背景填充（VAH/POC/VAL 水平线与内联数字标签由步骤 7 统一绘制）
  if (layers.valueArea && activeProfile) {
    const { vah, val } = activeProfile;
    const yVah = priceToY(vah);
    const yVal = priceToY(val);
    if (yVal > plotTop && yVah < plotBottom) {
      const topY = Math.max(plotTop, yVah);
      const botY = Math.min(plotBottom, yVal);
      if (botY > topY) {
        ctx.setFillStyle(c.vaFill);
        ctx.fillRect(plotLeft, topY, footprintW, botY - topY);
        ctx.setFillStyle(c.vaBorder);
        ctx.fillRect(svpW > 0 ? footprintRight : plotLeft, topY, 2, botY - topY);
      }
    }
  }

  // 2b. V3+ 确定性 T+1 结构计划区带与可管理图上标注（支持 hiddenAnnotationIds 与移动端 3 线精简模式）
  const planElbowQueue = [];
  if (layers.planOverlay && Array.isArray(result.chartAnnotations) && result.chartAnnotations.length) {
    const hiddenSet = state.hiddenAnnotationIds instanceof Set
      ? state.hiddenAnnotationIds
      : new Set(Array.isArray(state.hiddenAnnotationIds) ? state.hiddenAnnotationIds : []);
    const explicitVis = state.visibleAnnotationIds instanceof Set
      ? state.visibleAnnotationIds
      : (Array.isArray(state.visibleAnnotationIds) ? new Set(state.visibleAnnotationIds) : null);
    const isPortraitPlan = Boolean(state.compactPlan === true || (!isDesktop && width < 500));
    const portraitCore = new Set(['focus_zone', 'defense', 'weighted_cost']);
    if (!result.chartAnnotations.some(a => a.id === 'weighted_cost')) portraitCore.add('window_poc');

    const activeAnns = result.chartAnnotations.filter(ann => {
      if (hiddenSet.has(ann.id)) return false;
      if (explicitVis) return explicitVis.has(ann.id);
      if (isPortraitPlan) return portraitCore.has(ann.id);
      return ann.defaultVisible === true;
    });

    for (const ann of activeAnns) {
      const col = resolveAnnotationColor(ann.colorKey, c);
      if (ann.kind === 'band' && Number.isFinite(ann.lowPrice) && Number.isFinite(ann.highPrice)) {
        const yTop = priceToY(ann.highPrice);
        const yBot = priceToY(ann.lowPrice);
        if (yBot >= plotTop && yTop <= plotBottom) {
          const rTop = Math.max(plotTop, yTop);
          const rBot = Math.min(plotBottom, yBot);
          if (rBot > rTop + 1) {
            ctx.setFillStyle(c.planFocusFill || 'rgba(59, 130, 246, 0.12)');
            ctx.fillRect(plotLeft, rTop, footprintW, rBot - rTop);
            ctx.setStrokeStyle(col);
            ctx.setLineWidth(0.8);
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(plotLeft, rTop);
            ctx.lineTo(footprintRight, rTop);
            ctx.moveTo(plotLeft, rBot);
            ctx.lineTo(footprintRight, rBot);
            ctx.stroke();
            ctx.setLineDash([]);
            planElbowQueue.push({ ann, lineY: (rTop + rBot) / 2, color: col, isPortraitPlan });
          }
        }
      } else if (Number.isFinite(ann.price)) {
        if (ann.price < minPrice || ann.price > maxPrice) continue;
        const y = priceToY(ann.price);
        if (y < plotTop + 2 || y > plotBottom - 2) continue;
        // 避免与已有 valueArea 重复绘制 vah/val 线条，但仍保留其左缘结构标签
        if (ann.id !== 'vah' && ann.id !== 'val') {
          ctx.setStrokeStyle(col);
          ctx.setLineWidth(ann.id === 'defense' ? 1.0 : 0.8);
          ctx.setLineDash(ann.dashed === false ? [] : [5, 3]);
          drawLine(ctx, plotLeft, y, footprintRight, y);
          ctx.setLineDash([]);
        }
        planElbowQueue.push({ ann, lineY: y, color: col, isPortraitPlan });
      }
    }
  }

  // 3. 空心吸收区间框（Web Base 统一色温：底部承接吸筹=暖金+2px实心底边，高位派发=冷青+2px实心顶边）
  const absorptionPillQueue = [];
  if (layers.absorption && Array.isArray(result.absorptionZones)) {
    for (const az of result.absorptionZones) {
      if (az.endBarIndex < vp.start || az.startBarIndex > vp.end) continue;
      const x1 = Math.max(plotLeft, xLeftOf(Math.max(vp.start, az.startBarIndex)) - 2);
      const x2 = Math.min(footprintRight, xLeftOf(Math.min(vp.end, az.endBarIndex)) + barW + 2);
      const y1 = Math.max(innerTop - 2, priceToY(az.highPrice + priceStep * 0.45));
      const y2 = Math.min(innerBottom + 2, priceToY(az.lowPrice - priceStep * 0.45));
      if (x2 > x1 + 2 && y2 > y1 + 2) {
        const azKind = az.kind || az.type || az.regime || '';
        const isBottomAcc = azKind === 'bottom_accumulation' || az.direction === 'bull';
        const isTopDist = azKind === 'top_distribution' || az.direction === 'bear';
        const boxFill = isBottomAcc
          ? (c.absorptionBottomFill || c.absorptionFill)
          : isTopDist
            ? (c.absorptionTopFill || c.absorptionFill)
            : c.absorptionFill;
        const boxBorder = isBottomAcc
          ? (c.absorptionBottomBorder || c.bubbleAbsorbHalo || c.absorptionBorder)
          : isTopDist
            ? (c.absorptionTopBorder || c.bubbleTrapHalo || c.absorptionBorder)
            : c.absorptionBorder;
        const boxText = isBottomAcc
          ? (c.absorptionBottomText || c.absorptionText)
          : isTopDist
            ? (c.absorptionTopText || c.bubbleTrapHalo || c.absorptionText)
            : c.absorptionText;
        ctx.setFillStyle(boxFill);
        ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
        ctx.setStrokeStyle(boxBorder);
        ctx.setLineWidth(1.1);
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        ctx.setLineDash([]);
        if (isBottomAcc) {
          ctx.setStrokeStyle(boxBorder);
          ctx.setLineWidth(2.0);
          drawLine(ctx, x1, y2, x2, y2);
        } else if (isTopDist) {
          ctx.setStrokeStyle(boxBorder);
          ctx.setLineWidth(2.0);
          drawLine(ctx, x1, y1, x2, y1);
        }
        const azLabel = isBottomAcc
          ? '承接吸筹'
          : isTopDist
            ? '高位派发'
            : `吸收区·${az.barCount}柱`;
        absorptionPillQueue.push({ x1, x2, y1, label: azLabel, borderColor: boxBorder, textColor: boxText });
        hitZones.push({ zone: az, kind: 'absorption', x: x1, y: y1, width: x2 - x1, height: y2 - y1 });
      }
    }
  }

  // 4. 克制版失衡堆积带（含跨日延续虚线区分）
  const stackedTagQueue = [];
  if (layers.stackedZones && Array.isArray(result.stackedZones)) {
    const zonesToDraw = layers.allStackedZones
      ? result.stackedZones
      : result.stackedZones.filter(z => z.active && (z.isPrimary !== false));
    for (const z of zonesToDraw) {
      if (z.endBarIndex < vp.start || z.startBarIndex > vp.end) continue;
      const isSup = z.type === 'support';
      const isCarry = Boolean(z.isCarryOver);
      const x1 = Math.max(plotLeft, xLeftOf(Math.max(vp.start, z.startBarIndex)));
      const x2 = z.active
        ? footprintRight
        : Math.min(footprintRight, xCenterOf(Math.min(vp.end, z.endBarIndex)));
      const yTop = priceToY(z.highPrice + priceStep * 0.5);
      const yBot = priceToY(z.lowPrice - priceStep * 0.5);
      const rectTop = Math.max(plotTop, yTop);
      const rectH = Math.max(4, Math.min(plotBottom, yBot) - rectTop);
      if (x2 > x1 + 2 && rectH > 1) {
        const fillCol = isSup
          ? (isCarry ? (c.supportCarryFill || c.supportBandFill) : c.supportBandFill)
          : (isCarry ? (c.resistanceCarryFill || c.resistanceBandFill) : c.resistanceBandFill);
        ctx.setFillStyle(fillCol);
        ctx.fillRect(x1, rectTop, x2 - x1, rectH);
        if (z.startBarIndex >= vp.start && z.startBarIndex <= vp.end) {
          ctx.setFillStyle(isSup ? c.supportBandBorder : c.resistanceBandBorder);
          ctx.fillRect(x1, rectTop, isCarry ? 2 : 3, rectH);
        }
        ctx.setStrokeStyle(isSup ? c.supportBandBorder : c.resistanceBandBorder);
        ctx.setLineWidth(z.active ? 0.8 : 0.6);
        ctx.setLineDash(!z.active ? [3, 3] : isCarry ? [4, 2] : []);
        ctx.beginPath();
        ctx.moveTo(x1, rectTop);
        ctx.lineTo(x2, rectTop);
        ctx.moveTo(x1, rectTop + rectH);
        ctx.lineTo(x2, rectTop + rectH);
        ctx.stroke();
        ctx.setLineDash([]);
        if (z.active && x2 - x1 >= 52) {
          const pLo = formatOrderFlowPrice(z.lowPrice, tickSize);
          const pHi = formatOrderFlowPrice(z.highPrice, tickSize);
          let fullTag;
          if (isCarry) {
            const dp = z.originShortDate || '前日';
            fullTag = isDesktop
              ? (isSup ? `${dp}买堆 ${pLo}–${pHi}` : `${dp}卖堆 ${pLo}–${pHi}`)
              : (isSup ? `${dp}买 ${pLo}` : `${dp}卖 ${pHi}`);
          } else {
            fullTag = isDesktop
              ? (isSup ? `买堆积 ${pLo}–${pHi}` : `卖堆积 ${pLo}–${pHi}`)
              : (isSup ? `买堆 ${pLo}` : `卖堆 ${pHi}`);
          }
          stackedTagQueue.push({ isSup, x1, x2, rectTop, rectH, tag: fullTag });
        }
        hitZones.push({ zone: z, kind: 'stacked', x: x1, y: rectTop, width: x2 - x1, height: rectH });
      }
    }
  }

  // 5. 关键参考价位细虚线（VPOC/VAH/VAL 全宽线与宽体 SVP 统一在步骤 7 绘制）
  if (visibleKeyRefs.length) {
    ctx.setLineDash([4, 4]);
    for (const item of visibleKeyRefs) {
      ctx.setStrokeStyle(item.lineColor);
      ctx.setLineWidth(item.ref.key === 'limitUp' || item.ref.key === 'limitDown' ? 1.0 : 0.7);
      drawLine(ctx, plotLeft, item.y, footprintRight, item.y);
    }
    ctx.setLineDash([]);
  }

  // 6. VWAP 与 ±1σ / ±2σ 曲线（跨日边界自动断线）+ 宏观模式可选 MA5/MA10 均价线
  const paintBarSeriesCurve = (getter, color, lw, dash = [], breakOnDay = true) => {
    ctx.setStrokeStyle(color);
    ctx.setLineWidth(lw);
    ctx.setLineDash(dash);
    ctx.beginPath();
    let started = false;
    let anyDrawn = false;
    for (let i = 0; i < visibleBars.length; i += 1) {
      const b = visibleBars[i];
      if (breakOnDay && i > 0 && b.isSessionFirstBar) started = false;
      const val = getter(b);
      if (!Number.isFinite(val)) {
        started = false;
        continue;
      }
      const x = xCenterOf(vp.start + i);
      const y = priceToY(val);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
        anyDrawn = true;
      }
    }
    if (anyDrawn) ctx.stroke();
    if (dash.length) ctx.setLineDash([]);
  };

  const deferTier1Vwap = Boolean(layers.vwap && lod === 'macro_candle' && useTrendColoring);
  if (layers.vwap && visibleBars.length >= 2 && !deferTier1Vwap) {
    if (layers.vwapBands && lod !== 'macro_candle') {
      paintBarSeriesCurve(b => b.vwapUpper2, c.vwapBand2, 0.7, [2, 3], true);
      paintBarSeriesCurve(b => b.vwapLower2, c.vwapBand2, 0.7, [2, 3], true);
      paintBarSeriesCurve(b => b.vwapUpper1, c.vwapBand1, 0.85, [4, 3], true);
      paintBarSeriesCurve(b => b.vwapLower1, c.vwapBand1, 0.85, [4, 3], true);
    }
    paintBarSeriesCurve(b => b.vwap, c.vwapLine, 1.3, [], true);
  }
  const showMa = layers.maLines === true || (layers.maLines === undefined && lod === 'macro_candle' && !useTrendColoring);
  if (showMa && visibleBars.length >= 3) {
    paintBarSeriesCurve(b => b.priceMa5, c.ma5Line || c.vwapLine, 1.0, [], false);
    paintBarSeriesCurve(b => b.priceMa10, c.ma10Line || c.diagLine, 1.0, [], false);
  }

  // 7. Web Base P0-2 宽体买卖拆分成交量分布（SVP）+ 全宽 VAH/POC/VAL 线与内联数字标签 + 70% 价值区支架
  if (activeProfile && (svpW > 0 || layers.valueArea || layers.sessionProfile)) {
    paintSplitVolumeProfileAndVaLines(ctx, {
      c,
      activeProfile,
      layers,
      svpW,
      plotLeft,
      plotRight,
      footprintRight,
      plotTop,
      plotBottom,
      priceToY,
      minPrice,
      maxPrice,
      priceStep,
      rowH,
      tickSize,
      isMultiDay,
      sessionCount,
      svpScope,
      isTimelineBalls: false,
      isDesktop,
    });
  }

  // 8. 三档语义 LOD 渲染主柱体（V4 全 3 档订单流趋势段变色）
  if (lod === 'macro_candle' && useTrendColoring && barW < 6) {
    // Tier 1A（barW < 6）：3-batch 因果趋势段连续变色折线 + 跨日断线 + 金色日内 VWAP 置顶
    const bullSegs = [];
    const bearSegs = [];
    const neutralSegs = [];
    const isolatedDots = [];

    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const cxSlot = xCenterOf(gIdx);
      const slotLeft = plotLeft + i * barSlotW;
      const slotRight = slotLeft + barSlotW;
      const yHighExact = priceToY(bar.high);
      const yLowExact = priceToY(bar.low);
      const yClose = priceToY(bar.close);

      if (state.selectedBarIndex === gIdx) {
        ctx.setFillStyle(c.selectedHalo);
        ctx.fillRect(slotLeft, plotTop, barSlotW, plotH);
      }

      if (i > 0 && !bar.isSessionFirstBar) {
        const prev = visibleBars[i - 1];
        const seg = [xCenterOf(gIdx - 1), priceToY(prev.close), cxSlot, yClose];
        if (bar.trendRegime === 'bull_trend') bullSegs.push(seg);
        else if (bar.trendRegime === 'bear_trend') bearSegs.push(seg);
        else neutralSegs.push(seg);
      } else if (i === visibleBars.length - 1 || visibleBars[i + 1].isSessionFirstBar) {
        isolatedDots.push([cxSlot, yClose, bar.trendRegime]);
      }

      hitBars.push({
        barIndex: gIdx,
        x: cxSlot - Math.max(1.5, barW / 2),
        y: yHighExact,
        width: Math.max(3, barW),
        height: Math.max(4, yLowExact - yHighExact),
        slotLeft,
        slotRight,
        centerX: cxSlot,
        gridLeft: cxSlot - Math.max(1.5, barW / 2),
        gridRight: cxSlot + Math.max(1.5, barW / 2),
        gridMid: cxSlot,
        bar,
      });
    }

    const paintSegBatch = (segs, color) => {
      if (!segs.length) return;
      ctx.setStrokeStyle(color);
      ctx.setLineWidth(1.6);
      ctx.setLineCap('round');
      ctx.setLineJoin('round');
      ctx.beginPath();
      for (let k = 0; k < segs.length; k += 1) {
        const s = segs[k];
        ctx.moveTo(s[0], s[1]);
        ctx.lineTo(s[2], s[3]);
      }
      ctx.stroke();
    };
    paintSegBatch(neutralSegs, c.trendNeutralLine || c.neutral);
    paintSegBatch(bearSegs, c.trendBearLine || c.spineBear);
    paintSegBatch(bullSegs, c.trendBullLine || c.spineBull);
    for (const d of isolatedDots) {
      ctx.setFillStyle(d[2] === 'bull_trend' ? (c.trendBullLine || c.spineBull) : d[2] === 'bear_trend' ? (c.trendBearLine || c.spineBear) : (c.trendNeutralLine || c.neutral));
      ctx.fillRect(d[0] - 1, d[1] - 1, 2, 2);
    }
    if (deferTier1Vwap && visibleBars.length >= 2) {
      paintBarSeriesCurve(b => b.vwap, c.vwapLine, 1.15, [], true);
    }
  } else if (lod === 'macro_candle') {
    // Tier 1B（6 <= barW < 18，或 trendColoring 关闭时的宏观 K 线）
    const bodyW = Math.max(2, barW - 1.2);
    const pocTicks = [];

    if (useTrendColoring) {
      const regGroups = {
        bull_trend: { wicks: [], solid: [], soft: [], line: c.trendBullLine || c.spineBull, fill: c.trendBullFill || c.bullBodyFill },
        bear_trend: { wicks: [], solid: [], soft: [], line: c.trendBearLine || c.spineBear, fill: c.trendBearFill || c.bearBodyFill },
        neutral: { wicks: [], solid: [], soft: [], line: c.trendNeutralLine || c.neutral, fill: null },
      };

      for (let i = 0; i < visibleBars.length; i += 1) {
        const bar = visibleBars[i];
        const gIdx = vp.start + i;
        const cxSlot = xCenterOf(gIdx);
        const bx = cxSlot - bodyW / 2;
        const slotLeft = plotLeft + i * barSlotW;
        const slotRight = slotLeft + barSlotW;
        const yHighExact = priceToY(bar.high);
        const yLowExact = priceToY(bar.low);
        const yOpen = priceToY(bar.open);
        const yClose = priceToY(bar.close);
        const bodyTop = bar.isDoji ? (yOpen - 1.1) : Math.min(yOpen, yClose);
        const bodyH = bar.isDoji ? 2.2 : Math.max(2.2, Math.abs(yClose - yOpen));

        if (state.selectedBarIndex === gIdx) {
          ctx.setFillStyle(c.selectedHalo);
          ctx.fillRect(slotLeft, plotTop, barSlotW, plotH);
        }

        const regKey = bar.trendRegime === 'bull_trend' ? 'bull_trend' : bar.trendRegime === 'bear_trend' ? 'bear_trend' : 'neutral';
        const grp = regGroups[regKey];
        grp.wicks.push([cxSlot, yHighExact, yLowExact]);
        const isCounterCandle = (regKey === 'bull_trend' && bar.isBear) || (regKey === 'bear_trend' && bar.isBull);
        if (isCounterCandle && bodyH >= 3 && bodyW >= 3.5) {
          grp.soft.push([bx, bodyTop, bodyW, bodyH]);
        } else {
          grp.solid.push([bx, bodyTop, bodyW, bodyH]);
        }
        if (layers.poc && Number.isFinite(bar.pocPrice) && barW >= 7) {
          pocTicks.push([bx, priceToY(bar.pocPrice), bx + bodyW]);
        }

        hitBars.push({
          barIndex: gIdx,
          x: bx,
          y: yHighExact,
          width: bodyW,
          height: Math.max(4, yLowExact - yHighExact),
          slotLeft,
          slotRight,
          centerX: cxSlot,
          gridLeft: bx,
          gridRight: bx + bodyW,
          gridMid: cxSlot,
          bar,
        });
      }

      for (const grp of [regGroups.neutral, regGroups.bear_trend, regGroups.bull_trend]) {
        if (!grp.wicks.length) continue;
        ctx.setStrokeStyle(grp.line);
        ctx.setLineWidth(1.0);
        ctx.beginPath();
        for (const w of grp.wicks) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[2]); }
        ctx.stroke();
        if (grp.solid.length) {
          ctx.setFillStyle(grp.line);
          for (const b of grp.solid) ctx.fillRect(b[0], b[1], b[2], b[3]);
        }
        if (grp.soft.length) {
          if (grp.fill) {
            ctx.setFillStyle(grp.fill);
            for (const b of grp.soft) ctx.fillRect(b[0], b[1], b[2], b[3]);
          }
          ctx.setStrokeStyle(grp.line);
          ctx.setLineWidth(0.9);
          for (const b of grp.soft) ctx.strokeRect(b[0] + 0.4, b[1] + 0.4, Math.max(1, b[2] - 0.8), Math.max(1, b[3] - 0.8));
        }
      }
      if (pocTicks.length) {
        ctx.setStrokeStyle(c.pocBorder);
        ctx.setLineWidth(1.2);
        ctx.beginPath();
        for (const pt of pocTicks) { ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pt[2], pt[1]); }
        ctx.stroke();
      }
      if (deferTier1Vwap && visibleBars.length >= 2) {
        paintBarSeriesCurve(b => b.vwap, c.vwapLine, 1.2, [], true);
      }
    } else {
      const bullWicks = [];
      const bearWicks = [];
      const dojiWicks = [];
      const bullBodies = [];
      const bearBodies = [];
      const dojiBodies = [];

      for (let i = 0; i < visibleBars.length; i += 1) {
        const bar = visibleBars[i];
        const gIdx = vp.start + i;
        const cxSlot = xCenterOf(gIdx);
        const bx = cxSlot - bodyW / 2;
        const slotLeft = plotLeft + i * barSlotW;
        const slotRight = slotLeft + barSlotW;
        const yHighExact = priceToY(bar.high);
        const yLowExact = priceToY(bar.low);
        const yOpen = priceToY(bar.open);
        const yClose = priceToY(bar.close);
        const bodyTop = bar.isDoji ? (yOpen - 1.1) : Math.min(yOpen, yClose);
        const bodyH = bar.isDoji ? 2.2 : Math.max(2.2, Math.abs(yClose - yOpen));

        if (state.selectedBarIndex === gIdx) {
          ctx.setFillStyle(c.selectedHalo);
          ctx.fillRect(slotLeft, plotTop, barSlotW, plotH);
        }

        if (bar.isDoji) {
          dojiWicks.push([cxSlot, yHighExact, yLowExact]);
          dojiBodies.push([bx, bodyTop, bodyW, bodyH]);
        } else if (bar.isBull) {
          bullWicks.push([cxSlot, yHighExact, yLowExact]);
          bullBodies.push([bx, bodyTop, bodyW, bodyH]);
        } else {
          bearWicks.push([cxSlot, yHighExact, yLowExact]);
          bearBodies.push([bx, bodyTop, bodyW, bodyH]);
        }
        if (layers.poc && Number.isFinite(bar.pocPrice) && barW >= 7) {
          pocTicks.push([bx, priceToY(bar.pocPrice), bx + bodyW]);
        }

        hitBars.push({
          barIndex: gIdx,
          x: bx,
          y: yHighExact,
          width: bodyW,
          height: Math.max(4, yLowExact - yHighExact),
          slotLeft,
          slotRight,
          centerX: cxSlot,
          gridLeft: bx,
          gridRight: bx + bodyW,
          gridMid: cxSlot,
          bar,
        });
      }

      const paintCandleGroup = (wicks, bodies, color) => {
        if (!wicks.length) return;
        ctx.setStrokeStyle(color);
        ctx.setLineWidth(1.0);
        ctx.beginPath();
        for (const w of wicks) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[2]); }
        ctx.stroke();
        ctx.setFillStyle(color);
        for (const b of bodies) ctx.fillRect(b[0], b[1], b[2], b[3]);
      };
      paintCandleGroup(bullWicks, bullBodies, c.spineBull);
      paintCandleGroup(bearWicks, bearBodies, c.spineBear);
      paintCandleGroup(dojiWicks, dojiBodies, c.spineDoji);
      if (pocTicks.length) {
        ctx.setStrokeStyle(c.pocBorder);
        ctx.setLineWidth(1.2);
        ctx.beginPath();
        for (const pt of pocTicks) { ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pt[2], pt[1]); }
        ctx.stroke();
      }
    }
  } else if (lod === 'profile') {
    // Tier 2 剖面过渡模式（跨全视窗按颜色批量合并脊骨/中缝/买卖剖面条/POC线，Canvas 体积骤降 ~55%！）
    const spineW = barW >= 64 ? 4 : 3;
    const spineGutter = 2;
    const bullWicks = [];
    const bearWicks = [];
    const dojiWicks = [];
    const bullSpines = [];
    const bearSpines = [];
    const dojiSpines = [];
    const dividers = [];
    const bidNormRects = [];
    const bidImbRects = [];
    const askNormRects = [];
    const askImbRects = [];
    const pocLines = [];
    const stride = rowH < 2.2 ? 3 : (rowH < 4.2 || visibleBars.length >= 20) ? 2 : 1;
    const hBar = Math.max(1.5, rowH * stride * 0.78);

    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const cxSlot = xCenterOf(gIdx);
      const bx = xLeftOf(gIdx);
      const slotLeft = plotLeft + i * barSlotW;
      const slotRight = slotLeft + barSlotW;
      const spineX = bx;
      const wickX = spineX + spineW / 2;
      const gridLeft = bx + spineW + spineGutter;
      const gridRight = bx + barW;
      const gridMid = gridLeft + (gridRight - gridLeft) / 2;
      const halfW = Math.max(2, (gridRight - gridLeft) / 2 - 1);

      const yHigh = priceToY(bar.high + priceStep * 0.5);
      const yLow = priceToY(bar.low - priceStep * 0.5);
      const yHighExact = priceToY(bar.high);
      const yLowExact = priceToY(bar.low);
      const yOpen = priceToY(bar.open);
      const yClose = priceToY(bar.close);
      const spineBodyTop = bar.isDoji ? (yOpen - 1.25) : Math.min(yOpen, yClose);
      const spineBodyH = bar.isDoji ? 2.5 : Math.max(2.5, Math.abs(yClose - yOpen));

      if (state.selectedBarIndex === gIdx) {
        ctx.setFillStyle(c.selectedHalo);
        ctx.fillRect(bx - 1.5, plotTop, barW + 3, plotH);
        ctx.setStrokeStyle(c.selectedBorder);
        ctx.setLineWidth(0.9);
        ctx.strokeRect(bx - 1.5, plotTop + 0.5, barW + 3, plotH - 1);
      }

      if (bar.isDoji) {
        dojiWicks.push([wickX, yHighExact, yLowExact]);
        dojiSpines.push([spineX, spineBodyTop, spineW, spineBodyH]);
      } else if (bar.isBull) {
        bullWicks.push([wickX, yHighExact, yLowExact]);
        bullSpines.push([spineX, spineBodyTop, spineW, spineBodyH]);
      } else {
        bearWicks.push([wickX, yHighExact, yLowExact]);
        bearSpines.push([spineX, spineBodyTop, spineW, spineBodyH]);
      }
      dividers.push([gridMid, yHigh, yLow]);

      for (let li = 0; li < bar.levels.length; li += 1) {
        const lv = bar.levels[li];
        if (lv.totalVol <= 0) continue;
        const yMid = priceToY(lv.price);
        if (layers.poc && lv.isPoc) pocLines.push([gridLeft, yMid, gridRight]);
        if (stride > 1 && (li % stride !== 0) && !lv.isPoc && !lv.buyImb && !lv.sellImb) continue;
        if (lv.bidVol > 0) {
          const wBid = Math.max(1.5, (lv.bidVol / maxVisibleLevelVol) * halfW);
          (lv.sellImb ? bidImbRects : bidNormRects).push([gridMid - wBid, yMid - hBar / 2, wBid, hBar]);
        }
        if (lv.askVol > 0) {
          const wAsk = Math.max(1.5, (lv.askVol / maxVisibleLevelVol) * halfW);
          (lv.buyImb ? askImbRects : askNormRects).push([gridMid, yMid - hBar / 2, wAsk, hBar]);
        }
      }

      hitBars.push({
        barIndex: gIdx,
        x: bx,
        y: yHigh,
        width: barW,
        height: Math.max(4, yLow - yHigh),
        slotLeft,
        slotRight,
        centerX: cxSlot,
        gridLeft,
        gridRight,
        gridMid,
        bar,
      });
    }

    const paintSpineGroup = (wicks, bodies, color) => {
      if (!wicks.length) return;
      ctx.setStrokeStyle(color);
      ctx.setLineWidth(1.2);
      ctx.beginPath();
      for (const w of wicks) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[2]); }
      ctx.stroke();
      ctx.setFillStyle(color);
      for (const b of bodies) ctx.fillRect(b[0], b[1], b[2], b[3]);
    };
    paintSpineGroup(bullWicks, bullSpines, c.spineBull);
    paintSpineGroup(bearWicks, bearSpines, c.spineBear);
    paintSpineGroup(dojiWicks, dojiSpines, c.spineDoji);

    if (dividers.length) {
      ctx.setStrokeStyle(c.wickDivider);
      ctx.setLineWidth(0.6);
      ctx.beginPath();
      for (const d of dividers) { ctx.moveTo(d[0], d[1]); ctx.lineTo(d[0], d[2]); }
      ctx.stroke();
    }
    if (bidNormRects.length) {
      ctx.setFillStyle(c.profileBid);
      for (const r of bidNormRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (bidImbRects.length) {
      ctx.setFillStyle(c.sellImbText);
      for (const r of bidImbRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (askNormRects.length) {
      ctx.setFillStyle(c.profileAsk);
      for (const r of askNormRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (askImbRects.length) {
      ctx.setFillStyle(c.buyImbText);
      for (const r of askImbRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (pocLines.length) {
      ctx.setStrokeStyle(c.pocBorder);
      ctx.setLineWidth(1.5);
      ctx.beginPath();
      for (const pl of pocLines) { ctx.moveTo(pl[0], pl[1]); ctx.lineTo(pl[2], pl[1]); }
      ctx.stroke();
    }
  } else {
    // Tier 3 高清足迹文字模式 (footprint)
    const spineW = barW >= 64 ? 4 : 3;
    const spineGutter = 3;
    const gridW = Math.max(4, barW - spineW - spineGutter);
    const cellFontSize = Math.max(8.5, Math.min(11, Math.floor(Math.min(rowH * 0.72, gridW * 0.145))));

    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const cxSlot = xCenterOf(gIdx);
      const bx = xLeftOf(gIdx);
      const slotLeft = plotLeft + i * barSlotW;
      const slotRight = slotLeft + barSlotW;
      const spineX = bx;
      const wickX = spineX + spineW / 2;
      const gridLeft = bx + spineW + spineGutter;
      const gridRight = bx + barW;
      const gridMid = gridLeft + (gridRight - gridLeft) / 2;

      const yHigh = priceToY(bar.high + priceStep * 0.5);
      const yLow = priceToY(bar.low - priceStep * 0.5);
      const yHighExact = priceToY(bar.high);
      const yLowExact = priceToY(bar.low);
      const yOpen = priceToY(bar.open);
      const yClose = priceToY(bar.close);

      if (state.selectedBarIndex === gIdx) {
        ctx.setFillStyle(c.selectedHalo);
        ctx.fillRect(bx - 1.5, plotTop, barW + 3, plotH);
        ctx.setStrokeStyle(c.selectedBorder);
        ctx.setLineWidth(0.9);
        ctx.strokeRect(bx - 1.5, plotTop + 0.5, barW + 3, plotH - 1);
      }

      const spineColor = bar.isDoji ? c.spineDoji : bar.isBull ? c.spineBull : c.spineBear;
      ctx.setStrokeStyle(spineColor);
      ctx.setLineWidth(1.2);
      drawLine(ctx, wickX, yHighExact, wickX, yLowExact);
      const spineBodyTop = bar.isDoji ? (yOpen - 1.25) : Math.min(yOpen, yClose);
      const spineBodyH = bar.isDoji ? 2.5 : Math.max(2.5, Math.abs(yClose - yOpen));
      ctx.setFillStyle(spineColor);
      ctx.fillRect(spineX, spineBodyTop, spineW, spineBodyH);

      ctx.setStrokeStyle(c.wickDivider);
      ctx.setLineWidth(0.6);
      drawLine(ctx, gridMid, yHigh, gridMid, yLow);

      let barMaxSide = 1;
      for (const lv of bar.levels) {
        if (lv.bidVol > barMaxSide) barMaxSide = lv.bidVol;
        if (lv.askVol > barMaxSide) barMaxSide = lv.askVol;
      }
      const normBase = Math.max(barMaxSide, visibleMedSideVol * 2.5, 1);
      const halfGridW = Math.max(2, (gridRight - gridLeft) / 2);
      const fullGridW = gridRight - gridLeft;
      const cellH = Math.max(1, rowH - 0.5);

      const limitLockYs = [];
      const heatBidByAlpha = new Map();
      const heatAskByAlpha = new Map();
      const stackBuyYs = [];
      const stackSellYs = [];
      const buyImbYs = [];
      const sellImbYs = [];
      let pocYTop = null;
      const activeTextRows = [];

      for (const lv of bar.levels) {
        const yMid = priceToY(lv.price);
        const yCellTop = yMid - rowH / 2;

        if (lv.isLimitLocked) {
          limitLockYs.push(yCellTop);
        } else if (layers.heatmap) {
          if (lv.bidVol > 0) {
            const a = quantizeHeatAlpha(Math.min(1, Math.sqrt(lv.bidVol / normBase)));
            let arr = heatBidByAlpha.get(a);
            if (!arr) { arr = []; heatBidByAlpha.set(a, arr); }
            arr.push(yCellTop);
          }
          if (lv.askVol > 0) {
            const a = quantizeHeatAlpha(Math.min(1, Math.sqrt(lv.askVol / normBase)));
            let arr = heatAskByAlpha.get(a);
            if (!arr) { arr = []; heatAskByAlpha.set(a, arr); }
            arr.push(yCellTop);
          }
        }
        if (lv.isStackedBuy) stackBuyYs.push(yCellTop);
        else if (lv.isStackedSell) stackSellYs.push(yCellTop);
        if (lv.buyImb) buyImbYs.push(yCellTop);
        if (lv.sellImb) sellImbYs.push(yCellTop);
        if (layers.poc && lv.isPoc) pocYTop = yCellTop;
        if (lv.totalVol > 0) activeTextRows.push({ lv, yMid });
      }

      if (limitLockYs.length) {
        ctx.setFillStyle(c.limitLockFill);
        for (const yt of limitLockYs) ctx.fillRect(gridLeft, yt, fullGridW, cellH);
      }
      for (const [alpha, ys] of heatBidByAlpha.entries()) {
        ctx.setFillStyle(`rgba(${c.heatBidRgb}, ${alpha})`);
        for (const yt of ys) ctx.fillRect(gridLeft, yt, halfGridW - 0.5, cellH);
      }
      for (const [alpha, ys] of heatAskByAlpha.entries()) {
        ctx.setFillStyle(`rgba(${c.heatAskRgb}, ${alpha})`);
        for (const yt of ys) ctx.fillRect(gridMid + 0.5, yt, halfGridW - 0.5, cellH);
      }
      if (stackBuyYs.length) {
        ctx.setFillStyle(c.supportCellFill);
        for (const yt of stackBuyYs) ctx.fillRect(gridMid + 0.5, yt, halfGridW - 0.5, cellH);
      }
      if (stackSellYs.length) {
        ctx.setFillStyle(c.resistanceCellFill);
        for (const yt of stackSellYs) ctx.fillRect(gridLeft, yt, halfGridW - 0.5, cellH);
      }
      if (buyImbYs.length) {
        ctx.setFillStyle(c.buyImbText);
        const stripeH = Math.max(1, rowH - 1.5);
        for (const yt of buyImbYs) ctx.fillRect(gridRight - 1.6, yt + 0.5, 1.6, stripeH);
      }
      if (sellImbYs.length) {
        ctx.setFillStyle(c.sellImbText);
        const stripeH = Math.max(1, rowH - 1.5);
        for (const yt of sellImbYs) ctx.fillRect(gridLeft, yt + 0.5, 1.6, stripeH);
      }
      if (pocYTop != null) {
        ctx.setFillStyle(c.pocFill);
        ctx.fillRect(gridLeft, pocYTop, fullGridW, cellH);
        ctx.setStrokeStyle(c.pocBorder);
        ctx.setLineWidth(1.3);
        ctx.strokeRect(gridLeft + 0.5, pocYTop + 0.5, fullGridW - 1, Math.max(1, rowH - 1.5));
      }

      if (activeTextRows.length) {
        ctx.setTextBaseline('middle');
        ctx.setTextAlign('right');
        const bidX = gridMid - 3;
        for (const row of activeTextRows) {
          const lv = row.lv;
          const isBold = lv.sellImb || (lv.isPoc && lv.bidVol > 0);
          ctx.setFontSize(cellFontSize, isBold ? 'strong' : false);
          ctx.setFillStyle(lv.bidVol === 0 ? c.textMuted : (lv.sellImb ? c.sellImbText : (lv.isPoc ? c.pocText : c.textPrimary)));
          ctx.fillText(formatCellVol(lv.bidVol), bidX, row.yMid);
        }
        ctx.setTextAlign('left');
        const askX = gridMid + 3;
        for (const row of activeTextRows) {
          const lv = row.lv;
          const isBold = lv.buyImb || (lv.isPoc && lv.askVol > 0);
          ctx.setFontSize(cellFontSize, isBold ? 'strong' : false);
          ctx.setFillStyle(lv.askVol === 0 ? c.textMuted : (lv.buyImb ? c.buyImbText : (lv.isPoc ? c.pocText : c.textPrimary)));
          ctx.fillText(formatCellVol(lv.askVol), askX, row.yMid);
        }
      }

      hitBars.push({
        barIndex: gIdx,
        x: bx,
        y: yHigh,
        width: barW,
        height: Math.max(4, yLow - yHigh),
        slotLeft,
        slotRight,
        centerX: cxSlot,
        gridLeft,
        gridRight,
        gridMid,
        bar,
      });
    }
  }

  // 8a-V4. Tier 2 & Tier 3 趋势状态轨（顶部+底部 3px 游程合并色带）与脊骨外侧 1.5px 柔光轨（零遮挡 Bid|Ask 数字）
  if (useTrendColoring && lod !== 'macro_candle' && visibleBars.length > 0) {
    const bullRails = [];
    const bearRails = [];
    const neutralRails = [];
    let runStart = 0;
    for (let i = 1; i <= visibleBars.length; i += 1) {
      const regStart = visibleBars[runStart].trendRegime || 'neutral';
      const regCur = i < visibleBars.length ? (visibleBars[i].trendRegime || 'neutral') : null;
      if (i === visibleBars.length || regCur !== regStart) {
        const x1 = plotLeft + runStart * barSlotW;
        const rw = (i - runStart) * barSlotW;
        if (regStart === 'bull_trend') bullRails.push([x1, rw]);
        else if (regStart === 'bear_trend') bearRails.push([x1, rw]);
        else neutralRails.push([x1, rw]);
        runStart = i;
      }
    }
    if (bullRails.length) {
      ctx.setFillStyle(c.trendBullRail || c.up);
      for (const [rx, rw] of bullRails) {
        ctx.fillRect(rx, plotTop + 0.5, rw, 3);
        ctx.fillRect(rx, plotBottom - 3.5, rw, 3);
      }
    }
    if (bearRails.length) {
      ctx.setFillStyle(c.trendBearRail || c.down);
      for (const [rx, rw] of bearRails) {
        ctx.fillRect(rx, plotTop + 0.5, rw, 3);
        ctx.fillRect(rx, plotBottom - 3.5, rw, 3);
      }
    }
    if (neutralRails.length) {
      ctx.setFillStyle(c.trendNeutralRail || c.border);
      for (const [rx, rw] of neutralRails) {
        ctx.fillRect(rx, plotTop + 0.5, rw, 2);
        ctx.fillRect(rx, plotBottom - 2.5, rw, 2);
      }
    }

    const bullSpineGlows = [];
    const bearSpineGlows = [];
    for (let i = 0; i < hitBars.length; i += 1) {
      const hb = hitBars[i];
      const reg = hb.bar?.trendRegime;
      if (reg !== 'bull_trend' && reg !== 'bear_trend') continue;
      const gx = Math.max(plotLeft + 0.5, hb.x - 2);
      const yHi = priceToY(hb.bar.high);
      const yLo = priceToY(hb.bar.low);
      const gh = Math.max(2.5, yLo - yHi);
      (reg === 'bull_trend' ? bullSpineGlows : bearSpineGlows).push([gx, yHi, 1.5, gh]);
    }
    if (bullSpineGlows.length) {
      ctx.setFillStyle(c.trendBullSpineGlow || c.bullBodyFill);
      for (const r of bullSpineGlows) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    if (bearSpineGlows.length) {
      ctx.setFillStyle(c.trendBearSpineGlow || c.bearBodyFill);
      for (const r of bearSpineGlows) ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
  }

  // 8b. Web Base P0-4 & P0-5 大单痕迹渲染：
  //  - Tier 1 (macro_candle): 每柱（barSlotW<8 时每2柱）最多 1 颗主导气泡 + minDist>=10px 空间去重（Web<=28 / 窄屏<=16），彻底消灭霓虹毛毛虫！
  //  - Tier 2 (profile): 柱中心空心圆环 + 共振警示外环
  //  - Tier 3 (footprint 文字足迹): 彻底告别格内压字圆环，改绘 3px 外缘格缝信标（Buy 在 gridRight+0.5，Sell 在 gridLeft-3.5，Bid|Ask 数字 0% 遮挡！）
  if (layers.bigOrderBubbles && Array.isArray(result.bigOrderBubbles) && result.bigOrderBubbles.length) {
    let visBubs = result.bigOrderBubbles
      .filter(b => b.barIndex >= vp.start && b.barIndex <= vp.end && b.price >= minPrice && b.price <= maxPrice);

    if (isFootprintTextMode) {
      // P0-5 Tier 3 高清足迹：每柱按优先级精选 Top 3、同桶同向去重，绘于外缘格缝（0% 压字）
      const bubbleCap = (isDesktop && !false) ? 36 : (width >= 600 ? 28 : 14);
      const perBarMax = width >= 600 ? 3 : 2;
      const sorted = visBubs.slice().sort((a, b) => (b.priorityScore || b.amountCny) - (a.priorityScore || a.amountCny));
      const barCountMap = new Map();
      const seenCellSide = new Set();
      const picked = [];
      for (const b of sorted) {
        const cnt = barCountMap.get(b.barIndex) || 0;
        if (cnt >= perBarMax) continue;
        const csKey = `${b.barIndex}:${b.bucketIdx ?? b.price}:${b.side}`;
        if (seenCellSide.has(csKey)) continue;
        seenCellSide.add(csKey);
        barCountMap.set(b.barIndex, cnt + 1);
        picked.push(b);
        if (picked.length >= bubbleCap) break;
      }

      const hitBarByIdx = new Map(hitBars.map(hb => [hb.barIndex, hb]));
      const buyBeacons = [];
      const sellBeacons = [];
      const trapDiamonds = [];
      const absorbDiamonds = [];
      const beaconW = 3;

      for (const b of picked) {
        const hb = hitBarByIdx.get(b.barIndex);
        const cy = priceToY(b.price);
        const bh = Math.max(4, Math.min(rowH - 1.5, 4 + 4 * (b.sizeWeight || 0)));
        const yTop = cy - bh / 2;
        // Ask(主买) 贴 gridRight 外缘 (+0.5..+3.5)，Bid(主卖) 贴 gridLeft 外缘 (-3.5..-0.5)，完全处于数字区之外！
        const bx = hb
          ? (b.side === 1 ? (hb.gridRight + 0.5) : (hb.gridLeft - beaconW - 0.5))
          : (xCenterOf(b.barIndex) + (b.side === 1 ? 8 : -11));
        const cx = bx + beaconW / 2;
        if (b.side === 1) buyBeacons.push([bx, yTop, beaconW, bh]);
        else sellBeacons.push([bx, yTop, beaconW, bh]);

        if (b.resonanceType === 'trapped_wall') trapDiamonds.push([cx, cy]);
        else if (b.resonanceType === 'absorb_support') absorbDiamonds.push([cx, cy]);

        hitBubbles.push({
          bubble: b,
          cx,
          cy,
          r: Math.max(4.5, bh * 0.5),
          isBeacon: true,
          rect: { x: bx, y: yTop, w: beaconW, h: bh },
        });
      }

      if (buyBeacons.length) {
        ctx.setFillStyle(c.bubbleBuyStroke || c.up);
        for (const r of buyBeacons) ctx.fillRect(r[0], r[1], r[2], r[3]);
      }
      if (sellBeacons.length) {
        ctx.setFillStyle(c.bubbleSellStroke || c.down);
        for (const r of sellBeacons) ctx.fillRect(r[0], r[1], r[2], r[3]);
      }
      const drawBeacDiamonds = (pts, color) => {
        if (!pts.length) return;
        const d = 2.6;
        ctx.setFillStyle(color);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 1) {
          const [px, py] = pts[i];
          ctx.moveTo(px, py - d);
          ctx.lineTo(px + d, py);
          ctx.lineTo(px, py + d);
          ctx.lineTo(px - d, py);
          ctx.closePath();
        }
        ctx.fill();
      };
      drawBeacDiamonds(trapDiamonds, c.bubbleTrapHalo || c.warn);
      drawBeacDiamonds(absorbDiamonds, c.bubbleAbsorbHalo || c.diagLine);
    } else {
      // P0-4 Tier 1 (macro_candle) 空间去重 + 每柱(或每2柱)1颗主导泡；Tier 2 (profile) 常规上限
      const isMacro = lod === 'macro_candle';
      const bubbleCap = isMacro
        ? ((isDesktop && !false) ? 28 : 16)
        : ((isDesktop && !false) ? 60 : (width >= 600 ? 40 : 24));
      const sorted = visBubs.slice().sort((a, b) => (b.priorityScore || b.amountCny) - (a.priorityScore || a.amountCny));

      const selected = [];
      const usedBarBuckets = new Set();
      const placedCenters = [];
      const barGroupStep = isMacro && barSlotW < 8 ? 2 : 1;
      const minSpatialDist = isMacro ? 10 : 6;

      for (const b of sorted) {
        if (selected.length >= bubbleCap) break;
        if (isMacro) {
          const bKey = Math.floor(b.barIndex / barGroupStep);
          if (usedBarBuckets.has(bKey)) continue;
          const cx = xCenterOf(b.barIndex);
          const cy = priceToY(b.price);
          if (placedCenters.some(p => Math.hypot(p[0] - cx, p[1] - cy) < minSpatialDist)) continue;
          usedBarBuckets.add(bKey);
          placedCenters.push([cx, cy]);
        }
        selected.push(b);
      }

      const buyCircles = [];
      const sellCircles = [];
      const breakoutOuter = [];
      const breakdownOuter = [];
      const trapHalos = [];
      const absorbHalos = [];

      for (const b of selected) {
        const cy = priceToY(b.price);
        const cx = xCenterOf(b.barIndex);
        const r = isMacro ? (3.2 + 5.2 * (b.sizeWeight || 0)) : (3.5 + 7.0 * (b.sizeWeight || 0));
        const node = { cx, cy, r };
        if (b.side === 1) buyCircles.push(node);
        else sellCircles.push(node);
        const outerPad = 1.8;
        const haloPad = 2.2;
        if (b.resonanceType === 'breakout_sweep') breakoutOuter.push({ cx, cy, r: r + outerPad });
        else if (b.resonanceType === 'sell_breakdown') breakdownOuter.push({ cx, cy, r: r + outerPad });
        else if (b.resonanceType === 'trapped_wall') trapHalos.push({ cx, cy, r: r + haloPad });
        else if (b.resonanceType === 'absorb_support') absorbHalos.push({ cx, cy, r: r + haloPad });
        hitBubbles.push({ bubble: b, cx, cy, r });
      }

      drawBatchedCircles(ctx, buyCircles, {
        fillStyle: c.bubbleBuyFill || 'rgba(217, 45, 66, 0.11)',
        strokeStyle: c.bubbleBuyStroke || c.up,
        lineWidth: 1.4,
      });
      drawBatchedCircles(ctx, sellCircles, {
        fillStyle: c.bubbleSellFill || 'rgba(14, 138, 99, 0.11)',
        strokeStyle: c.bubbleSellStroke || c.down,
        lineWidth: 1.4,
      });
      drawBatchedCircles(ctx, breakoutOuter, { strokeStyle: c.bubbleBuyStroke || c.up, lineWidth: 1.0 });
      drawBatchedCircles(ctx, breakdownOuter, { strokeStyle: c.bubbleSellStroke || c.down, lineWidth: 1.0 });
      // 跨视图大单气泡色温绘制（主买/主卖/承接/遇阻）
      drawBatchedCircles(ctx, absorbHalos, { strokeStyle: c.bubbleAbsorbHalo || c.warn, lineWidth: 1.35 });
      if (absorbHalos.length) {
        ctx.setStrokeStyle(c.bubbleAbsorbHalo || c.warn);
        ctx.setLineWidth(1.5);
        ctx.beginPath();
        for (let i = 0; i < absorbHalos.length; i += 1) {
          const h = absorbHalos[i];
          const yFlr = Math.min(plotBottom - 2, h.cy + h.r + 1.8);
          ctx.moveTo(h.cx - 4.5, yFlr);
          ctx.lineTo(h.cx + 4.5, yFlr);
          ctx.moveTo(h.cx, yFlr);
          ctx.lineTo(h.cx, Math.max(plotTop + 2, yFlr - 2.0));
        }
        ctx.stroke();
      }
      drawBatchedCircles(ctx, trapHalos, { strokeStyle: c.bubbleTrapHalo || c.diagLine, lineWidth: 1.25, dash: [3, 2] });
      if (trapHalos.length) {
        ctx.setStrokeStyle(c.bubbleTrapHalo || c.diagLine);
        ctx.setLineWidth(1.5);
        ctx.beginPath();
        for (let i = 0; i < trapHalos.length; i += 1) {
          const h = trapHalos[i];
          const yCeil = Math.max(plotTop + 2, h.cy - h.r - 1.8);
          ctx.moveTo(h.cx - 4.5, yCeil);
          ctx.lineTo(h.cx + 4.5, yCeil);
          ctx.moveTo(h.cx, yCeil);
          ctx.lineTo(h.cx, Math.min(plotBottom - 2, yCeil + 2.0));
        }
        ctx.stroke();
      }
    }
  }

  // 8c. V4 连续扫单箭头（▲ 买扫 / ▼ 卖扫，2–3 路径合批零体积膨胀，高位衰竭扫单附琥珀预警环）
  if (layers.sweepMarkers !== false && Array.isArray(result.sweeps) && result.sweeps.length) {
    const sweepCap = (isDesktop && !false) ? 40 : 20;
    const bestByBarSide = new Map();
    for (let i = 0; i < result.sweeps.length; i += 1) {
      const sw = result.sweeps[i];
      if (sw.barIndex < vp.start || sw.barIndex > vp.end) continue;
      const key = `${sw.barIndex}:${sw.side}`;
      const prev = bestByBarSide.get(key);
      if (!prev || sw.amountCny > prev.amountCny) bestByBarSide.set(key, sw);
    }
    let visSweeps = Array.from(bestByBarSide.values());
    if (visSweeps.length > sweepCap) {
      visSweeps.sort((a, b) => b.amountCny - a.amountCny);
      visSweeps.length = sweepCap;
    }

    const buyTris = [];
    const exhBuyTris = [];
    const sellTris = [];
    const exhWarnRings = [];
    const halfTriW = 3.5;
    const triH = 5.2;

    for (let i = 0; i < visSweeps.length; i += 1) {
      const sw = visSweeps[i];
      const bar = allBars[sw.barIndex];
      if (!bar) continue;
      const cx = xCenterOf(sw.barIndex);
      const isExh = sw.sweepTag === 'exhaustion_sweep';
      const botPrice = bar.levels && bar.levels.length ? Math.min(bar.low, bar.levels[0].price) : bar.low;
      const topPrice = bar.levels && bar.levels.length ? Math.max(bar.high, bar.levels[bar.levels.length - 1].price) : bar.high;
      const yCellBot = lod === 'macro_candle' ? priceToY(bar.low) : priceToY(botPrice - priceStep * 0.5);
      const yCellTop = lod === 'macro_candle' ? priceToY(bar.high) : priceToY(topPrice + priceStep * 0.5);
      if (sw.side === 1) {
        const yTip = Math.min(plotBottom - triH - 3.5, yCellBot + (isExh ? 4.5 : 2.5));
        const yBase = yTip + triH;
        const tri = [cx, yTip, cx - halfTriW, yBase, cx + halfTriW, yBase];
        if (isExh) {
          exhBuyTris.push(tri);
          exhWarnRings.push({ cx, cy: yTip + triH * 0.52, r: 5.5 });
        } else {
          buyTris.push(tri);
        }
        const cy = yTip + triH * 0.5;
        hitSweeps.push({ sweep: sw, barIndex: sw.barIndex, cx, cy, r: 9 });
        placedPills.push({ x: cx - 5, y: cy - 4, w: 10, h: 8 });
      } else {
        const yTip = Math.max(plotTop + triH + 3.5, yCellTop - (isExh ? 4.5 : 2.5));
        const yBase = yTip - triH;
        const tri = [cx, yTip, cx - halfTriW, yBase, cx + halfTriW, yBase];
        sellTris.push(tri);
        if (isExh) {
          exhWarnRings.push({ cx, cy: yTip - triH * 0.52, r: 5.5 });
        }
        const cy = yTip - triH * 0.5;
        hitSweeps.push({ sweep: sw, barIndex: sw.barIndex, cx, cy, r: 9 });
        placedPills.push({ x: cx - 5, y: cy - 4, w: 10, h: 8 });
      }
    }

    const fillTriangles = (tris, color) => {
      if (!tris.length) return;
      ctx.setFillStyle(color);
      ctx.beginPath();
      for (let i = 0; i < tris.length; i += 1) {
        const t = tris[i];
        ctx.moveTo(t[0], t[1]);
        ctx.lineTo(t[2], t[3]);
        ctx.lineTo(t[4], t[5]);
        ctx.closePath();
      }
      ctx.fill();
    };
    fillTriangles(buyTris, c.sweepBuyArrow || c.up);
    fillTriangles(exhBuyTris, c.sweepExhaustionWarn || c.warn);
    fillTriangles(sellTris, c.sweepSellArrow || c.down);
    drawBatchedCircles(ctx, exhWarnRings, { strokeStyle: c.sweepExhaustionWarn || c.warn, lineWidth: 1.1, dash: [2, 2] });
  }

  // 9. 悬停/选中单元格斜对角配对高亮
  const hitTestCell = buildCellHitTester({ hitBars, rowH, priceToY, imbalanceMode, plotRect });
  const hitTestBubble = buildBubbleHitTester(hitBubbles);
  const hitTestSweep = buildSweepHitTester(hitSweeps);
  const hoveredSpec = state.skipOverlay ? null : (state.hoveredCell || state.selectedCell || null);
  if (hoveredSpec && isFootprintTextMode) {
    paintDiagonalHoverHighlight(ctx, { hitBars, hoveredSpec, rowH, priceToY, imbalanceMode, c });
  }

  // 9b. 多日顶部日期微签（Web Base P0-3：多日宏观模式已由顶部专享 MM/DD ±X.XX% 条呈现，此处自动隐去释放图表顶部呼吸空间）
  if (dayBadgeQueue.length && !isMacroMultiDayHeader) {
    ctx.setFontSize(8, true);
    ctx.setTextAlign('left');
    ctx.setTextBaseline('middle');
    for (const db of dayBadgeQueue) {
      const tw = ctx.measureText(db.label).width + 8;
      const th = 12.5;
      const bx = Math.max(plotLeft + 2, Math.min(footprintRight - tw - 2, db.x));
      const by = plotTop + 2.5;
      if (!pillOverlaps(bx, by, tw, th)) {
        drawRoundedRect(ctx, bx, by, tw, th, 2.5, c.keyLevelBg, c.border, 0.7);
        ctx.setFillStyle(db.pctTone === 'bull' ? c.up : db.pctTone === 'bear' ? c.down : c.textSecondary);
        ctx.fillText(db.label, bx + 4, by + th / 2);
        placedPills.push({ x: bx, y: by, w: tw, h: th });
      }
    }
  }

  // 9c. V3+ 图上结构计划左缘防碰撞折线标签（桌面/横屏）或精简右缘微签（手机竖屏）
  if (planElbowQueue.length) {
    planElbowQueue.sort((a, b) => a.lineY - b.lineY);
    const isPortraitPlan = planElbowQueue[0].isPortraitPlan;
    if (isPortraitPlan) {
      ctx.setFontSize(7.5, true);
      ctx.setTextAlign('right');
      ctx.setTextBaseline('middle');
      for (const item of planElbowQueue) {
        const tag = item.ann.shortLabel || item.ann.label;
        const tw = ctx.measureText(tag).width + 6;
        const th = 12;
        const tx = Math.max(plotLeft + 2, footprintRight - tw - 3);
        const ty = Math.max(plotTop + 2, Math.min(plotBottom - th - 2, item.lineY - th / 2));
        if (!pillOverlaps(tx, ty, tw, th)) {
          drawRoundedRect(ctx, tx, ty, tw, th, 2, c.keyLevelBg, item.color, 0.75);
          ctx.setFillStyle(item.color);
          ctx.fillText(tag, tx + tw - 3, ty + th / 2);
          placedPills.push({ x: tx, y: ty, w: tw, h: th });
        }
      }
    } else {
      const minGap = 15;
      const topLimit = plotTop + 18;
      const botLimit = plotBottom - 10;
      const placed = [];
      for (let i = 0; i < planElbowQueue.length; i += 1) {
        const item = planElbowQueue[i];
        let ly = Math.max(topLimit, Math.min(botLimit, item.lineY));
        if (placed.length && ly - placed[placed.length - 1].labelY < minGap) {
          ly = placed[placed.length - 1].labelY + minGap;
        }
        placed.push({ ...item, labelY: ly });
      }
      for (let i = placed.length - 1; i >= 0; i -= 1) {
        if (placed[i].labelY > botLimit) {
          placed[i].labelY = botLimit - (placed.length - 1 - i) * minGap;
        }
      }
      ctx.setFontSize(8, true);
      ctx.setTextAlign('left');
      ctx.setTextBaseline('middle');
      for (const item of placed) {
        if (item.labelY < topLimit - 2 || item.labelY > botLimit + 2) continue;
        const labelTxt = isDesktop ? item.ann.label : `${item.ann.shortLabel || item.ann.label} ${formatOrderFlowPrice(item.ann.price, tickSize)}`;
        const tw = ctx.measureText(labelTxt).width + 8;
        const th = 13;
        const px = plotLeft + 3;
        const py = item.labelY - th / 2;
        if (pillOverlaps(px, py, tw, th)) continue;
        // 3 段折线引出臂（偏差 > 2px 时优雅连回真实价位线）
        if (Math.abs(item.labelY - item.lineY) > 2) {
          ctx.setStrokeStyle(item.color);
          ctx.setLineWidth(0.75);
          ctx.beginPath();
          ctx.moveTo(px + tw, item.labelY);
          ctx.lineTo(px + tw + 6, item.labelY);
          ctx.lineTo(px + tw + 12, item.lineY);
          ctx.stroke();
        }
        drawRoundedRect(ctx, px, py, tw, th, 2.5, c.keyLevelBg, item.color, 0.8);
        ctx.setFillStyle(item.color);
        ctx.fillText(labelTxt, px + 4, item.labelY);
        placedPills.push({ x: px, y: py, w: tw, h: th });
      }
    }
  }

  // 10. 堆积带右侧停靠标签
  const hasVisibleTextInRect = (rx, ry, rw, rh) => {
    if (!isFootprintTextMode) return false;
    for (let bi = 0; bi < hitBars.length; bi += 1) {
      const hb = hitBars[bi];
      if (hb.gridRight < rx || hb.gridLeft > rx + rw) continue;
      for (const lv of hb.bar.levels) {
        if (lv.totalVol <= 0) continue;
        const ym = priceToY(lv.price);
        if (ym + rowH * 0.42 >= ry && ym - rowH * 0.42 <= ry + rh) return true;
      }
    }
    return false;
  };
  for (const st of stackedTagQueue) {
    ctx.setFontSize(8.5, true);
    const tw = ctx.measureText(st.tag).width + 8;
    const th = 13;
    const ty = Math.max(plotTop + 2, Math.min(plotBottom - th - 2, st.rectTop + (st.rectH - th) / 2));
    const tx = Math.max(st.x1 + 4, st.x2 - tw - 4);
    if (!hasVisibleTextInRect(tx, ty, tw, th) && !pillOverlaps(tx, ty, tw, th)) {
      drawRoundedRect(ctx, tx, ty, tw, th, 3, c.keyLevelBg, st.isSup ? c.supportBandBorder : c.resistanceBandBorder, 0.75);
      ctx.setFillStyle(st.isSup ? c.supportTagText : c.resistanceTagText);
      ctx.setTextAlign('left');
      ctx.setTextBaseline('middle');
      ctx.fillText(st.tag, tx + 4, ty + th / 2);
      placedPills.push({ x: tx, y: ty, w: tw, h: th });
    }
  }

  // 11. 吸收区间页签 + 精选机会信号徽章 + 极端末端比率徽章
  for (const ap of absorptionPillQueue) {
    ctx.setFontSize(8.5, true);
    const tw = ctx.measureText(ap.label).width + 8;
    const th = 13;
    const px = Math.max(plotLeft + 2, Math.min(footprintRight - tw - 2, ap.x1 + 1));
    const py = Math.max(plotTop + 2, ap.y1 - th - 2);
    if (!pillOverlaps(px, py, tw, th) && !hasVisibleTextInRect(px, py, tw, th)) {
      drawRoundedRect(ctx, px, py, tw, th, 3, c.keyLevelBg, ap.borderColor || c.absorptionBorder, 0.8);
      ctx.setFillStyle(ap.textColor || c.absorptionText);
      ctx.setTextAlign('left');
      ctx.setTextBaseline('middle');
      ctx.fillText(ap.label, px + 4, py + th / 2);
      placedPills.push({ x: px, y: py, w: tw, h: th });
    }
  }

  const oppByBar = new Map();
  for (const opp of result.opportunities || result.setups || []) {
    if (opp?.hidden === true) continue;
    oppByBar.set(opp.barIndex, opp);
  }
  const lockSigByBar = new Map();
  for (const sg of result.signals || []) {
    if (sg?.hidden === true) continue;
    const sgType = sg.signalType || sg.kind;
    if (sgType === 'limit_up_lock' || sgType === 'limit_down_lock' || sgType === 'limit_up_break') {
      lockSigByBar.set(sg.barIndex, sg);
    }
  }

  const hitSweepBarSide = new Set();
  for (let i = 0; i < hitSweeps.length; i += 1) {
    hitSweepBarSide.add(`${hitSweeps[i].barIndex}:${hitSweeps[i].sweep.side}`);
  }

  if (layers.signals) {
    const collidesPillOrText = (rx, ry, rw, rh) => (
      pillOverlaps(rx, ry, rw, rh) || (isFootprintTextMode && hasVisibleTextInRect(rx, ry, rw, rh))
    );
    // Web Base P1-6：同一交易日内同类封板/炸板微签去重，避免连续封板柱把第二枚「涨停封板」挤到画布底部
    const drawnLockSessionTypes = new Set();
    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const opp = oppByBar.get(gIdx) || null;
      const lockSg = lockSigByBar.get(gIdx) || null;
      if (!opp && !lockSg) continue;

      const sgType = lockSg ? (lockSg.signalType || lockSg.kind) : '';
      const isLimitUpBreak = !opp && sgType === 'limit_up_break';
      const isLimitUpLock = !opp && sgType === 'limit_up_lock';
      const isLimitDownLock = !opp && sgType === 'limit_down_lock';
      const isWarn = !opp && Boolean(lockSg) && !isLimitUpBreak;
      if (!opp && (isLimitUpLock || isLimitDownLock || isLimitUpBreak)) {
        const sessKey = `${bar.sessionIndex ?? 0}:${sgType}`;
        if (drawnLockSessionTypes.has(sessKey)) continue;
      }
      const isBull = opp ? opp.direction === 'bull' : isLimitDownLock;
      const rawTag = opp
        ? (opp.shortTag || (isBull ? ORDERFLOW_SETUP_META[opp.setupCode]?.bullTag : ORDERFLOW_SETUP_META[opp.setupCode]?.bearTag) || '共振信号')
        : (isLimitUpBreak ? '触板炸板' : (ORDERFLOW_SIGNAL_META[sgType]?.shortTag || '封板监控'));
      const tag = opp && !opp.confirmed ? `${rawTag}·待收` : rawTag;
      const cx = xCenterOf(gIdx);
      const topLvP = (bar.levels?.length) ? Math.max(bar.high, bar.levels[bar.levels.length - 1].price) : bar.high;
      const botLvP = (bar.levels?.length) ? Math.min(bar.low, bar.levels[0].price) : bar.low;
      const yBarTop = priceToY(topLvP + priceStep * 0.5);
      const yBarBot = priceToY(botLvP - priceStep * 0.5);
      const pillH = 14;
      const sweepOffset = hitSweepBarSide.has(`${gIdx}:${isBull ? 1 : -1}`) ? 12 : 3;
      const yAnchor = isBull
        ? Math.min(plotBottom - pillH - 2, yBarBot + sweepOffset)
        : Math.max(plotTop + 2, yBarTop - pillH - sweepOffset);

      ctx.setFontSize(8.5, true);
      const tw = ctx.measureText(tag).width + 8;
      let pillX = Math.max(plotLeft + 2, Math.min(footprintRight - tw - 2, cx - tw / 2));
      let pillY = yAnchor;
      if (collidesPillOrText(pillX, pillY, tw, pillH)) {
        // Web Base P1-4 & P1-6：严禁把涨停/顶部徽章跨越空白区甩到画布底部（也不把底部徽章甩到画布顶部）；Tier 3 严禁覆盖 Bid|Ask 数字
        const altTopY = Math.max(plotTop + 2, yBarTop - pillH - 3);
        const altBotY = Math.min(plotBottom - pillH - 2, yBarBot + 3);
        const shiftRightX = Math.min(footprintRight - tw - 2, pillX + 46);
        const shiftLeftX = Math.max(plotLeft + 2, pillX - 46);
        let candidates;
        if (isLimitUpLock || isLimitUpBreak) {
          candidates = [
            [pillX, altTopY],
            [pillX, Math.max(plotTop + 2, altTopY - pillH - 2)],
            [shiftRightX, altTopY],
            [shiftLeftX, altTopY],
          ];
        } else if (isLimitDownLock) {
          candidates = [
            [pillX, altBotY],
            [pillX, Math.min(plotBottom - pillH - 2, altBotY + pillH + 2)],
            [shiftRightX, altBotY],
            [shiftLeftX, altBotY],
          ];
        } else if (isBull) {
          candidates = [
            [pillX, altBotY],
            [pillX, Math.max(plotTop + 2, Math.min(altBotY, plotBottom - 28 - pillH - 4))],
            [shiftRightX, pillY],
            [shiftLeftX, pillY],
          ];
          if (isFootprintTextMode) candidates.push([pillX, altTopY]);
        } else {
          candidates = [
            [pillX, altTopY],
            [pillX, Math.max(plotTop + 2, altTopY - pillH - 2)],
            [shiftRightX, pillY],
            [shiftLeftX, pillY],
          ];
          if (isFootprintTextMode) candidates.push([pillX, altBotY]);
        }
        let placedAlt = false;
        for (const [ax, ay] of candidates) {
          if (!collidesPillOrText(ax, ay, tw, pillH)) {
            pillX = ax;
            pillY = ay;
            placedAlt = true;
            break;
          }
        }
        if (!placedAlt) continue;
      }
      if (!opp && (isLimitUpLock || isLimitDownLock || isLimitUpBreak)) {
        drawnLockSessionTypes.add(`${bar.sessionIndex ?? 0}:${sgType}`);
      }
      const bg = isLimitUpBreak ? c.badgeBearBg : isWarn ? c.badgeWarnBg : isBull ? c.badgeBullBg : c.badgeBearBg;
      const fg = isLimitUpBreak ? c.badgeBearFg : isWarn ? c.badgeWarnFg : isBull ? c.badgeBullFg : c.badgeBearFg;
      const borderCol = isLimitUpBreak ? c.warn : fg;
      drawRoundedRect(ctx, pillX, pillY, tw, pillH, 3, c.surface, null);
      drawRoundedRect(ctx, pillX, pillY, tw, pillH, 3, bg, borderCol, 0.85);
      ctx.setFillStyle(fg);
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      ctx.fillText(tag, pillX + tw / 2, pillY + pillH / 2);
      placedPills.push({ x: pillX, y: pillY, w: tw, h: pillH });
      hitSignals.push({ signal: lockSg, setup: opp, barIndex: gIdx, tag, x: pillX, y: pillY, width: tw, height: pillH });
    }
  }

  // 11b. Web Base 趋势转折微签（转强 / 转弱，接入过延抑制、防碰撞队列与 Tier 3 零压字检查）
  if (useTrendColoring && visibleBars.length >= 2) {
    let lastFlipX = -1e9;
    let flipPillCount = 0;
    const isDenseMultiDayMacro = sessionCount >= 5 && lod === 'macro_candle';
    const maxFlipPills = isDenseMultiDayMacro
      ? ((isDesktop && !false) ? 8 : 6)
      : ((isDesktop && !false) ? 14 : 8);
    for (let i = 0; i < visibleBars.length; i += 1) {
      if (flipPillCount >= maxFlipPills) break;
      const bar = visibleBars[i];
      if (bar.trendFlip !== 'to_bull' && bar.trendFlip !== 'to_bear') continue;
      if (bar.suppressFlipPill === true || bar.suppressTrendFlipPill === true || bar.hidden === true) continue;
      const isBullFlip = bar.trendFlip === 'to_bull';
      if (Number.isFinite(bar.vwapZ) && ((isBullFlip && bar.vwapZ >= 1.2) || (!isBullFlip && bar.vwapZ <= -1.2))) continue;
      // Web Base P1-E：多日宏观视图严禁在阴线/下跌柱上挂红「转强」或在阳线/上涨柱上挂绿「转弱」（严格因果，仅看当前及前一根柱）
      if (isDenseMultiDayMacro) {
        const isBearBar = bar.isBear === true || (Number.isFinite(bar.open) && Number.isFinite(bar.close) && bar.close < bar.open);
        const isBullBar = bar.isBull === true || (Number.isFinite(bar.open) && Number.isFinite(bar.close) && bar.close > bar.open);
        if (isBullFlip && isBearBar) continue;
        if (!isBullFlip && isBullBar) continue;
        const prevBar = i > 0 ? visibleBars[i - 1] : null;
        if (isBullFlip && prevBar && prevBar.sessionIndex === bar.sessionIndex && bar.close < prevBar.close) continue;
        if (!isBullFlip && prevBar && prevBar.sessionIndex === bar.sessionIndex && bar.close > prevBar.close) continue;
      }
      const gIdx = vp.start + i;
      const cx = xCenterOf(gIdx);
      if (cx - lastFlipX < (isDenseMultiDayMacro ? 44 : 36)) continue;
      if (isDenseMultiDayMacro && hitSignals.some(hs => Math.abs((hs.x + hs.width / 2) - cx) < 45)) continue;
      const label = isBullFlip ? '转强' : '转弱';
      ctx.setFontSize(8, true);
      const tw = ctx.measureText(label).width + 6;
      const th = 12.5;
      const px = Math.max(plotLeft + 2, Math.min(footprintRight - tw - 2, cx - tw / 2));
      const topLvP = (bar.levels?.length) ? Math.max(bar.high, bar.levels[bar.levels.length - 1].price) : bar.high;
      const botLvP = (bar.levels?.length) ? Math.min(bar.low, bar.levels[0].price) : bar.low;
      const yBarTop = priceToY(topLvP + priceStep * 0.5);
      const yBarBot = priceToY(botLvP - priceStep * 0.5);
      const py = isBullFlip
        ? Math.min(plotBottom - th - 5, yBarBot + 3)
        : Math.max(plotTop + 5, yBarTop - th - 3);
      if (pillOverlaps(px, py, tw, th) || (isFootprintTextMode && hasVisibleTextInRect(px, py, tw, th))) continue;
      const bg = isBullFlip ? (c.trendFlipBullBg || c.badgeBullBg) : (c.trendFlipBearBg || c.badgeBearBg);
      const fg = isBullFlip ? (c.trendFlipBullFg || c.badgeBullFg) : (c.trendFlipBearFg || c.badgeBearFg);
      drawRoundedRect(ctx, px, py, tw, th, 2.5, c.surface, null);
      drawRoundedRect(ctx, px, py, tw, th, 2.5, bg, fg, 0.75);
      ctx.setFillStyle(fg);
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      ctx.fillText(label, px + tw / 2, py + th / 2);
      placedPills.push({ x: px, y: py, w: tw, h: th });
      lastFlipX = cx;
      flipPillCount += 1;
    }
  }

  // 极端末端比率徽章（Web Base P1-4：按 bar.levels 真实极值价位锚定 + Tier 3 严格零压字检测）
  if (layers.ratios && barSlotW >= 42) {
    const ratioBlocked = (rx, ry, rw, rh) => (
      pillOverlaps(rx, ry, rw, rh) || (isFootprintTextMode && hasVisibleTextInRect(rx, ry, rw, rh))
    );
    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const cx = xCenterOf(gIdx);
      const topLvP = (bar.levels?.length) ? Math.max(bar.high, bar.levels[bar.levels.length - 1].price) : bar.high;
      const botLvP = (bar.levels?.length) ? Math.min(bar.low, bar.levels[0].price) : bar.low;
      const yBarTop = priceToY(topLvP + priceStep * 0.5);
      const yBarBot = priceToY(botLvP - priceStep * 0.5);

      if (bar.topRatioFlag && bar.topRatioFlag !== 'none') {
        const text = formatCompactRatioPill(bar.topRatioFlag, bar.topRatio, true);
        ctx.setFontSize(8, true);
        const tw = ctx.measureText(text).width + 6;
        const th = 12;
        const px = Math.max(plotLeft + 2, Math.min(footprintRight - tw - 2, cx - tw / 2));
        let py = Math.max(plotTop + 2, yBarTop - th - 3);
        if (ratioBlocked(px, py, tw, th)) {
          const altPy = Math.max(plotTop + 2, yBarTop - th - 6);
          if (!ratioBlocked(px, altPy, tw, th)) py = altPy;
          else py = null;
        }
        if (py != null) {
          const fg = bar.topRatioFlag === 'small_print' ? c.warn : c.down;
          const bg = bar.topRatioFlag === 'small_print' ? c.badgeWarnBg : c.badgeBearBg;
          drawRoundedRect(ctx, px, py, tw, th, 2.5, c.surface, null);
          drawRoundedRect(ctx, px, py, tw, th, 2.5, bg, fg, 0.7);
          ctx.setFillStyle(fg);
          ctx.setTextAlign('center');
          ctx.setTextBaseline('middle');
          ctx.fillText(text, px + tw / 2, py + th / 2);
          placedPills.push({ x: px, y: py, w: tw, h: th });
        }
      } else if (layers.allRatios && bar.topRatio != null) {
        const py = Math.max(plotTop + 7, yBarTop - 6);
        if (!ratioBlocked(cx - 14, py - 5, 28, 10)) {
          ctx.setFontSize(7.5);
          ctx.setFillStyle(c.textMuted);
          ctx.setTextAlign('center');
          ctx.setTextBaseline('middle');
          ctx.fillText(formatOrderFlowRatio(bar.topRatio), cx, py);
        }
      }

      if (bar.bottomRatioFlag && bar.bottomRatioFlag !== 'none') {
        const text = formatCompactRatioPill(bar.bottomRatioFlag, bar.bottomRatio, false);
        ctx.setFontSize(8, true);
        const tw = ctx.measureText(text).width + 6;
        const th = 12;
        const px = Math.max(plotLeft + 2, Math.min(footprintRight - tw - 2, cx - tw / 2));
        let py = Math.min(plotBottom - th - 2, yBarBot + 3);
        if (ratioBlocked(px, py, tw, th)) {
          const altPy = Math.min(plotBottom - th - 2, yBarBot + 6);
          if (!ratioBlocked(px, altPy, tw, th)) py = altPy;
          else py = null;
        }
        if (py != null) {
          const fg = bar.bottomRatioFlag === 'small_print' ? c.warn : c.up;
          const bg = bar.bottomRatioFlag === 'small_print' ? c.badgeWarnBg : c.badgeBullBg;
          drawRoundedRect(ctx, px, py, tw, th, 2.5, c.surface, null);
          drawRoundedRect(ctx, px, py, tw, th, 2.5, bg, fg, 0.7);
          ctx.setFillStyle(fg);
          ctx.setTextAlign('center');
          ctx.setTextBaseline('middle');
          ctx.fillText(text, px + tw / 2, py + th / 2);
          placedPills.push({ x: px, y: py, w: tw, h: th });
        }
      } else if (layers.allRatios && bar.bottomRatio != null) {
        const py = Math.min(plotBottom - 7, yBarBot + 6);
        if (!ratioBlocked(cx - 14, py - 5, 28, 10)) {
          ctx.setFontSize(7.5);
          ctx.setFillStyle(c.textMuted);
          ctx.setTextAlign('center');
          ctx.setTextBaseline('middle');
          ctx.fillText(formatOrderFlowRatio(bar.bottomRatio), cx, py);
        }
      }
    }
  }

  // 12. 离屏 VWAP 边缘提示胶囊
  const lastVisible = visibleBars[visibleBars.length - 1];
  if (layers.vwap && lastVisible && Number.isFinite(lastVisible.vwap)) {
    const vwapVal = lastVisible.vwap;
    if (vwapVal < minPrice || vwapVal > maxPrice) {
      const isBelow = vwapVal < minPrice;
      const vText = `${isBelow ? '↓' : '↑'} VWAP ${formatOrderFlowPrice(vwapVal, tickSize)}`;
      ctx.setFontSize(8.5, true);
      const tw = ctx.measureText(vText).width + 10;
      const th = 14;
      const vx = Math.max(plotLeft + 4, footprintRight - tw - 4);
      const vy = isBelow ? (plotBottom - th - 3) : (plotTop + 3);
      if (!pillOverlaps(vx, vy, tw, th)) {
        drawRoundedRect(ctx, vx, vy, tw, th, 3, c.keyLevelBg, c.vwapLine, 0.85);
        ctx.setFillStyle(c.vwapLine);
        ctx.setTextAlign('center');
        ctx.setTextBaseline('middle');
        ctx.fillText(vText, vx + tw / 2, vy + th / 2);
      }
    }
  }

  ctx.restore(); // 结束主绘图区裁剪

  // 13. 柱顶信息条：
  //  - Web Base P0-3 多日宏观全景 (isMultiDay && lod === 'macro_candle')：彻底隐藏嘈杂单柱 Vol/Delta，改绘按日对齐的专享 MM/DD + ±X.XX% 双行涨跌幅条（右锚防碰撞，20日齐整零叠字！）
  //  - 其余模式 (单日 / Tier 2 / Tier 3)：保留单柱 Vol + Delta 顶栏
  const labelStride = barSlotW >= 46 ? 1 : barSlotW >= 24 ? 2 : Math.max(3, Math.ceil(44 / Math.max(6, barSlotW)));
  const edgeLeftMin = Math.max(2, plotLeft);
  const edgeRightMax = Math.min(width - 2, footprintRight);
  const selLocalIdx = Number.isInteger(state.selectedBarIndex) && state.selectedBarIndex >= vp.start && state.selectedBarIndex <= vp.end
    ? (state.selectedBarIndex - vp.start)
    : -1;
  ctx.setTextAlign('center');
  ctx.setTextBaseline('middle');
  if (isMacroMultiDayHeader) {
    // 汇总当前可见视窗内每个交易日的像素跨度 [dayStartX, dayEndX]
    const daySpans = [];
    for (let i = 0; i < visibleBars.length; i += 1) {
      const b = visibleBars[i];
      const sIdx = b.sessionIndex ?? 0;
      const lastSpan = daySpans.length ? daySpans[daySpans.length - 1] : null;
      if (!lastSpan || lastSpan.sIdx !== sIdx) {
        daySpans.push({ sIdx, startLocal: i, endLocal: i, sb: sessionBreaks[sIdx] || null, shortDate: b.shortDate || '' });
      } else {
        lastSpan.endLocal = i;
      }
    }
    const avgDayW = daySpans.length ? (footprintW / daySpans.length) : footprintW;
    const hdrFont = avgDayW >= 40 ? 8.5 : avgDayW >= 32 ? 8 : 7.5;
    // 右锚定自右向左布局：宽屏/横屏 (>=34px/日) 保全 20 日；窄竖屏 (<34px/日) 强制 >=42px 列距防加粗 ±X.XX% 粘连！
    const needsStriding = avgDayW < 34;
    const minDayPitch = needsStriding ? 42 : 0;
    const minHdrGap = needsStriding ? 10 : 3;
    const boldCharFactor = needsStriding ? 0.72 : 0.64;
    const drawnDays = [];
    let lastLeftEdge = 1e9;
    let lastCenterX = 1e9;
    ctx.setFontSize(hdrFont, true);
    for (let d = daySpans.length - 1; d >= 0; d -= 1) {
      const ds = daySpans[d];
      const x1 = plotLeft + ds.startLocal * barSlotW;
      const x2 = plotLeft + (ds.endLocal + 1) * barSlotW;
      const cx = (x1 + x2) / 2;
      const rawDate = ds.shortDate || ds.sb?.shortDate || '';
      const dateStr = rawDate.replace('-', '/');
      const chg = ds.sb && Number.isFinite(Number(ds.sb.changePct)) ? Number(ds.sb.changePct) : null;
      const pctStr = chg == null ? '--' : `${chg > 0 ? '+' : ''}${chg.toFixed(2)}%`;
      const dw = Math.max(ctx.measureText(dateStr).width, dateStr.length * hdrFont * boldCharFactor);
      const pw = Math.max(ctx.measureText(pctStr).width, pctStr.length * hdrFont * boldCharFactor);
      const hw = Math.max(dw, pw) / 2;
      const drawX = Math.max(edgeLeftMin + hw, Math.min(edgeRightMax - hw, cx));
      if (drawX + hw > lastLeftEdge - minHdrGap) continue;
      if (minDayPitch > 0 && lastCenterX - drawX < minDayPitch) continue;
      lastLeftEdge = drawX - hw;
      lastCenterX = drawX;
      drawnDays.push({ drawX, dateStr, pctStr, chg, isLatest: d === daySpans.length - 1 });
    }
    // 按从左到右绘出，减少颜色切换
    for (let i = drawnDays.length - 1; i >= 0; i -= 1) {
      const item = drawnDays[i];
      ctx.setFontSize(hdrFont, item.isLatest);
      ctx.setFillStyle(item.isLatest ? c.textPrimary : c.textSecondary);
      ctx.fillText(item.dateStr, item.drawX, 8);
      ctx.setFontSize(hdrFont, true);
      ctx.setFillStyle(item.chg == null ? c.neutral : item.chg > 0 ? c.up : item.chg < 0 ? c.down : c.neutral);
      ctx.fillText(item.pctStr, item.drawX, 19);
    }
  } else if (layers.topMetrics) {
    ctx.setFontSize(9, true);
    ctx.setFillStyle(c.textPrimary);
    let selVolBounds = null;
    if (selLocalIdx >= 0) {
      const sTxt = formatOrderFlowVolume(visibleBars[selLocalIdx].volume, true);
      const sHw = ctx.measureText(sTxt).width / 2;
      const sX = Math.max(edgeLeftMin + sHw, Math.min(edgeRightMax - sHw, xCenterOf(state.selectedBarIndex)));
      selVolBounds = [sX - sHw - 3, sX + sHw + 3];
    }
    let lastVolRight = -1e9;
    for (let i = 0; i < visibleBars.length; i += 1) {
      const gIdx = vp.start + i;
      const isSel = state.selectedBarIndex === gIdx;
      if ((i % labelStride !== 0) && !isSel) continue;
      const txt = formatOrderFlowVolume(visibleBars[i].volume, true);
      const hw = ctx.measureText(txt).width / 2;
      const drawX = Math.max(edgeLeftMin + hw, Math.min(edgeRightMax - hw, xCenterOf(gIdx)));
      if (!isSel) {
        if (drawX - hw < lastVolRight + 3) continue;
        if (selVolBounds && drawX + hw > selVolBounds[0] && drawX - hw < selVolBounds[1]) continue;
      }
      lastVolRight = drawX + hw;
      ctx.fillText(txt, drawX, 8);
    }
    ctx.setFontSize(8.5, true);
    let selDeltaBounds = null;
    if (selLocalIdx >= 0) {
      const sTxt = formatOrderFlowDelta(visibleBars[selLocalIdx].delta, true);
      const sHw = ctx.measureText(sTxt).width / 2;
      const sX = Math.max(edgeLeftMin + sHw, Math.min(edgeRightMax - sHw, xCenterOf(state.selectedBarIndex)));
      selDeltaBounds = [sX - sHw - 3, sX + sHw + 3];
    }
    let lastDeltaRight = -1e9;
    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const isSel = state.selectedBarIndex === gIdx;
      if ((i % labelStride !== 0) && !isSel) continue;
      const txt = formatOrderFlowDelta(bar.delta, true);
      const hw = ctx.measureText(txt).width / 2;
      const drawX = Math.max(edgeLeftMin + hw, Math.min(edgeRightMax - hw, xCenterOf(gIdx)));
      if (!isSel) {
        if (drawX - hw < lastDeltaRight + 3) continue;
        if (selDeltaBounds && drawX + hw > selDeltaBounds[0] && drawX - hw < selDeltaBounds[1]) continue;
      }
      lastDeltaRight = drawX + hw;
      ctx.setFillStyle(bar.delta > 0 ? c.up : bar.delta < 0 ? c.down : c.neutral);
      ctx.fillText(txt, drawX, 19);
    }
  }
  if (layers.bottomMetrics) {
    let selBotBounds = null;
    if (selLocalIdx >= 0) {
      const sX = Math.max(edgeLeftMin + 20, Math.min(edgeRightMax - 20, xCenterOf(state.selectedBarIndex)));
      selBotBounds = [sX - 23, sX + 23];
    }
    let lastBottomRight = -1e9;
    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      const gIdx = vp.start + i;
      const cx = xCenterOf(gIdx);
      const isSel = state.selectedBarIndex === gIdx;
      const isDayMarker = isMultiDay && bar.isSessionFirstBar;
      if (!isSel && !isDayMarker && (i % labelStride !== 0)) continue;
      const xText = isDayMarker && bar.shortDate ? bar.shortDate : bar.label;
      ctx.setFontSize(8.5, isSel || isDayMarker);
      const hw = isSel ? 20 : (ctx.measureText(xText).width / 2);
      const drawX = Math.max(edgeLeftMin + hw, Math.min(edgeRightMax - hw, cx));
      if (!isSel) {
        if (drawX - hw < lastBottomRight + 4) continue;
        if (selBotBounds && drawX + hw > selBotBounds[0] && drawX - hw < selBotBounds[1]) continue;
      }
      lastBottomRight = drawX + hw;
      if (isSel) {
        drawRoundedRect(ctx, drawX - 20, plotBottom + 4, 40, 15, 3, c.selectedBorder, null);
        ctx.setFillStyle('#FFFFFF');
      } else if (isDayMarker) {
        ctx.setFillStyle(c.textPrimary);
      } else {
        ctx.setFillStyle(c.axisText);
      }
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      ctx.fillText(xText, drawX, plotBottom + 12);
    }
  }

  // 14. 右侧 Y 轴：关键参考位标签 + VPOC 标签 + 最新价高亮标签
  const axisPillW = Math.max(44, axisW - 4);
  for (const b of axisKeyLevelBadges) {
    const pText = formatOrderFlowPrice(b.ref.price, tickSize);
    const fullText = `${b.axisLabel} ${pText}`;
    ctx.setFontSize(8);
    const displayText = ctx.measureText(fullText).width <= axisPillW - 6 ? fullText : b.axisLabel;
    drawRoundedRect(ctx, plotRight + 2, b.y - 7, axisPillW, 14, 2, c.keyLevelBg, b.lineColor, 0.75);
    ctx.setFillStyle(b.lineColor);
    ctx.fillRect(plotRight + 2, b.y - 7, 2.2, 14);
    ctx.setTextAlign('left');
    ctx.setTextBaseline('middle');
    ctx.fillText(displayText, plotRight + 6, b.y);
  }
  if (showVpocAxisPill) {
    const pText = formatOrderFlowPrice(sessionVpoc, tickSize);
    const vLabel = `POC ${pText}`;
    ctx.setFontSize(8, true);
    const showTxt = ctx.measureText(vLabel).width <= axisPillW - 6 ? vLabel : 'VPOC';
    drawRoundedRect(ctx, plotRight + 2, vpocY - 7, axisPillW, 14, 2, c.keyLevelBg, c.svpPocFill, 0.85);
    ctx.setFillStyle(c.warn);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(showTxt, plotRight + axisW / 2, vpocY);
  }
  if (lastBar && latestPriceY != null) {
    const isAtLimitUp = result.limitBoard?.limitUp != null && lastBar.close >= result.limitBoard.limitUp - tickSize * 0.5;
    const isAtLimitDown = result.limitBoard?.limitDown != null && lastBar.close <= result.limitBoard.limitDown + tickSize * 0.5;
    const pillBg = isAtLimitUp ? c.up : isAtLimitDown ? c.down : c.latestPriceBg;
    const pText = formatOrderFlowPrice(lastBar.close, tickSize);
    const pctText = showPctAxis && preClose > 0 ? formatPctFromPreClose(lastBar.close, preClose) : '';
    const latestTxt = pctText ? `${pText} ${pctText}` : pText;
    drawRoundedRect(ctx, plotRight + 2, latestPriceY - 8, axisPillW, 16, 2, pillBg, null);
    ctx.setFillStyle(c.latestPriceFg);
    ctx.setFontSize(pctText ? 8 : (isDesktop ? 9.5 : 8.5), true);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(latestTxt, plotRight + axisW / 2, latestPriceY);
  }

  // 14b. Web Base P1-4 右侧真实五档挂单条（严格裁剪在画布右边界内，右侧保留 >=4px 留白杜绝数字裁切）
  if (orderBookW > 0 && parsedBook) {
    const bookRightBound = Math.min(width - 2, orderBookLeft + orderBookW);
    const usableBookW = Math.max(12, bookRightBound - orderBookLeft);
    ctx.save();
    ctx.beginPath();
    ctx.rect(orderBookLeft, 0, Math.max(0, width - orderBookLeft), height);
    ctx.clip();

    ctx.setFontSize(usableBookW >= 46 ? 7.5 : 7, true);
    ctx.setFillStyle(c.textMuted);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(usableBookW >= 44 ? '挂单·五档' : '五档', orderBookLeft + usableBookW / 2, 14);

    let maxBookVol = 1;
    for (const r of parsedBook.asks) if (r.volume > maxBookVol) maxBookVol = r.volume;
    for (const r of parsedBook.bids) if (r.volume > maxBookVol) maxBookVol = r.volume;

    const maxBarW = Math.max(6, usableBookW - 6);
    const labelRightX = Math.min(width - 4, bookRightBound - 3);
    const placedYs = [];
    const drawBookSide = (rows, barColor, textColor) => {
      const rects = [];
      const labels = [];
      for (const row of rows) {
        if (row.price < minPrice || row.price > maxPrice) continue;
        const y = priceToY(row.price);
        if (y < plotTop + 6 || y > plotBottom - 6) continue;
        const bw = Math.min(maxBarW, Math.max(3, (row.volume / maxBookVol) * maxBarW));
        const bh = Math.max(4, Math.min(11, rowH * 0.72));
        rects.push([orderBookLeft + 2, y - bh / 2, bw, bh]);
        if (!placedYs.some(py => Math.abs(py - y) < 11)) {
          placedYs.push(y);
          labels.push({ y, text: formatCellVol(row.volume) });
        }
      }
      if (rects.length) {
        ctx.setFillStyle(barColor);
        for (const r of rects) ctx.fillRect(r[0], r[1], r[2], r[3]);
      }
      if (labels.length) {
        ctx.setFillStyle(textColor);
        ctx.setFontSize(7.5);
        ctx.setTextAlign('right');
        ctx.setTextBaseline('middle');
        for (const l of labels) ctx.fillText(l.text, labelRightX, l.y);
      }
    };
    drawBookSide(parsedBook.asks, c.orderBookAskBar || c.badgeBearBg, c.orderBookAskText || c.down);
    drawBookSide(parsedBook.bids, c.orderBookBidBar || c.badgeBullBg, c.orderBookBidText || c.up);
    ctx.restore();
  }

  // 15. 交互十字光标
  if (!state.skipOverlay && state.crosshair && Number.isFinite(state.crosshair.x) && Number.isFinite(state.crosshair.y)) {
    const hx = Math.max(plotLeft, Math.min(footprintRight, Number(state.crosshair.x)));
    const hy = Math.max(plotTop, Math.min(plotBottom, Number(state.crosshair.y)));
    ctx.setStrokeStyle(c.crosshair);
    ctx.setLineWidth(0.75);
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, plotTop);
    ctx.lineTo(hx, plotBottom);
    ctx.moveTo(plotLeft, hy);
    ctx.lineTo(plotRight, hy);
    ctx.stroke();
    ctx.setLineDash([]);
    const hpText = formatOrderFlowPrice(yToPrice(hy), tickSize);
    drawRoundedRect(ctx, plotRight + 2, hy - 8, axisPillW, 16, 2, c.crosshairPillBg, null);
    ctx.setFillStyle(c.crosshairPillFg);
    ctx.setFontSize(isDesktop ? 9 : 8.5);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(hpText, plotRight + axisW / 2, hy);
  }

  ctx.restore();

  return {
    plotRect,
    priceRange: { min: minPrice, max: maxPrice },
    barSlotW,
    barW,
    rowH,
    lod,
    startIndex: vp.start,
    endIndex: vp.end,
    svpScope,
    imbalanceMode,
    tickSize,
    axisPillW,
    padRight: axisW,
    orderBookW,
    showPctAxis,
    isDesktop,
    bars: hitBars,
    bubbles: hitBubbles,
    sweeps: hitSweeps,
    signals: hitSignals,
    zones: hitZones,
    priceToY,
    yToPrice,
    hitTestCell,
    hitTestBubble,
    hitTestSweep,
    hitTest: createHitTest(hitBars, hitSignals, hitZones, plotRect, yToPrice, hitTestCell, hitTestBubble, hitTestSweep),
  };
}

// 轻量交互叠加层（纯 Canvas2D 增量高亮绘制）
export function paintOrderFlowOverlayLayer(rawCtx, state = {}) {
  if (!rawCtx || !state.hitMap || state.hitMap.lod === 'empty') return { ok: false };
  const hitMap = state.hitMap;
  const dpr = Math.max(1, Number(state.dpr) || 1);
  const scale = Number.isFinite(state.scale) && state.scale > 0
    ? Number(state.scale)
    : (state.applyDprScale ? dpr : 1);
  const theme = state.theme === 'dark' ? 'dark' : 'light';
  const colorScheme = state.colorScheme === 'ashare' ? 'ashare' : 'book';
  const c = getOrderFlowPalette(theme, colorScheme);
  const ctx = adaptContext(rawCtx, scale, { supportsBoldFont: state.supportsBoldFont });

  const { plotRect, rowH, priceToY, yToPrice, bars: hitBars } = hitMap;
  const tickSize = state.tickSize || hitMap.tickSize || 0.01;
  const imbalanceMode = state.imbalanceMode || hitMap.imbalanceMode || 'diagonal';
  const padRight = hitMap.padRight || 54;
  const axisPillW = hitMap.axisPillW || Math.max(44, padRight - 4);
  const isDesktop = hitMap.isDesktop !== false;

  ctx.save();
  const hoveredSpec = state.hoveredCell || state.selectedCell || null;
  if (hoveredSpec && hitMap.lod === 'footprint') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotRect.left, plotRect.top, plotRect.width, plotRect.height);
    ctx.clip();
    paintDiagonalHoverHighlight(ctx, { hitBars, hoveredSpec, rowH, priceToY, imbalanceMode, c });
    ctx.restore();
  }

  if (state.focusTarget && Number.isInteger(state.focusTarget.barIndex) && Number.isFinite(Number(state.focusTarget.price))) {
    const targetBar = hitBars.find(b => b.barIndex === state.focusTarget.barIndex);
    if (targetBar) {
      const fx = targetBar.centerX;
      const fy = Math.max(plotRect.top + 6, Math.min(plotRect.bottom - 6, priceToY(Number(state.focusTarget.price))));
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotRect.left, plotRect.top, plotRect.width, plotRect.height);
      ctx.clip();
      ctx.setStrokeStyle(c.sweepExhaustionWarn || c.warn);
      ctx.setLineWidth(1.5);
      ctx.beginPath();
      ctx.arc(fx, fy, 7.5, 0, TWO_PI);
      ctx.moveTo(fx + 11, fy);
      ctx.arc(fx, fy, 11, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (state.crosshair && Number.isFinite(state.crosshair.x) && Number.isFinite(state.crosshair.y)) {
    const hx = Math.max(plotRect.left, Math.min(plotRect.footprintRight, Number(state.crosshair.x)));
    const hy = Math.max(plotRect.top, Math.min(plotRect.bottom, Number(state.crosshair.y)));
    ctx.setStrokeStyle(c.crosshair);
    ctx.setLineWidth(0.75);
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, plotRect.top);
    ctx.lineTo(hx, plotRect.bottom);
    ctx.moveTo(plotRect.left, hy);
    ctx.lineTo(plotRect.right, hy);
    ctx.stroke();
    ctx.setLineDash([]);
    const hpText = formatOrderFlowPrice(yToPrice(hy), tickSize);
    drawRoundedRect(ctx, plotRect.right + 2, hy - 8, axisPillW, 16, 2, c.crosshairPillBg, null);
    ctx.setFillStyle(c.crosshairPillFg);
    ctx.setFontSize(isDesktop ? 9 : 8.5);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(hpText, plotRect.right + padRight / 2, hy);
  }
  ctx.restore();
  return { ok: true };
}

function buildSubchartFrame(rawCtx, state) {
  const width = Math.max(120, Number(state.width) || 375);
  const height = Math.max(72, Number(state.height) || 112);
  const dpr = Math.max(1, Number(state.dpr) || 1);
  const scale = Number.isFinite(state.scale) && state.scale > 0
    ? Number(state.scale)
    : (state.applyDprScale ? dpr : 1);
  const theme = state.theme === 'dark' ? 'dark' : 'light';
  const colorScheme = state.colorScheme === 'ashare' ? 'ashare' : 'book';
  const c = getOrderFlowPalette(theme, colorScheme);
  const ctx = adaptContext(rawCtx, scale, { supportsBoldFont: state.supportsBoldFont });

  const result = state.result;
  const isTimelineSub = Boolean(state.chartMode === 'timeline_balls' || result?.meta?.chartMode === 'timeline_balls');
  // Web Base P0-8：分时球副图（CVD / 资金流 / 量能）严格剔除未来空槽 b.isFuture，防止盘中 14:02–15:00 绘出虚假红色横条！
  const allBars = isTimelineSub && Array.isArray(result?.timelineBars) && result.timelineBars.length > 0
    ? result.timelineBars.filter(b => b && !b.isFuture)
    : (Array.isArray(result?.bars) ? result.bars : []);
  const isDesktop = width >= 640 && state.compact !== true;
  const { svpW, axisW, orderBookW: rawBookW } = resolveRightLayoutMetrics(state, width, isDesktop, result, allBars);
  const padLeft = state.padding?.left ?? (isDesktop ? 8 : 4);
  const provisionalPlotRight = Math.max(padLeft + 44, width - axisW - rawBookW);
  const provisionalFpW = Math.max(36, provisionalPlotRight - svpW - padLeft);
  const vpCheck = computeViewport(allBars.length, provisionalFpW, state.startIndex, (state.visibleCount ?? state.visibleBars));
  const orderBookW = (rawBookW > 0 && (vpCheck.end >= allBars.length - 1 || state.forceOrderBook === true)) ? rawBookW : 0;

  const plotLeft = padLeft;
  const axisLeft = Math.max(plotLeft + 44, width - axisW - orderBookW);
  const plotRight = Math.max(plotLeft + 36, axisLeft - svpW);
  const plotTop = state.padding?.top ?? 18;
  const plotBottom = Math.max(plotTop + 24, height - (state.padding?.bottom ?? 10));
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;
  const plotRect = { left: plotLeft, right: plotRight, axisLeft, axisW, orderBookW, top: plotTop, bottom: plotBottom, width: plotW, height: plotH };

  return { width, height, c, ctx, result, allBars, isDesktop, axisW, plotRect };
}

function paintSubchartDayDividers(ctx, visibleBars, vp, plotRect, barSlotW, c, isMultiDay, isTimelineSub = false) {
  if (isTimelineSub) {
    const lunchX = plotRect.left + (120 / 240) * plotRect.width;
    ctx.setStrokeStyle(c.sessionDivider || c.border);
    ctx.setLineWidth(0.8);
    ctx.setLineDash([3, 3]);
    drawLine(ctx, lunchX, plotRect.top, lunchX, plotRect.bottom);
    ctx.setLineDash([]);
    return;
  }
  if (!isMultiDay) return;
  const divXs = [];
  for (let i = 0; i < visibleBars.length; i += 1) {
    const b = visibleBars[i];
    const gIdx = vp.start + i;
    if ((b.sessionIndex ?? 0) % 2 === 1) {
      ctx.setFillStyle(c.altDayTint || 'rgba(148, 163, 184, 0.025)');
      ctx.fillRect(plotRect.left + i * barSlotW, plotRect.top, barSlotW, plotRect.height);
    }
    if (b.isSessionFirstBar && gIdx > 0) divXs.push(plotRect.left + i * barSlotW);
  }
  if (divXs.length) {
    ctx.setStrokeStyle(c.sessionDivider || c.border);
    ctx.setLineWidth(1.0);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (const dx of divXs) { ctx.moveTo(dx, plotRect.top); ctx.lineTo(dx, plotRect.bottom); }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// V3+ Cum. Delta（CVD）OHLC 蜡烛图副图（与主图像素级对齐，支持日内归零 / 多日连续切换）
export function paintOrderFlowCvdSubchart(rawCtx, state = {}) {
  if (!rawCtx) return null;
  const { width, height, c, ctx, result, allBars, axisW, plotRect } = buildSubchartFrame(rawCtx, state);
  const { left: plotLeft, right: plotRight, axisLeft, top: plotTop, bottom: plotBottom, width: plotW, height: plotH } = plotRect;

  ctx.save();
  ctx.setFillStyle(c.surface);
  ctx.fillRect(0, 0, width, height);

  const cvdMode = state.cvdMode || result?.meta?.cvdMode || 'daily';
  if (!result || !result.ok || allBars.length === 0) {
    ctx.restore();
    return {
      plotRect,
      subchartMode: 'cvd',
      valueRange: { min: 0, max: 0 },
      barSlotW: 0,
      barW: 0,
      startIndex: 0,
      endIndex: -1,
      cvdMode,
      bars: [],
      valueToY: () => plotBottom,
      yToValue: () => 0,
    };
  }

  const sessionCount = result.sessionBreaks?.length || result.meta?.sessionCount || 1;
  const isMultiDay = sessionCount > 1;
  const isTimelineSub = Boolean(state.chartMode === 'timeline_balls' || result?.meta?.chartMode === 'timeline_balls');
  const vp = isTimelineSub
    ? { start: 0, end: allBars.length - 1, count: Math.max(1, allBars.length) }
    : computeViewport(allBars.length, plotW, state.startIndex, (state.visibleCount ?? state.visibleBars));
  const visibleBars = allBars.slice(vp.start, vp.end + 1);
  const showVolume = state.showVolumeHistogram !== false;

  const isCont = cvdMode === 'continuous';
  const cvdOpenOf = b => isCont ? (b.cvdOpenContinuous ?? b.cvdOpen) : (b.cvdOpenDaily ?? b.cvdOpen);
  const cvdHighOf = b => isCont ? (b.cvdHighContinuous ?? b.cvdHigh) : (b.cvdHighDaily ?? b.cvdHigh);
  const cvdLowOf = b => isCont ? (b.cvdLowContinuous ?? b.cvdLow) : (b.cvdLowDaily ?? b.cvdLow);
  const cvdCloseOf = b => isCont ? (b.cumDeltaContinuous ?? b.cumDelta) : (b.cumDeltaDaily ?? b.cumDelta);

  let minV = Infinity;
  let maxV = -Infinity;
  let maxVol = 1;
  for (const b of visibleBars) {
    const lo = cvdLowOf(b);
    const hi = cvdHighOf(b);
    if (lo < minV) minV = lo;
    if (hi > maxV) maxV = hi;
    if (b.volume > maxVol) maxVol = b.volume;
  }
  if (!Number.isFinite(minV) || !Number.isFinite(maxV)) { minV = -10; maxV = 10; }
  const spanRaw = Math.max(10, maxV - minV);
  const minVal = minV - spanRaw * 0.14;
  const maxVal = maxV + spanRaw * 0.14;
  const spanVal = Math.max(1, maxVal - minVal);
  const valueToY = v => plotBottom - ((v - minVal) / spanVal) * plotH;
  const yToValue = y => minVal + ((plotBottom - y) / plotH) * spanVal;

  const barSlotW = isTimelineSub ? (plotW / 240) : (plotW / vp.count);
  const barW = isTimelineSub ? Math.max(1.2, Math.min(4, barSlotW * 0.72)) : Math.max(3, Math.min(22, barSlotW * 0.44));
  const xCenterOf = globalIdx => isTimelineSub
    ? (plotLeft + ((allBars[globalIdx]?.slotIndex ?? globalIdx) / 240) * plotW)
    : (plotLeft + (globalIdx - vp.start + 0.5) * barSlotW);

  // Web Base P1-5：动态 measureText() 游标排版（零硬编码空洞）
  const firstVis = visibleBars[0];
  const latestBar = visibleBars[visibleBars.length - 1];
  const latestCvd = cvdCloseOf(latestBar);
  const windowChange = latestCvd - cvdOpenOf(firstVis);
  const headerLabel = isMultiDay ? (isCont ? '累积Delta (连续)' : '累积Delta (日内)') : '累积Delta (CVD)';
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  let curX = plotLeft + 2;
  ctx.setFontSize(9, true);
  ctx.setFillStyle(c.textSecondary);
  ctx.fillText(headerLabel, curX, 9);
  curX += ctx.measureText(headerLabel).width + 8;
  const latestCvdStr = formatOrderFlowDelta(latestCvd, true);
  ctx.setFillStyle(latestCvd >= 0 ? c.up : c.down);
  ctx.fillText(latestCvdStr, curX, 9);
  curX += ctx.measureText(latestCvdStr).width + 8;
  if (width >= 320 && curX + 60 < axisLeft) {
    ctx.setFontSize(8.5);
    ctx.setFillStyle(c.textMuted);
    const sepStr = '| 区间';
    ctx.fillText(sepStr, curX, 9);
    curX += ctx.measureText(sepStr).width + 6;
    ctx.setFillStyle(windowChange >= 0 ? c.up : c.down);
    ctx.fillText(formatOrderFlowDelta(windowChange, true), curX, 9);
  }

  ctx.setStrokeStyle(c.grid);
  ctx.setLineWidth(0.6);
  const yMidGrid = plotTop + plotH / 2;
  drawLine(ctx, plotLeft, yMidGrid, axisLeft, yMidGrid);

  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(0.7);
  ctx.beginPath();
  ctx.moveTo(plotLeft, plotTop);
  ctx.lineTo(axisLeft, plotTop);
  ctx.moveTo(plotLeft, plotBottom);
  ctx.lineTo(axisLeft, plotBottom);
  ctx.moveTo(axisLeft, plotTop);
  ctx.lineTo(axisLeft, plotBottom);
  ctx.stroke();

  const hasZeroInView = minVal < 0 && maxVal > 0;
  const yZero = valueToY(0);
  if (hasZeroInView && yZero >= plotTop + 2 && yZero <= plotBottom - 2) {
    ctx.setStrokeStyle(c.axisText);
    ctx.setLineWidth(0.8);
    ctx.setLineDash([3, 3]);
    drawLine(ctx, plotLeft, yZero, axisLeft, yZero);
    ctx.setLineDash([]);
  }

  const ly = Math.max(plotTop + 7, Math.min(plotBottom - 7, valueToY(latestCvd)));
  ctx.setFontSize(8.5);
  ctx.setFillStyle(c.axisText);
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  if (Math.abs(ly - (plotTop + 5)) >= 14) ctx.fillText(formatOrderFlowDelta(maxVal, true), axisLeft + 4, plotTop + 5);
  if (hasZeroInView && yZero > plotTop + 14 && yZero < plotBottom - 14 && Math.abs(ly - yZero) >= 14) ctx.fillText('0', axisLeft + 4, yZero);
  else if (!hasZeroInView && Math.abs(ly - yMidGrid) >= 14) ctx.fillText(formatOrderFlowDelta((maxVal + minVal) / 2, true), axisLeft + 4, yMidGrid);
  if (Math.abs(ly - (plotBottom - 5)) >= 14) ctx.fillText(formatOrderFlowDelta(minVal, true), axisLeft + 4, plotBottom - 5);

  const hitBars = [];
  ctx.save();
  ctx.beginPath();
  ctx.rect(plotLeft, plotTop, plotW, plotH);
  ctx.clip();

  paintSubchartDayDividers(ctx, visibleBars, vp, plotRect, barSlotW, c, isMultiDay, isTimelineSub);

  const isRecTimeline = Boolean(isTimelineSub && false && visibleBars.length > 90);
  const drawStep = isRecTimeline ? Math.ceil(visibleBars.length / 80) : 1;
  const drawBarW = isRecTimeline ? Math.max(barW, barSlotW * drawStep * 0.72) : barW;

  if (visibleBars.length >= 2) {
    ctx.setStrokeStyle(c.border);
    ctx.setLineWidth(1.0);
    ctx.beginPath();
    let started = false;
    let anySeg = false;
    for (let i = 0; i < visibleBars.length; i += drawStep) {
      const idx = Math.min(visibleBars.length - 1, i);
      const b = visibleBars[idx];
      if (!isCont && idx > 0 && b.isSessionFirstBar) started = false;
      const x = xCenterOf(vp.start + idx);
      const y = valueToY(cvdCloseOf(b));
      if (!started) { ctx.moveTo(x, y); started = true; }
      else { ctx.lineTo(x, y); anySeg = true; }
    }
    if (anySeg) ctx.stroke();
  }

  if (showVolume) {
    ctx.setFillStyle(c.volHistogram);
    for (let i = 0; i < visibleBars.length; i += drawStep) {
      let maxSegVol = 0;
      const endK = Math.min(visibleBars.length, i + drawStep);
      for (let k = i; k < endK; k += 1) {
        if (visibleBars[k].volume > maxSegVol) maxSegVol = visibleBars[k].volume;
      }
      if (maxSegVol <= 0) continue;
      const cx = xCenterOf(vp.start + Math.floor((i + endK - 1) / 2));
      const vh = Math.max(1, (maxSegVol / maxVol) * (plotH * 0.18));
      ctx.fillRect(cx - drawBarW / 2, plotBottom - vh, drawBarW, vh);
    }
  }

  const upWicks = [];
  const dnWicks = [];
  const flatWicks = [];
  const upBodies = [];
  const dnBodies = [];
  const flatBodies = [];
  for (let i = 0; i < visibleBars.length; i += 1) {
    const b = visibleBars[i];
    const gIdx = vp.start + i;
    const cx = xCenterOf(gIdx);
    const bx = cx - barW / 2;
    if (state.selectedBarIndex === gIdx) {
      ctx.setFillStyle(c.selectedHalo);
      ctx.fillRect(cx - barSlotW / 2, plotTop, barSlotW, plotH);
    }
    const yHigh = valueToY(cvdHighOf(b));
    const yLow = valueToY(cvdLowOf(b));
    hitBars.push({ barIndex: gIdx, x: bx, y: yHigh, width: barW, height: Math.max(4, yLow - yHigh), centerX: cx, bar: b });
  }
  for (let i = 0; i < visibleBars.length; i += drawStep) {
    const endK = Math.min(visibleBars.length, i + drawStep);
    const bFirst = visibleBars[i];
    const bLast = visibleBars[endK - 1];
    const cOpen = cvdOpenOf(bFirst);
    const cClose = cvdCloseOf(bLast);
    let cHigh = -Infinity;
    let cLow = Infinity;
    for (let k = i; k < endK; k += 1) {
      const h = cvdHighOf(visibleBars[k]);
      const l = cvdLowOf(visibleBars[k]);
      if (h > cHigh) cHigh = h;
      if (l < cLow) cLow = l;
    }
    const cx = xCenterOf(vp.start + Math.floor((i + endK - 1) / 2));
    const bx = cx - drawBarW / 2;
    const yOpen = valueToY(cOpen);
    const yClose = valueToY(cClose);
    const yHigh = valueToY(cHigh);
    const yLow = valueToY(cLow);
    const body = [bx, Math.min(yOpen, yClose), drawBarW, Math.max(2, Math.abs(yClose - yOpen))];
    if (cClose > cOpen) {
      upWicks.push([cx, yHigh, yLow]);
      upBodies.push(body);
    } else if (cClose < cOpen) {
      dnWicks.push([cx, yHigh, yLow]);
      dnBodies.push(body);
    } else {
      flatWicks.push([cx, yHigh, yLow]);
      flatBodies.push([bx, Math.min(yOpen, yClose), drawBarW, Math.max(1.5, Math.abs(yClose - yOpen))]);
    }
  }
  if (flatWicks.length) {
    ctx.setStrokeStyle(c.neutral);
    ctx.setLineWidth(1.0);
    ctx.beginPath();
    for (const w of flatWicks) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[2]); }
    ctx.stroke();
    ctx.setFillStyle(c.neutral);
    for (const r of flatBodies) ctx.fillRect(r[0], r[1], r[2], r[3]);
  }
  if (upWicks.length) {
    ctx.setStrokeStyle(c.up);
    ctx.setLineWidth(1.2);
    ctx.beginPath();
    for (const w of upWicks) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[2]); }
    ctx.stroke();
    ctx.setFillStyle(c.up);
    for (const r of upBodies) ctx.fillRect(r[0], r[1], r[2], r[3]);
  }
  if (dnWicks.length) {
    ctx.setStrokeStyle(c.down);
    ctx.setLineWidth(1.2);
    ctx.beginPath();
    for (const w of dnWicks) { ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[2]); }
    ctx.stroke();
    ctx.setFillStyle(c.down);
    for (const r of dnBodies) ctx.fillRect(r[0], r[1], r[2], r[3]);
  }
  ctx.restore();

  const axisPillW = Math.max(44, axisW - 4);
  drawRoundedRect(ctx, axisLeft + 2, ly - 7, axisPillW, 14, 2, latestCvd >= 0 ? c.up : c.down, null);
  ctx.setFillStyle('#FFFFFF');
  ctx.setFontSize(8.5, true);
  ctx.setTextAlign('center');
  ctx.setTextBaseline('middle');
  ctx.fillText(formatOrderFlowDelta(latestCvd, true), axisLeft + axisW / 2, ly);

  if (state.crosshair && Number.isFinite(state.crosshair.x)) {
    const hx = Math.max(plotLeft, Math.min(plotRight, Number(state.crosshair.x)));
    ctx.setStrokeStyle(c.crosshair);
    ctx.setLineWidth(0.75);
    ctx.setLineDash([3, 3]);
    drawLine(ctx, hx, plotTop, hx, plotBottom);
    ctx.setLineDash([]);
  }

  ctx.restore();
  return {
    plotRect,
    subchartMode: 'cvd',
    valueRange: { min: minVal, max: maxVal },
    windowChange,
    barSlotW,
    barW,
    startIndex: vp.start,
    endIndex: vp.end,
    cvdMode,
    bars: hitBars,
    valueToY,
    yToValue,
  };
}

// V3+ 统一四合一图形副图入口（支持 'cvd' | 'flow'/'capital_flow' | 'volume'/'volume_split'）
// 同时兼容 2 参 paintOrderFlowSubchart(ctx, state) 与 3 参 paintOrderFlowSubchart(ctx, analysis, state)
export function paintOrderFlowSubchart(rawCtx, arg2 = {}, arg3 = null) {
  if (!rawCtx) return null;
  const state = arg3 && typeof arg3 === 'object'
    ? { ...arg3, result: arg3.result || arg2 }
    : (arg2 && typeof arg2 === 'object' ? arg2 : {});
  const rawMode = String(state.subchartMode || state.subChartMode || 'cvd').toLowerCase();
  if (rawMode === 'cvd') {
    return paintOrderFlowCvdSubchart(rawCtx, state);
  }

  const isFlow = rawMode === 'flow' || rawMode === 'capital_flow';
  const modeKey = isFlow ? 'flow' : 'volume';
  const { width, height, c, ctx, result, allBars, axisW, plotRect } = buildSubchartFrame(rawCtx, state);
  const { left: plotLeft, right: plotRight, axisLeft, top: plotTop, bottom: plotBottom, width: plotW, height: plotH } = plotRect;

  ctx.save();
  ctx.setFillStyle(c.surface);
  ctx.fillRect(0, 0, width, height);

  if (!result || !result.ok || allBars.length === 0) {
    ctx.restore();
    return { plotRect, subchartMode: modeKey, valueRange: { min: 0, max: 0 }, barSlotW: 0, barW: 0, startIndex: 0, endIndex: -1, bars: [] };
  }

  const sessionCount = result.sessionBreaks?.length || result.meta?.sessionCount || 1;
  const isMultiDay = sessionCount > 1;
  const isTimelineSub = Boolean(state.chartMode === 'timeline_balls' || result?.meta?.chartMode === 'timeline_balls');
  const vp = isTimelineSub
    ? { start: 0, end: allBars.length - 1, count: Math.max(1, allBars.length) }
    : computeViewport(allBars.length, plotW, state.startIndex, (state.visibleCount ?? state.visibleBars));
  const visibleBars = allBars.slice(vp.start, vp.end + 1);
  const barSlotW = isTimelineSub ? (plotW / 240) : (plotW / vp.count);
  const barW = isTimelineSub ? Math.max(1.2, Math.min(4, barSlotW * 0.72)) : Math.max(3, Math.min(22, barSlotW * 0.54));
  const xCenterOf = globalIdx => isTimelineSub
    ? (plotLeft + ((allBars[globalIdx]?.slotIndex ?? globalIdx) / 240) * plotW)
    : (plotLeft + (globalIdx - vp.start + 0.5) * barSlotW);
  const latestBar = visibleBars[visibleBars.length - 1];
  const cvdMode = state.cvdMode || result?.meta?.cvdMode || 'daily';
  const isCont = cvdMode === 'continuous';

  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(0.7);
  ctx.beginPath();
  ctx.moveTo(plotLeft, plotTop);
  ctx.lineTo(axisLeft, plotTop);
  ctx.moveTo(plotLeft, plotBottom);
  ctx.lineTo(axisLeft, plotBottom);
  ctx.moveTo(axisLeft, plotTop);
  ctx.lineTo(axisLeft, plotBottom);
  ctx.stroke();

  const hitBars = [];

  if (isFlow) {
    // V4 双轨资金流（同零轴对齐）：逐柱主动净额红/青绿柱（亮帽）+ 过零插值双色日内/连续累计净额曲线
    let barMaxAbs = 10000;
    let cumMaxAbs = 10000;
    let winNetSum = 0;
    const cumGetter = b => isCont ? (b.cumNetAmountContinuous ?? b.cumNetAmountDaily ?? 0) : (b.cumNetAmountDaily ?? 0);
    for (const b of visibleBars) {
      const net = Number(b.netAmountCny) || 0;
      winNetSum += net;
      if (Math.abs(net) > barMaxAbs) barMaxAbs = Math.abs(net);
      const cv = cumGetter(b);
      if (Math.abs(cv) > cumMaxAbs) cumMaxAbs = Math.abs(cv);
    }
    const barHalfSpan = barMaxAbs * 1.12;
    const cumHalfSpan = cumMaxAbs * 1.12;
    const yZero = plotTop + plotH / 2;
    const halfDrawH = Math.max(6, plotH / 2 - 4);
    const barValToY = v => yZero - (v / barHalfSpan) * halfDrawH;
    const cumValToY = v => yZero - (v / cumHalfSpan) * halfDrawH;

    // Web Base P1-5 标题栏：使用 measureText() 动态游标排版，彻底消灭固定像素空洞！
    const latestNet = Number(latestBar.netAmountCny) || 0;
    const latestCum = cumGetter(latestBar);
    ctx.setTextAlign('left');
    ctx.setTextBaseline('middle');
    let curX = plotLeft + 2;
    ctx.setFontSize(9, true);
    ctx.setFillStyle(c.textSecondary);
    ctx.fillText('双轨资金流', curX, 9);
    curX += ctx.measureText('双轨资金流').width + 8;
    ctx.setFontSize(8.5, true);
    ctx.setFillStyle(c.textMuted);
    ctx.fillText('单柱', curX, 9);
    curX += ctx.measureText('单柱').width + 4;
    const netStr = formatCnyWan(latestNet, true);
    ctx.setFillStyle(latestNet >= 0 ? c.up : c.down);
    ctx.fillText(netStr, curX, 9);
    curX += ctx.measureText(netStr).width + 8;
    if (width >= 300 && curX + 46 < axisLeft) {
      ctx.setFillStyle(c.textMuted);
      const cumTag = isMultiDay ? (isCont ? '| 连续累计' : '| 日累计') : '| 累计';
      ctx.fillText(cumTag, curX, 9);
      curX += ctx.measureText(cumTag).width + 5;
      ctx.setFillStyle(latestCum >= 0 ? c.up : c.down);
      ctx.fillText(formatCnyWan(latestCum, true), curX, 9);
    }

    // 共同零轴虚线 + 右侧 Y 轴累计量程（防与最新累计胶囊碰撞）
    ctx.setStrokeStyle(c.axisText);
    ctx.setLineWidth(0.8);
    ctx.setLineDash([3, 3]);
    drawLine(ctx, plotLeft, yZero, axisLeft, yZero);
    ctx.setLineDash([]);

    const ly = Math.max(plotTop + 7, Math.min(plotBottom - 7, cumValToY(latestCum)));
    ctx.setFontSize(8);
    ctx.setFillStyle(c.axisText);
    ctx.setTextAlign('left');
    ctx.setTextBaseline('middle');
    if (Math.abs(ly - (plotTop + 6)) >= 14) ctx.fillText(formatCnyWan(cumHalfSpan, true), axisLeft + 4, plotTop + 6);
    if (Math.abs(ly - yZero) >= 14) ctx.fillText('0', axisLeft + 4, yZero);
    if (Math.abs(ly - (plotBottom - 6)) >= 14) ctx.fillText(formatCnyWan(-cumHalfSpan, true), axisLeft + 4, plotBottom - 6);

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotLeft, plotTop, plotW, plotH);
    ctx.clip();

    paintSubchartDayDividers(ctx, visibleBars, vp, plotRect, barSlotW, c, isMultiDay, isTimelineSub);

    const isRecTimeline = Boolean(isTimelineSub && false && visibleBars.length > 90);
    const drawStep = isRecTimeline ? Math.ceil(visibleBars.length / 80) : 1;
    const drawBarW = isRecTimeline ? Math.max(barW, barSlotW * drawStep * 0.72) : barW;

    const upRects = [];
    const upCaps = [];
    const dnRects = [];
    const dnCaps = [];
    for (let i = 0; i < visibleBars.length; i += 1) {
      const b = visibleBars[i];
      const gIdx = vp.start + i;
      const cx = xCenterOf(gIdx);
      const bx = cx - barW / 2;
      if (state.selectedBarIndex === gIdx) {
        ctx.setFillStyle(c.selectedHalo);
        ctx.fillRect(cx - barSlotW / 2, plotTop, barSlotW, plotH);
      }
      const net = Number(b.netAmountCny) || 0;
      const yVal = barValToY(net);
      const rTop = Math.min(yZero, yVal);
      const rH = Math.max(1.5, Math.abs(yVal - yZero));
      hitBars.push({ barIndex: gIdx, x: bx, y: rTop, width: barW, height: rH, centerX: cx, bar: b });
    }
    for (let i = 0; i < visibleBars.length; i += drawStep) {
      const endK = Math.min(visibleBars.length, i + drawStep);
      let netSum = 0;
      for (let k = i; k < endK; k += 1) netSum += Number(visibleBars[k].netAmountCny) || 0;
      const netAvg = isRecTimeline ? (netSum / (endK - i)) : netSum;
      const cx = xCenterOf(vp.start + Math.floor((i + endK - 1) / 2));
      const bx = cx - drawBarW / 2;
      const yVal = barValToY(netAvg);
      const rTop = Math.min(yZero, yVal);
      const rH = Math.max(1.5, Math.abs(yVal - yZero));
      if (netAvg > 0) {
        upRects.push([bx, rTop, drawBarW, rH]);
        if (!isRecTimeline) upCaps.push([bx, rTop, drawBarW, Math.min(1.5, rH)]);
      } else if (netAvg < 0) {
        dnRects.push([bx, rTop, drawBarW, rH]);
        if (!isRecTimeline) dnCaps.push([bx, rTop + rH - Math.min(1.5, rH), drawBarW, Math.min(1.5, rH)]);
      }
    }
    if (upRects.length) {
      ctx.setFillStyle(c.flowBarUp || c.up);
      for (const r of upRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
      if (upCaps.length) {
        ctx.setFillStyle(c.up);
        for (const r of upCaps) ctx.fillRect(r[0], r[1], r[2], r[3]);
      }
    }
    if (dnRects.length) {
      ctx.setFillStyle(c.flowBarDown || c.down);
      for (const r of dnRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
      if (dnCaps.length) {
        ctx.setFillStyle(c.down);
        for (const r of dnCaps) ctx.fillRect(r[0], r[1], r[2], r[3]);
      }
    }

    // 过零插值双色累计净额曲线（仅 2 次 stroke()，连续段省略冗余 moveTo，daily 模式跨日断线）
    if (visibleBars.length >= 2) {
      const cumUpSegs = [];
      const cumDownSegs = [];
      let prevIdx = 0;
      for (let i = drawStep; i < visibleBars.length; i += drawStep) {
        const curIdx = Math.min(visibleBars.length - 1, i);
        const bPrev = visibleBars[prevIdx];
        const bCur = visibleBars[curIdx];
        if (!isCont && bCur.isSessionFirstBar) { prevIdx = curIdx; continue; }
        const x1 = xCenterOf(vp.start + prevIdx);
        const x2 = xCenterOf(vp.start + curIdx);
        const v1 = cumGetter(bPrev);
        const v2 = cumGetter(bCur);
        const y1 = cumValToY(v1);
        const y2 = cumValToY(v2);
        if (v1 >= 0 && v2 >= 0) {
          cumUpSegs.push([x1, y1, x2, y2]);
        } else if (v1 <= 0 && v2 <= 0) {
          cumDownSegs.push([x1, y1, x2, y2]);
        } else {
          const t = Math.abs(v1) / (Math.abs(v1) + Math.abs(v2));
          const xCross = x1 + t * (x2 - x1);
          if (v1 > 0) {
            cumUpSegs.push([x1, y1, xCross, yZero]);
            cumDownSegs.push([xCross, yZero, x2, y2]);
          } else {
            cumDownSegs.push([x1, y1, xCross, yZero]);
            cumUpSegs.push([xCross, yZero, x2, y2]);
          }
        }
        prevIdx = curIdx;
      }
      const strokeFlowSegs = (segs, color) => {
        if (!segs.length) return;
        ctx.setStrokeStyle(color);
        ctx.setLineWidth(1.6);
        ctx.setLineCap('round');
        ctx.setLineJoin('round');
        ctx.beginPath();
        let ex = -1e9;
        let ey = -1e9;
        for (let k = 0; k < segs.length; k += 1) {
          const s = segs[k];
          if (k === 0 || Math.abs(s[0] - ex) > 0.05 || Math.abs(s[1] - ey) > 0.05) ctx.moveTo(s[0], s[1]);
          ctx.lineTo(s[2], s[3]);
          ex = s[2];
          ey = s[3];
        }
        ctx.stroke();
      };
      strokeFlowSegs(cumUpSegs, c.flowCumUp || c.up);
      strokeFlowSegs(cumDownSegs, c.flowCumDown || c.down);
    }
    ctx.restore();

    const axisPillW = Math.max(44, axisW - 4);
    drawRoundedRect(ctx, axisLeft + 2, ly - 7, axisPillW, 14, 2, latestCum >= 0 ? (c.flowCumUp || c.up) : (c.flowCumDown || c.down), null);
    ctx.setFillStyle('#FFFFFF');
    ctx.setFontSize(8.5, true);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(formatCnyWan(latestCum, true), axisLeft + axisW / 2, ly);

    if (state.crosshair && Number.isFinite(state.crosshair.x)) {
      const hx = Math.max(plotLeft, Math.min(plotRight, Number(state.crosshair.x)));
      ctx.setStrokeStyle(c.crosshair);
      ctx.setLineWidth(0.75);
      ctx.setLineDash([3, 3]);
      drawLine(ctx, hx, plotTop, hx, plotBottom);
      ctx.setLineDash([]);
    }

    ctx.restore();
    return {
      plotRect,
      subchartMode: 'flow',
      valueRange: { min: -barHalfSpan, max: barHalfSpan },
      cumRange: { min: -cumHalfSpan, max: cumHalfSpan },
      yZero,
      windowNetAmountCny: winNetSum,
      latestCumAmountCny: latestCum,
      barSlotW,
      barW,
      startIndex: vp.start,
      endIndex: vp.end,
      cvdMode,
      bars: hitBars,
      valueToY: barValToY,
      cumToY: cumValToY,
    };
  }

  // 主买 / 主卖成交量拆分 + MA5 / MA10 均量线
  let maxVol = 1;
  for (const b of visibleBars) {
    if (b.volume > maxVol) maxVol = b.volume;
    if ((b.volMa5 || 0) > maxVol) maxVol = b.volMa5;
    if ((b.volMa10 || 0) > maxVol) maxVol = b.volMa10;
  }
  const maxVal = maxVol * 1.12;
  const volToY = v => plotBottom - (Math.max(0, v) / maxVal) * (plotH - 4);

  // Web Base P1-5 量能买卖顶栏动态 measureText() 游标排版
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  let vCurX = plotLeft + 2;
  ctx.setFontSize(9, true);
  ctx.setFillStyle(c.textSecondary);
  ctx.fillText('量能买卖', vCurX, 9);
  vCurX += ctx.measureText('量能买卖').width + 8;
  ctx.setFontSize(8.5);
  const buyVolTxt = `买${formatOrderFlowVolume(latestBar.buyVolume, true)}`;
  ctx.setFillStyle(c.up);
  ctx.fillText(buyVolTxt, vCurX, 9);
  vCurX += ctx.measureText(buyVolTxt).width + 8;
  const sellVolTxt = `卖${formatOrderFlowVolume(latestBar.sellVolume, true)}`;
  ctx.setFillStyle(c.down);
  ctx.fillText(sellVolTxt, vCurX, 9);
  vCurX += ctx.measureText(sellVolTxt).width + 8;
  if (width >= 320 && vCurX + 52 < axisLeft) {
    const ma5Txt = `MA5 ${formatOrderFlowVolume(latestBar.volMa5 || 0, true)}`;
    ctx.setFillStyle(c.ma5Line || c.vwapLine);
    ctx.fillText(ma5Txt, vCurX, 9);
    vCurX += ctx.measureText(ma5Txt).width + 8;
    if (vCurX + 46 < axisLeft) {
      ctx.setFillStyle(c.ma10Line || c.diagLine);
      ctx.fillText(`MA10 ${formatOrderFlowVolume(latestBar.volMa10 || 0, true)}`, vCurX, 9);
    }
  }

  ctx.setStrokeStyle(c.grid);
  ctx.setLineWidth(0.6);
  drawLine(ctx, plotLeft, plotTop + plotH / 2, axisLeft, plotTop + plotH / 2);

  ctx.setFontSize(8);
  ctx.setFillStyle(c.axisText);
  ctx.setTextAlign('left');
  ctx.fillText(formatOrderFlowVolume(maxVal, true), axisLeft + 4, plotTop + 6);
  ctx.fillText(formatOrderFlowVolume(maxVal / 2, true), axisLeft + 4, plotTop + plotH / 2);

  ctx.save();
  ctx.beginPath();
  ctx.rect(plotLeft, plotTop, plotW, plotH);
  ctx.clip();

  paintSubchartDayDividers(ctx, visibleBars, vp, plotRect, barSlotW, c, isMultiDay, isTimelineSub);

  const isRecTimeline = Boolean(isTimelineSub && false && visibleBars.length > 90);
  const drawStep = isRecTimeline ? Math.ceil(visibleBars.length / 80) : 1;
  const drawBarW = isRecTimeline ? Math.max(barW, barSlotW * drawStep * 0.72) : barW;

  const askRects = [];
  const bidRects = [];
  const neuRects = [];
  for (let i = 0; i < visibleBars.length; i += 1) {
    const b = visibleBars[i];
    const gIdx = vp.start + i;
    const cx = xCenterOf(gIdx);
    const bx = cx - barW / 2;
    if (state.selectedBarIndex === gIdx) {
      ctx.setFillStyle(c.selectedHalo);
      ctx.fillRect(cx - barSlotW / 2, plotTop, barSlotW, plotH);
    }
    const totalH = Math.max(1.5, plotBottom - volToY(b.volume));
    hitBars.push({ barIndex: gIdx, x: bx, y: plotBottom - totalH, width: barW, height: totalH, centerX: cx, bar: b });
  }
  for (let i = 0; i < visibleBars.length; i += drawStep) {
    const endK = Math.min(visibleBars.length, i + drawStep);
    let volPeak = 0;
    let buySum = 0;
    let sellSum = 0;
    let totSum = 0;
    for (let k = i; k < endK; k += 1) {
      const b = visibleBars[k];
      if (b.volume > volPeak) volPeak = b.volume;
      buySum += b.buyVolume || 0;
      sellSum += b.sellVolume || 0;
      totSum += b.volume || 0;
    }
    const cx = xCenterOf(vp.start + Math.floor((i + endK - 1) / 2));
    const bx = cx - drawBarW / 2;
    const totalH = Math.max(1.5, plotBottom - volToY(volPeak));
    const askH = totSum > 0 ? totalH * (buySum / totSum) : 0;
    const bidH = totSum > 0 ? totalH * (sellSum / totSum) : 0;
    const neuH = Math.max(0, totalH - askH - bidH);
    let curY = plotBottom;
    if (askH > 0.5) {
      curY -= askH;
      askRects.push([bx, curY, drawBarW, askH]);
    }
    if (bidH > 0.5) {
      curY -= bidH;
      bidRects.push([bx, curY, drawBarW, bidH]);
    }
    if (neuH > 0.5) {
      curY -= neuH;
      neuRects.push([bx, curY, drawBarW, neuH]);
    }
  }

  if (askRects.length) {
    ctx.setFillStyle(c.profileAsk || c.up);
    for (const r of askRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
  }
  if (bidRects.length) {
    ctx.setFillStyle(c.profileBid || c.down);
    for (const r of bidRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
  }
  if (neuRects.length) {
    ctx.setFillStyle(c.volHistogram);
    for (const r of neuRects) ctx.fillRect(r[0], r[1], r[2], r[3]);
  }

  // MA5 & MA10 均量线
  const paintMaLine = (getter, color) => {
    if (visibleBars.length < 2) return;
    ctx.setStrokeStyle(color);
    ctx.setLineWidth(1.1);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < visibleBars.length; i += drawStep) {
      const idx = Math.min(visibleBars.length - 1, i);
      const v = getter(visibleBars[idx]);
      if (!Number.isFinite(v)) continue;
      const x = xCenterOf(vp.start + idx);
      const y = volToY(v);
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    if (started) ctx.stroke();
  };
  paintMaLine(b => b.volMa5, c.ma5Line || c.vwapLine);
  paintMaLine(b => b.volMa10, c.ma10Line || c.diagLine);
  ctx.restore();

  if (state.crosshair && Number.isFinite(state.crosshair.x)) {
    const hx = Math.max(plotLeft, Math.min(plotRight, Number(state.crosshair.x)));
    ctx.setStrokeStyle(c.crosshair);
    ctx.setLineWidth(0.75);
    ctx.setLineDash([3, 3]);
    drawLine(ctx, hx, plotTop, hx, plotBottom);
    ctx.setLineDash([]);
  }

  ctx.restore();
  return {
    plotRect,
    subchartMode: 'volume',
    valueRange: { min: 0, max: maxVal },
    barSlotW,
    barW,
    startIndex: vp.start,
    endIndex: vp.end,
    bars: hitBars,
    valueToY: volToY,
  };
}

// ============================================================================
// Web Base：分时 + 3S 基础大单球专属画布绘制器 paintOrderFlowTimelineBalls
// 100% 兼容 Web Canvas 27 条 Canvas 指令白名单（<18 KB）与桌面 HTML5 Canvas2D！
// - 基础版分时大单球视觉语法：红球 B（主动买大单）/ 绿球 S（主动卖大单）+ 同向聚簇 ×N + 异向零重叠避让
// - 三阶段零裁切引擎：Stage 1 同向同地板聚簇合并(×N) + Stage 2 分端克制半径 + Stage 3 4轮地板优先错位+异向B/S硬零重叠
// - 顶栏 1 行真矢量图标图例（Desktop/Landscape +0px 高度，Portrait 38px 零溢出）
// ============================================================================
function buildBallHitTester(hitBalls) {
  return (x, y) => {
    if (!hitBalls.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < hitBalls.length; i += 1) {
      const hb = hitBalls[i];
      const d = Math.hypot(x - hb.cx, y - hb.cy);
      const hitRad = Math.max(hb.r + 4, 11);
      if (d <= hitRad && d < bestDist) {
        bestDist = d;
        best = hb;
      }
    }
    return best;
  };
}

function resolveBallSlotSec(ball, slotFloat) {
  if (Number.isFinite(Number(ball?.secOfDay))) return Number(ball.secOfDay);
  const s = Math.max(0, Math.min(240, Number(slotFloat) || 0));
  return s <= 120 ? (9 * 3600 + 30 * 60 + s * 60) : (13 * 3600 + (s - 120) * 60);
}

function formatClusterTimeSpan(members) {
  if (!members || members.length === 0) return '';
  const first = String(members[0]?.ball?.time || '').slice(0, 5);
  const last = String(members[members.length - 1]?.ball?.time || '').slice(0, 5);
  if (!first) return String(members[0]?.ball?.time || '');
  if (!last || first === last) return String(members[0]?.ball?.time || first);
  return `${first}–${last}`;
}

function resolveTimelineBallArchetype(_ball, isBuy) {
  return isBuy ? 'b_drive' : 's_normal';
}

function paintTimelineVectorLegend(ctx, c, startX, rightBound, yCenter, mode) {
  const isDesktopMode = mode === 'desktop';
  const isPortraitMode = mode === 'portrait';
  const fz = isPortraitMode ? 7.5 : 8;
  const itemGap = isDesktopMode ? 10 : 7;
  const items = [
    { kind: 'b_drive', glyph: 'B', label: isDesktopMode ? '主动买大单' : '主买', col: c.textSecondary, bold: false },
    { kind: 's_normal', glyph: 'S', label: isDesktopMode ? '主动卖大单' : '主卖', col: c.textSecondary, bold: false },
  ];
  const placed = [];
  let curX = startX;
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    ctx.setFontSize(fz, it.bold);
    const lblW = ctx.measureText(it.label).width;
    const iconR = 3.6;
    const iconCx = curX + iconR;
    const textX = iconCx + iconR + 2.5;
    const endX = textX + lblW;
    if (endX > rightBound) break;
    placed.push({ ...it, iconCx, textX });
    curX = endX + itemGap;
  }
  if (!placed.length) return;
  for (let i = 0; i < placed.length; i += 1) {
    const it = placed[i];
    ctx.setFillStyle(it.kind === 'b_drive' ? c.ballBuyFill : (c.ballSellNormFill || c.ballSellFill));
    ctx.beginPath();
    ctx.arc(it.iconCx, yCenter, 3.4, 0, TWO_PI);
    ctx.fill();
  }
  ctx.setFillStyle(c.ballGlyph || '#FFFFFF');
  ctx.setFontSize(6.5, true);
  ctx.setTextAlign('center');
  ctx.setTextBaseline('middle');
  for (let i = 0; i < placed.length; i += 1) {
    ctx.fillText(placed[i].glyph, placed[i].iconCx, yCenter + 0.2);
  }
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  for (let i = 0; i < placed.length; i += 1) {
    const it = placed[i];
    ctx.setFontSize(fz, it.bold);
    ctx.setFillStyle(it.col);
    ctx.fillText(it.label, it.textX, yCenter);
  }
}

export function paintOrderFlowTimelineBalls(rawCtx, state = {}) {
  if (!rawCtx) return null;
  const width = Math.max(120, Number(state.width) || 375);
  const height = Math.max(160, Number(state.height) || 360);
  const dpr = Math.max(1, Number(state.dpr) || 1);
  const scale = Number.isFinite(state.scale) && state.scale > 0
    ? Number(state.scale)
    : (state.applyDprScale ? dpr : 1);
  const theme = state.theme === 'dark' ? 'dark' : 'light';
  const colorScheme = state.colorScheme === 'ashare' ? 'ashare' : 'book';
  const c = getOrderFlowPalette(theme, colorScheme);
  const ctx = adaptContext(rawCtx, scale, { supportsBoldFont: state.supportsBoldFont });

  const layers = {
    sessionProfile: true,
    splitSvp: true,
    valueArea: true,
    vwap: true,
    grid: true,
    bigOrderBubbles: true,
    signals: true,
    trendColoring: true,
    orderBook: true,
    pctAxis: false,
    ...(state.layers || {}),
  };

  const result = state.result;
  const rawTimelineBars = Array.isArray(result?.timelineBars) && result.timelineBars.length
    ? result.timelineBars
    : (Array.isArray(result?.bars) ? result.bars : []);
  const activeBars = rawTimelineBars.filter(b => b && !b.isFuture);
  const balls = Array.isArray(result?.timelineBalls)
    ? result.timelineBalls
    : (Array.isArray(result?.bigOrderBalls) ? result.bigOrderBalls : []);
  const turns = Array.isArray(result?.timelineTurns) ? result.timelineTurns : [];

  const isDesktop = width >= 640 && state.compact !== true;
  const isPortrait = width < 480;
  const { svpW, axisW, orderBookW, showPctAxis, preClose } = resolveRightLayoutMetrics(
    { ...state, chartMode: 'timeline_balls', layers },
    width,
    isDesktop,
    result,
    activeBars,
  );
  const pad = {
    left: state.padding?.left ?? (isDesktop ? 8 : 4),
    right: axisW,
    // Web Base：Desktop & Landscape +0px 零增高(24px)，Portrait <480px 为 38px 放 2 行统计+矢量图例
    top: state.padding?.top ?? (isPortrait ? 38 : 24),
    bottom: state.padding?.bottom ?? 22,
  };

  const plotLeft = pad.left;
  const plotRight = Math.max(plotLeft + 44, width - axisW - orderBookW);
  const footprintRight = Math.max(plotLeft + 36, plotRight - svpW);
  const footprintW = footprintRight - plotLeft;
  const plotTop = pad.top;
  const plotBottom = Math.max(plotTop + 44, height - pad.bottom);
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;
  const orderBookLeft = plotRight + axisW;
  const plotRect = {
    left: plotLeft,
    right: plotRight,
    footprintRight,
    svpW,
    axisW,
    orderBookLeft,
    orderBookW,
    top: plotTop,
    bottom: plotBottom,
    width: plotW,
    footprintW,
    height: plotH,
  };

  ctx.save();
  ctx.setFillStyle(c.surface);
  ctx.fillRect(0, 0, width, height);

  if (!result || !result.ok || activeBars.length === 0) {
    ctx.setFillStyle(c.textSecondary);
    ctx.setFontSize(12);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText('暂无当日分笔数据，无法构建分时大单球视图', width / 2, height / 2);
    ctx.restore();
    return {
      plotRect,
      priceRange: { min: 0, max: 0 },
      lod: 'empty',
      chartMode: 'timeline_balls',
      tickSize: 0.01,
      bars: [],
      balls: [],
      bubbles: [],
      sweeps: [],
      signals: [],
      zones: [],
      priceToY: () => plotTop + plotH / 2,
      yToPrice: () => 0,
      hitTestCell: () => null,
      hitTestBubble: () => null,
      hitTestBall: () => null,
      hitTestSweep: () => null,
      hitTest: () => ({ kind: 'empty', barIndex: -1, ball: null, price: 0 }),
    };
  }

  const tickSize = result.meta?.tickSize || 0.01;
  const priceStep = result.meta?.priceStep || tickSize;
  const activeProfile = result.sessionProfile || result.mergedProfile || null;

  // 价格范围涵盖分时曲线 + 大单球 + 昨收基准（防边界裁球）
  let minP = Infinity;
  let maxP = -Infinity;
  for (let i = 0; i < activeBars.length; i += 1) {
    const b = activeBars[i];
    if (b.low < minP) minP = b.low;
    if (b.high > maxP) maxP = b.high;
    if (Number.isFinite(b.vwap)) {
      if (b.vwap < minP) minP = b.vwap;
      if (b.vwap > maxP) maxP = b.vwap;
    }
  }
  for (let i = 0; i < balls.length; i += 1) {
    const p = balls[i].price;
    if (p < minP) minP = p;
    if (p > maxP) maxP = p;
  }
  if (Number.isFinite(preClose) && preClose > 0 && Math.abs(preClose - (minP + maxP) / 2) / Math.max(tickSize, maxP - minP) <= 1.8) {
    if (preClose < minP) minP = preClose;
    if (preClose > maxP) maxP = preClose;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP)) { minP = 0; maxP = 1; }
  const rawSpan = Math.max(tickSize * 6, maxP - minP);
  const pricePad = Math.max(tickSize * 2, rawSpan * 0.08);
  const minPrice = minP - pricePad;
  const maxPrice = maxP + pricePad;
  const priceSpan = Math.max(tickSize, maxPrice - minPrice);

  const innerTop = plotTop + 14;
  const innerBottom = Math.max(innerTop + 28, plotBottom - 14);
  const innerH = innerBottom - innerTop;
  const priceToY = p => innerBottom - ((p - minPrice) / priceSpan) * innerH;
  const yToPrice = y => minPrice + ((innerBottom - y) / innerH) * priceSpan;
  const xOfSlot = s => plotLeft + (Math.max(0, Math.min(240, Number(s) || 0)) / 240) * footprintW;

  const placedPills = [];
  if (Array.isArray(state.reservedOverlayRects)) {
    for (const rr of state.reservedOverlayRects) {
      if (!rr) continue;
      const rx = Number(rr.x ?? rr.left);
      const ry = Number(rr.y ?? rr.top);
      const rw = Number(rr.w ?? rr.width);
      const rh = Number(rr.h ?? rr.height);
      if (Number.isFinite(rx) && Number.isFinite(ry) && Number.isFinite(rw) && Number.isFinite(rh) && rw > 0 && rh > 0) {
        placedPills.push({ x: rx, y: ry, w: rw, h: rh, reserved: true });
      }
    }
  }
  const boxesOverlap = (list, x, y, w, h) => list.some(p => !(x + w + 2 < p.x || p.x + p.w + 2 < x || y + h + 2 < p.y || p.y + p.h + 2 < y));

  const turnByBallId = new Map();
  const turnByBallIdx = new Map();

  // 1) 顶部统计栏 + 内嵌 1 行真矢量图标图例（Desktop/Landscape +0px，Portrait 38px 零溢出）
  let buyCnt = 0;
  let sellCnt = 0;
  let buyAmt = 0;
  let sellAmt = 0;
  let absorbCnt = 0;
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    const isBuy = b.side === 'buy' || b.side === 1 || b.sideCode === 1;
    if (isBuy) { buyCnt += 1; buyAmt += b.amountCny || 0; }
    else {
      sellCnt += 1;
      sellAmt += b.amountCny || 0;
      const linked = turnByBallId.get(b.id) || turnByBallIdx.get(i) || null;
      
    }
  }
  ctx.setTextAlign('left');
  ctx.setTextBaseline('middle');
  const headerRightBound = width - 4;
  if (isPortrait) {
    let hX = plotLeft + 2;
    const titleStr = '分时大单球';
    ctx.setFontSize(8.5, true);
    ctx.setFillStyle(c.textPrimary);
    ctx.fillText(titleStr, hX, 10);
    hX += ctx.measureText(titleStr).width + 7;
    const bStat = `买B ${buyCnt}(${formatCnyWan(buyAmt)})`;
    ctx.setFontSize(8, true);
    ctx.setFillStyle(c.up);
    if (hX + ctx.measureText(bStat).width < headerRightBound) {
      ctx.fillText(bStat, hX, 10);
      hX += ctx.measureText(bStat).width + 6;
    }
    const sStat = `卖S ${sellCnt}(${formatCnyWan(sellAmt)})`;
    ctx.setFillStyle(c.down);
    if (hX + ctx.measureText(sStat).width < headerRightBound) {
      ctx.fillText(sStat, hX, 10);
      hX += ctx.measureText(sStat).width + 6;
    }
    ctx.setStrokeStyle(c.grid);
    ctx.setLineWidth(0.5);
    drawLine(ctx, plotLeft, 19.5, headerRightBound, 19.5);
    paintTimelineVectorLegend(ctx, c, plotLeft + 2, headerRightBound, 28.5, 'portrait');
  } else {
    const legendMode = width >= 960 ? 'desktop' : 'medium';
    let hX = plotLeft + 2;
    if (legendMode === 'desktop') {
      const titleStr = '分时球 ·';
      ctx.setFontSize(9, true);
      ctx.setFillStyle(c.textPrimary);
      ctx.fillText(titleStr, hX, 11);
      hX += ctx.measureText(titleStr).width + 5;
    }
    ctx.setFontSize(8.5, true);
    const bStat = `买B ${buyCnt}(${formatCnyWan(buyAmt)})`;
    ctx.setFillStyle(c.up);
    ctx.fillText(bStat, hX, 11);
    hX += ctx.measureText(bStat).width + 7;
    const sStat = `卖S ${sellCnt}(${formatCnyWan(sellAmt)})`;
    ctx.setFillStyle(c.down);
    if (hX + ctx.measureText(sStat).width < headerRightBound) {
      ctx.fillText(sStat, hX, 11);
      hX += ctx.measureText(sStat).width + (legendMode === 'desktop' ? 12 : 8);
    }
    if (hX + 48 < headerRightBound) {
      paintTimelineVectorLegend(ctx, c, hX, headerRightBound, 11, legendMode);
    }
  }

  // 2) 水平网格 + 右侧价格/涨跌幅双标尺 Y 轴 + 边框
  const lastBar = activeBars[activeBars.length - 1];
  const latestPriceY = Math.max(plotTop + 8, Math.min(plotBottom - 8, priceToY(lastBar.close)));
  const gridSteps = Math.max(4, Math.min(6, Math.floor(innerH / 40)));
  const gridTicks = [];
  for (let g = 0; g <= gridSteps; g += 1) {
    const p = minPrice + (priceSpan * g) / gridSteps;
    gridTicks.push({ p, y: priceToY(p) });
  }
  if (layers.grid) {
    ctx.setStrokeStyle(c.grid);
    ctx.setLineWidth(0.6);
    ctx.beginPath();
    for (const gt of gridTicks) {
      ctx.moveTo(plotLeft, gt.y);
      ctx.lineTo(plotRight, gt.y);
    }
    ctx.stroke();
  }
  ctx.setFontSize(isDesktop ? 9 : 8.5);
  ctx.setTextBaseline('middle');
  const visibleTicks = gridTicks.filter(gt => Math.abs(latestPriceY - gt.y) >= 16);
  ctx.setFillStyle(c.axisText);
  ctx.setTextAlign('left');
  for (const gt of visibleTicks) {
    ctx.fillText(formatOrderFlowPrice(gt.p, tickSize), plotRight + 4, gt.y);
  }
  if (showPctAxis && preClose > 0 && visibleTicks.length) {
    ctx.setFontSize(isDesktop ? 8 : 7.5);
    ctx.setTextAlign('right');
    const pctX = plotRight + axisW - 3;
    for (const gt of visibleTicks) {
      const pctText = formatPctFromPreClose(gt.p, preClose);
      if (!pctText) continue;
      ctx.setFillStyle(gt.p > preClose + 1e-6 ? c.up : gt.p < preClose - 1e-6 ? c.down : c.axisText);
      ctx.fillText(pctText, pctX, gt.y);
    }
  }
  ctx.setStrokeStyle(c.border);
  ctx.setLineWidth(0.8);
  ctx.beginPath();
  ctx.moveTo(plotLeft, plotTop);
  ctx.lineTo(plotRight, plotTop);
  ctx.moveTo(plotLeft, plotBottom);
  ctx.lineTo(plotRight, plotBottom);
  ctx.moveTo(plotRight, plotTop);
  ctx.lineTo(plotRight, plotBottom);
  ctx.stroke();
  if (svpW > 0) {
    ctx.setStrokeStyle(c.grid);
    ctx.setLineWidth(0.6);
    drawLine(ctx, footprintRight, plotTop, footprintRight, plotBottom);
  }

  // 主绘图区裁剪
  ctx.save();
  ctx.beginPath();
  ctx.rect(plotLeft, plotTop, plotW, plotH);
  ctx.clip();

  // 3) 午休竖直虚线 (slot 120) + 昨收基准虚线 + 价值区背景
  const xLunch = xOfSlot(120);
  ctx.setStrokeStyle(c.sessionDivider || c.border);
  ctx.setLineWidth(0.8);
  ctx.setLineDash([3, 3]);
  drawLine(ctx, xLunch, plotTop, xLunch, plotBottom);
  if (Number.isFinite(preClose) && preClose >= minPrice && preClose <= maxPrice) {
    const yPre = priceToY(preClose);
    ctx.setStrokeStyle(c.textMuted);
    ctx.setLineWidth(0.7);
    ctx.setLineDash([4, 4]);
    drawLine(ctx, plotLeft, yPre, footprintRight, yPre);
  }
  ctx.setLineDash([]);

  if (layers.valueArea && activeProfile) {
    const yVah = priceToY(activeProfile.vah);
    const yVal = priceToY(activeProfile.val);
    const topY = Math.max(plotTop, yVah);
    const botY = Math.min(plotBottom, yVal);
    if (botY > topY) {
      ctx.setFillStyle(c.vaFill);
      ctx.fillRect(plotLeft, topY, footprintW, botY - topY);
    }
  }

  // 4) 宽体日内买卖拆分 SVP + VAH/POC/VAL 全宽线与标签 + 70% 价值区支架
  if (activeProfile) {
    paintSplitVolumeProfileAndVaLines(ctx, {
      c,
      activeProfile,
      layers,
      svpW,
      plotLeft,
      plotRight,
      footprintRight,
      plotTop,
      plotBottom,
      priceToY,
      minPrice,
      maxPrice,
      priceStep,
      rowH: 3.5,
      tickSize,
      isMultiDay: false,
      sessionCount: 1,
      svpScope: 'latest_day',
      isTimelineBalls: true,
      isDesktop,
    });
  }

  // 5) 金色日内 VWAP 曲线（Canvas 模式下平滑抽稀降体积至 <15KB）
  const vwapStepX = false ? Math.max(6.0, footprintW / 44) : 0;
  const priceStepX = false ? Math.max(3.6, footprintW / 85) : 0;
  if (layers.vwap && activeBars.length >= 2) {
    ctx.setStrokeStyle(c.vwapLine);
    ctx.setLineWidth(1.25);
    ctx.beginPath();
    let lastVx = -1e9;
    let lastVy = -1e9;
    let started = false;
    for (let i = 0; i < activeBars.length; i += 1) {
      const b = activeBars[i];
      if (!Number.isFinite(b.vwap)) continue;
      const vx = xOfSlot(b.slotIndex ?? i);
      const vy = priceToY(b.vwap);
      if (!started) {
        ctx.moveTo(vx, vy);
        started = true;
        lastVx = vx;
        lastVy = vy;
      } else if (i === activeBars.length - 1 || !vwapStepX || Math.abs(vx - lastVx) >= vwapStepX || Math.abs(vy - lastVy) >= 1.8) {
        ctx.lineTo(vx, vy);
        lastVx = vx;
        lastVy = vy;
      }
    }
    if (started) ctx.stroke();
  }

  // 6) 3-batch 因果趋势段变色 1m 分时折线
  const bullSegs = [];
  const bearSegs = [];
  const neutralSegs = [];
  const hitBars = [];
  const useRegime = layers.trendColoring !== false;

  let prevX = xOfSlot(activeBars[0].slotIndex ?? 0);
  let prevY = priceToY(activeBars[0].close);
  for (let i = 0; i < activeBars.length; i += 1) {
    const b = activeBars[i];
    const slot = b.slotIndex ?? i;
    const cx = xOfSlot(slot);
    const cy = priceToY(b.close);
    hitBars.push({
      barIndex: slot,
      slotLeft: cx - Math.max(1, footprintW / 480),
      slotRight: cx + Math.max(1, footprintW / 480),
      centerX: cx,
      x: cx - 1,
      y: priceToY(b.high),
      width: 2,
      height: Math.max(4, priceToY(b.low) - priceToY(b.high)),
      bar: b,
    });
    if (i > 0) {
      const isLast = i === activeBars.length - 1;
      const regChanged = (b.trendRegime || 'neutral') !== (activeBars[i - 1].trendRegime || 'neutral');
      if (!priceStepX || isLast || regChanged || Math.abs(cx - prevX) >= priceStepX || Math.abs(cy - prevY) >= 1.6) {
        const seg = [prevX, prevY, cx, cy];
        const reg = useRegime ? (b.trendRegime || 'neutral') : 'neutral';
        if (reg === 'bull_trend') bullSegs.push(seg);
        else if (reg === 'bear_trend') bearSegs.push(seg);
        else neutralSegs.push(seg);
        prevX = cx;
        prevY = cy;
      }
    }
  }
  const curveLw = isDesktop ? 1.8 : 1.5;
  const paintBatchSegs = (segs, color) => {
    if (!segs.length) return;
    ctx.setStrokeStyle(color);
    ctx.setLineWidth(curveLw);
    ctx.setLineCap('round');
    ctx.setLineJoin('round');
    ctx.beginPath();
    let endX = -1e9;
    let endY = -1e9;
    for (let k = 0; k < segs.length; k += 1) {
      const s = segs[k];
      if (k === 0 || Math.abs(s[0] - endX) > 0.05 || Math.abs(s[1] - endY) > 0.05) {
        ctx.moveTo(s[0], s[1]);
      }
      ctx.lineTo(s[2], s[3]);
      endX = s[2];
      endY = s[3];
    }
    ctx.stroke();
  };
  paintBatchSegs(neutralSegs, c.trendNeutralLine || c.neutral);
  paintBatchSegs(bearSegs, c.trendBearLine || c.down);
  paintBatchSegs(bullSegs, c.trendBullLine || c.up);

  // 7) Web Base 三阶段零裁切聚簇与大单球渲染引擎（纯视觉派生 displayNodes，绝不篡改 result.timelineBalls）
  const hitBalls = [];
  const ballBoxes = [];
  const ballNodeById = new Map();
  const ballNodeByIdx = new Map();

  if (layers.bigOrderBubbles !== false && balls.length > 0) {
    // Stage 1：视口自适应同向邻近微聚簇合并（严禁 B/S 跨方向合并）
    const mergeXpx = isPortrait ? 9 : (width < 900 ? 8 : 10);
    const mergeYpx = isPortrait ? 13 : (width < 900 ? 11 : 12);
    const maxClusterSpanSec = 240;

    const rawItems = balls.map((b, origIdx) => {
      const isBuy = b.side === 'buy' || b.side === 1 || b.sideCode === 1;
      const slotFloat = Number.isFinite(Number(b.slotFloat)) ? Number(b.slotFloat) : (Number(b.minuteIdx ?? b.slotIndex) || 0);
      const secOfDay = resolveBallSlotSec(b, slotFloat);
      const x0 = xOfSlot(slotFloat);
      const y0 = Math.max(plotTop + 4, Math.min(plotBottom - 4, priceToY(b.price)));
      const linkedTurn = turnByBallId.get(b.id) || turnByBallIdx.get(origIdx) || null;
      const archetype = resolveTimelineBallArchetype(b, isBuy, linkedTurn);
      const isConfirm = false;
      const floorP = Number.isFinite(Number(b.low)) ? Number(b.low) : Number(b.price);
      const ceilP = Number.isFinite(Number(b.high)) ? Number(b.high) : Number(b.price);
      return {
        ball: b,
        origIdx,
        isBuy,
        archetype,
        isConfirm,
        hasTurn: Boolean(linkedTurn),
        slotFloat,
        secOfDay,
        x0,
        y0,
        amountCny: Math.max(0, Number(b.amountCny) || 0),
        volumeHands: Math.max(0, Number(b.volumeHands) || 0),
        sizeWeight: Math.max(0, Math.min(1, Number(b.sizeWeight) || 0)),
        price: Number(b.price) || 0,
        floorPrice: floorP,
        ceilPrice: ceilP,
      };
    });
    rawItems.sort((a, b) => (a.slotFloat - b.slotFloat) || (a.origIdx - b.origIdx));

    const archRank = arch => (
      1
    );
    const clusters = [];
    for (let i = 0; i < rawItems.length; i += 1) {
      const it = rawItems[i];
      let target = null;
      let bestDist = Infinity;
      for (let ci = clusters.length - 1; ci >= 0; ci -= 1) {
        const cl = clusters[ci];
        if (it.secOfDay - cl.firstSec > maxClusterSpanSec) continue;
        if (cl.isBuy !== it.isBuy) continue;
        const dx = Math.abs(it.x0 - cl.x0);
        const dy = Math.abs(it.y0 - cl.y0);
        if (dx <= mergeXpx && dy <= mergeYpx) {
          const d = dx + dy;
          if (d < bestDist) {
            bestDist = d;
            target = cl;
          }
        }
      }
      if (!target) {
        const w0 = Math.max(1, it.amountCny);
        clusters.push({
          isBuy: it.isBuy,
          archetype: it.archetype,
          isConfirm: it.isConfirm,
          hasTurn: it.hasTurn,
          firstSec: it.secOfDay,
          lastSec: it.secOfDay,
          weightSum: w0,
          x0: it.x0,
          y0: it.y0,
          weightedPrice: it.price,
          minX0: it.x0,
          maxX0: it.x0,
          floorPrice: it.floorPrice,
          ceilPrice: it.ceilPrice,
          clusterTotalAmount: it.amountCny,
          clusterTotalVolHands: it.volumeHands,
          maxSizeWeight: it.sizeWeight,
          primaryItem: it,
          members: [it],
        });
      } else {
        const wAdd = Math.max(1, it.amountCny);
        const nextW = target.weightSum + wAdd;
        target.x0 = (target.x0 * target.weightSum + it.x0 * wAdd) / nextW;
        target.y0 = (target.y0 * target.weightSum + it.y0 * wAdd) / nextW;
        target.weightedPrice = (target.weightedPrice * target.weightSum + it.price * wAdd) / nextW;
        target.weightSum = nextW;
        target.lastSec = Math.max(target.lastSec, it.secOfDay);
        target.minX0 = Math.min(target.minX0, it.x0);
        target.maxX0 = Math.max(target.maxX0, it.x0);
        target.floorPrice = Math.min(target.floorPrice, it.floorPrice);
        target.ceilPrice = Math.max(target.ceilPrice, it.ceilPrice);
        target.clusterTotalAmount += it.amountCny;
        target.clusterTotalVolHands += it.volumeHands;
        target.maxSizeWeight = Math.max(target.maxSizeWeight, it.sizeWeight);
        target.isConfirm = target.isConfirm || it.isConfirm;
        target.hasTurn = target.hasTurn || it.hasTurn;
        if (archRank(it.archetype) > archRank(target.archetype)) {
          target.archetype = it.archetype;
          target.primaryItem = it;
        } else if (archRank(it.archetype) === archRank(target.archetype) && it.amountCny > target.primaryItem.amountCny) {
          target.primaryItem = it;
        }
        target.members.push(it);
      }
    }

    // Stage 2：分端克制半径边界（Portrait 4.8–9.5px / Landscape 5.5–11.0px / Desktop 6.5–14.0px）
    const rBase = width >= 900 ? 6.5 : (width >= 520 ? 5.5 : 4.8);
    const rScale = width >= 900 ? 7.5 : (width >= 520 ? 5.5 : 4.7);
    const rMax = width >= 900 ? 14.0 : (width >= 520 ? 11.0 : 9.5);

    const nodes = clusters.map(cl => {
      const clusterCount = cl.members.length;
      const effSw = Math.min(1, cl.maxSizeWeight + (clusterCount >= 2 ? Math.min(0.22, 0.10 * Math.log2(clusterCount)) : 0));
      const r = Math.max(rBase, Math.min(rMax, rBase + rScale * Math.sqrt(effSw)));
      const effR = r + (
        false
          ? 3.2
          : false ? 2.0 : 0.8
      );
      const primary = cl.primaryItem.ball;
      const displayBall = {
        ...primary,
        archetype: cl.archetype,
        
        
        
        isConfirmBuy: cl.isConfirm,
        amountCny: clusterCount >= 2 ? cl.clusterTotalAmount : primary.amountCny,
        volumeHands: clusterCount >= 2 ? cl.clusterTotalVolHands : primary.volumeHands,
        price: clusterCount >= 2 ? cl.weightedPrice : primary.price,

        clusterCount,
        clusterTotalAmount: cl.clusterTotalAmount,
        clusterBalls: cl.members.map(m => m.ball),
        timeSpanText: formatClusterTimeSpan(cl.members),
      };
      return {
        ball: displayBall,
        members: cl.members,
        isBuy: cl.isBuy,
        archetype: cl.archetype,
        isConfirm: cl.isConfirm,
        hasTurn: cl.hasTurn,
        clusterCount,
        clusterTotalAmount: cl.clusterTotalAmount,
        floorPrice: cl.floorPrice,
        ceilPrice: cl.ceilPrice,
        xSpanW: Math.max(0, cl.maxX0 - cl.minX0),
        x0: cl.x0,
        y0: cl.y0,
        cx: cl.x0,
        cy: cl.y0,
        r,
        effR,
      };
    });

    // Stage 3：4 轮“价格地板优先水平错位 + 异向 B/S 硬零重叠”求解器
    const nodePriority = () => 0;
    nodes.sort((a, b) => (nodePriority(b) - nodePriority(a)) || (b.clusterTotalAmount - a.clusterTotalAmount));

    const maxDx = isDesktop ? 16 : 12;
    const maxDy = isDesktop ? 22 : 18;
    const clampToPlot = n => {
      const minX = plotLeft + n.effR + 2;
      const maxX = Math.max(minX, footprintRight - n.effR - 2);
      const minY = plotTop + n.effR + 3;
      const maxY = Math.max(minY, plotBottom - n.effR - 5);
      n.cx = Math.max(minX, Math.min(maxX, n.cx));
      n.cy = Math.max(minY, Math.min(maxY, n.cy));
    };

    const placed = [];
    for (let i = 0; i < nodes.length; i += 1) {
      const cur = nodes[i];
      clampToPlot(cur);
      for (let pass = 0; pass < 4; pass += 1) {
        for (let j = 0; j < placed.length; j += 1) {
          const other = placed[j];
          const dx = cur.cx - other.cx;
          const dy = cur.cy - other.cy;
          const dist = Math.hypot(dx, dy);
          const oppSide = cur.isBuy !== other.isBuy;
          const minDist = oppSide ? (cur.effR + other.effR + 2.0) : ((cur.effR + other.effR) * 1.03);
          if (dist < minDist) {
            const push = minDist - dist + 0.5;
            let nx;
            let ny;
            if (dist > 0.1) {
              nx = dx / dist;
              ny = dy / dist;
            } else if (oppSide && Math.abs(cur.x0 - other.x0) < 4) {
              nx = cur.isBuy ? 0.86 : -0.86;
              ny = cur.isBuy ? -0.51 : 0.51;
            } else {
              nx = (i % 2 === 0) ? 0.8 : -0.8;
              ny = cur.isBuy ? -0.6 : 0.6;
            }
            const sameFloor = Math.abs(cur.y0 - other.y0) < 6;
            const verticalBurst = Math.abs(cur.x0 - other.x0) < 5 && Math.abs(cur.y0 - other.y0) >= 6;
            const wX = sameFloor ? 0.76 : verticalBurst ? 0.56 : 0.50;
            const wY = sameFloor ? 0.24 : verticalBurst ? 0.44 : 0.50;
            const wx = nx * wX;
            const wy = ny * wY;
            const wn = Math.hypot(wx, wy) || 1;
            const candX = cur.cx + (wx / wn) * push;
            const candY = cur.cy + (wy / wn) * push;
            cur.cx = Math.max(cur.x0 - maxDx, Math.min(cur.x0 + maxDx, candX));
            cur.cy = Math.max(cur.y0 - maxDy, Math.min(cur.y0 + maxDy, candY));
            clampToPlot(cur);
          }
        }
      }
      placed.push(cur);
    }

    // 异向 B/S 绝对零重叠硬安全兜底（数学上彻底消灭任何“BS”双字母粘连！）
    for (let sp = 0; sp < 6; sp += 1) {
      let movedAny = false;
      for (let i = 0; i < placed.length; i += 1) {
        const a = placed[i];
        for (let j = i + 1; j < placed.length; j += 1) {
          const b = placed[j];
          if (a.isBuy === b.isBuy) continue;
          const req = a.effR + b.effR + 2.0;
          const dx = b.cx - a.cx;
          const dy = b.cy - a.cy;
          const dist = Math.hypot(dx, dy);
          if (dist < req) {
            const need = req - dist + 0.35;
            let nx = dist > 0.05 ? (dx / dist) : (b.isBuy ? 0.88 : -0.88);
            let ny = dist > 0.05 ? (dy / dist) : (b.isBuy ? -0.47 : 0.47);
            const prevBx = b.cx;
            const prevBy = b.cy;
            b.cx += nx * need;
            b.cy += ny * need;
            clampToPlot(b);
            const actualMoved = Math.hypot(b.cx - prevBx, b.cy - prevBy);
            if (actualMoved < need - 0.2) {
              const rem = need - actualMoved;
              a.cx -= nx * rem;
              a.cy -= ny * rem;
              clampToPlot(a);
            }
            movedAny = true;
          }
        }
      }
      if (!movedAny) break;
    }

    // Layer 1：真实价位锚点引线（偏移 > 4px 时 1 次 stroke 合批）
    const tethers = placed.filter(n => Math.hypot(n.cx - n.x0, n.cy - n.y0) > 4.0);
    if (tethers.length) {
      ctx.setStrokeStyle(c.textMuted);
      ctx.setLineWidth(0.8);
      ctx.beginPath();
      for (let i = 0; i < tethers.length; i += 1) {
        const n = tethers[i];
        ctx.moveTo(n.x0, n.y0);
        ctx.lineTo(n.cx, n.cy);
      }
      ctx.stroke();
      ctx.setFillStyle(c.textSecondary);
      for (let i = 0; i < tethers.length; i += 1) {
        ctx.fillRect(tethers[i].x0 - 1, tethers[i].y0 - 1, 2, 2);
      }
    }

    // Layer 3：基础版主买 B / 主卖 S 实心球芯合批
    const drawOrder = placed.slice().sort((a, b) => a.clusterTotalAmount - b.clusterTotalAmount);
    const sNormalDraw = drawOrder.filter(n => !n.isBuy);
    const bDriveDraw = drawOrder.filter(n => n.isBuy);

    drawBatchedCircles(ctx, sNormalDraw, {
      fillStyle: c.ballSellNormFill || c.ballSellFill,
      strokeStyle: c.ballSellStroke || '#7AF0CA',
      lineWidth: 1.1,
    });
    drawBatchedCircles(ctx, bDriveDraw, {
      fillStyle: c.ballBuyFill || 'rgba(235, 56, 74, 0.84)',
      strokeStyle: c.ballBuyStroke || '#FF9EA8',
      lineWidth: 1.2,
    });

    // Layer 5：置顶居中加粗白字 'B' / 'S'（按字号分组减少 Canvas fz 切换）
    const glyphGroups = new Map();
    for (let i = 0; i < drawOrder.length; i += 1) {
      const n = drawOrder[i];
      const fz = Math.max(8, Math.min(12.5, Math.round(n.r * 1.08)));
      let gList = glyphGroups.get(fz);
      if (!gList) { gList = []; glyphGroups.set(fz, gList); }
      gList.push(n);

      const hb = {
        ball: n.ball,
        cx: n.cx,
        cy: n.cy,
        x0: n.x0,
        y0: n.y0,
        r: n.r,
        effR: n.effR,
        archetype: n.archetype,
        clusterCount: n.clusterCount,
        clusterTotalAmount: n.clusterTotalAmount,
        clusterBalls: n.ball.clusterBalls,
      };
      hitBalls.push(hb);
      ballBoxes.push({ x: n.cx - n.effR - 1, y: n.cy - n.effR - 1, w: n.effR * 2 + 2, h: n.effR * 2 + 2 });
      for (let mi = 0; mi < n.members.length; mi += 1) {
        const mem = n.members[mi];
        if (mem.ball?.id != null) ballNodeById.set(mem.ball.id, hb);
        ballNodeByIdx.set(mem.origIdx, hb);
      }
    }
    ctx.setFillStyle(c.ballGlyph || '#FFFFFF');
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    for (const [fz, list] of glyphGroups.entries()) {
      ctx.setFontSize(fz, true);
      for (let i = 0; i < list.length; i += 1) {
        const n = list[i];
        ctx.fillText(n.isBuy ? 'B' : 'S', n.cx, n.cy + 0.3);
      }
    }

    // Layer 6：聚簇计数微标 ×N（仅 clusterCount >= 2）
    const clusterNodes = drawOrder.filter(n => n.clusterCount >= 2);
    if (clusterNodes.length) {
      ctx.setFontSize(7, true);
      ctx.setTextAlign('center');
      ctx.setTextBaseline('middle');
      for (let i = 0; i < clusterNodes.length; i += 1) {
        const n = clusterNodes[i];
        const tag = `×${n.clusterCount}`;
        const bw = n.clusterCount >= 10 ? 15 : 13;
        const bh = 9.5;
        const bx = Math.max(plotLeft + 1, Math.min(footprintRight - bw - 1, n.cx + n.r * 0.68 - bw * 0.5));
        const by = Math.max(plotTop + 1, Math.min(plotBottom - bh - 1, n.cy - n.r * 0.68 - bh * 0.5));
        const borderCol = n.isBuy ? (c.ballBuyStroke || c.up) : (c.ballSellStroke || c.down);
        if (false) {
          ctx.setFillStyle(c.clusterBadgeBg || c.surface);
          ctx.fillRect(bx, by, bw, bh);
          ctx.setStrokeStyle(borderCol);
          ctx.setLineWidth(0.9);
          ctx.strokeRect(bx, by, bw, bh);
        } else {
          drawRoundedRect(ctx, bx, by, bw, bh, 3, c.clusterBadgeBg || c.surface, borderCol, 0.9);
        }
        ctx.setFillStyle(c.textPrimary);
        ctx.fillText(tag, bx + bw / 2, by + bh / 2 + 0.2);
      }
    }
  }

  const hitSignals = [];

  ctx.restore(); // 结束主绘图区裁剪

  // 9) 绝对零碰撞 5 刻度午休合并 X 轴（09:30 | 10:30 | 11:30/13:00 | 14:00 | 15:00）
  ctx.setFontSize(8.5, false);
  ctx.setFillStyle(c.axisText);
  ctx.setTextBaseline('middle');
  const yAxisX = plotBottom + 11;
  ctx.setTextAlign('left');
  ctx.fillText('09:30', plotLeft, yAxisX);
  ctx.setTextAlign('center');
  ctx.fillText('10:30', xOfSlot(60), yAxisX);
  ctx.fillText('11:30/13:00', xOfSlot(120), yAxisX);
  ctx.fillText('14:00', xOfSlot(180), yAxisX);
  ctx.setTextAlign('right');
  ctx.fillText('15:00', footprintRight, yAxisX);

  // 10) 最新价右侧高亮标签
  const axisPillW = Math.max(44, axisW - 4);
  const pText = formatOrderFlowPrice(lastBar.close, tickSize);
  const pctText = showPctAxis && preClose > 0 ? formatPctFromPreClose(lastBar.close, preClose) : '';
  const latestTxt = pctText ? `${pText} ${pctText}` : pText;
  drawRoundedRect(ctx, plotRight + 2, latestPriceY - 8, axisPillW, 16, 2, c.latestPriceBg, null);
  ctx.setFillStyle(c.latestPriceFg);
  ctx.setFontSize(pctText ? 8 : (isDesktop ? 9.5 : 8.5), true);
  ctx.setTextAlign('center');
  ctx.setTextBaseline('middle');
  ctx.fillText(latestTxt, plotRight + axisW / 2, latestPriceY);

  // 11) 交互十字光标
  if (!state.skipOverlay && state.crosshair && Number.isFinite(state.crosshair.x) && Number.isFinite(state.crosshair.y)) {
    const hx = Math.max(plotLeft, Math.min(footprintRight, Number(state.crosshair.x)));
    const hy = Math.max(plotTop, Math.min(plotBottom, Number(state.crosshair.y)));
    ctx.setStrokeStyle(c.crosshair);
    ctx.setLineWidth(0.75);
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, plotTop);
    ctx.lineTo(hx, plotBottom);
    ctx.moveTo(plotLeft, hy);
    ctx.lineTo(plotRight, hy);
    ctx.stroke();
    ctx.setLineDash([]);
    const hpText = formatOrderFlowPrice(yToPrice(hy), tickSize);
    drawRoundedRect(ctx, plotRight + 2, hy - 8, axisPillW, 16, 2, c.crosshairPillBg, null);
    ctx.setFillStyle(c.crosshairPillFg);
    ctx.setFontSize(isDesktop ? 9 : 8.5);
    ctx.setTextAlign('center');
    ctx.setTextBaseline('middle');
    ctx.fillText(hpText, plotRight + axisW / 2, hy);
  }

  ctx.restore();

  const hitTestBall = buildBallHitTester(hitBalls);
  const hitTest = (x, y) => {
    const bHit = hitTestBall(x, y);
    if (bHit) {
      return {
        kind: 'ball',
        ball: bHit.ball,
        bubble: bHit.ball,
        barIndex: bHit.ball.minuteIdx ?? bHit.ball.slotIndex ?? 0,
        price: bHit.ball.price,
        cell: null,
        sweep: null,
      };
    }
    for (let i = hitSignals.length - 1; i >= 0; i -= 1) {
      const s = hitSignals[i];
      if (x >= s.x - 4 && x <= s.x + s.width + 4 && y >= s.y - 4 && y <= s.y + s.height + 4) {
        return { kind: 'signal', signal: s.signal, setup: s.setup, barIndex: s.barIndex, ball: null, price: yToPrice(y) };
      }
    }
    if (x >= plotLeft && x <= footprintRight && y >= plotTop && y <= plotBottom && activeBars.length) {
      const targetSlot = Math.round(((x - plotLeft) / Math.max(1, footprintW)) * 240);
      const nearest = hitBars.reduce((best, hb) => (Math.abs(hb.barIndex - targetSlot) < Math.abs(best.barIndex - targetSlot) ? hb : best), hitBars[0]);
      return { kind: 'bar', barIndex: nearest.barIndex, bar: nearest.bar, ball: null, price: yToPrice(y) };
    }
    return { kind: 'empty', barIndex: -1, ball: null, price: yToPrice(y) };
  };

  return {
    plotRect,
    priceRange: { min: minPrice, max: maxPrice },
    barSlotW: footprintW / 240,
    barW: Math.max(1, footprintW / 240),
    rowH: 3.5,
    lod: 'timeline_balls',
    chartMode: 'timeline_balls',
    startIndex: 0,
    endIndex: Math.max(0, activeBars.length - 1),
    svpScope: 'latest_day',
    tickSize,
    axisPillW,
    padRight: axisW,
    orderBookW,
    showPctAxis,
    isDesktop,
    bars: hitBars,
    balls: hitBalls,
    bubbles: hitBalls,
    sweeps: [],
    signals: hitSignals,
    zones: [],
    priceToY,
    yToPrice,
    xOfSlot,
    hitTestCell: () => null,
    hitTestBubble: hitTestBall,
    hitTestBall,
    hitTestSweep: () => null,
    hitTest,
  };
}
