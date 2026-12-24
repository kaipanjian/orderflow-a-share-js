// 开盘见（KPJ）订单流 Web Base 前端配色主题、纯中文业务表达与决策摘要模型
// 纯中文 A 股 T+1 业务语义转译与 Canvas 主题配色令牌。

export const ORDERFLOW_PALETTES = Object.freeze({
  light: Object.freeze({
    book: Object.freeze({
      surface: '#FFFFFF',
      panelBg: '#F8FAFC',
      grid: '#E8EDF3',
      border: '#D5DEE8',
      axisText: '#64748B',
      textPrimary: '#1E293B',
      textSecondary: '#475569',
      textMuted: '#94A3B8',
      wickDivider: '#CBD5E1',
      // 多日会话分隔与交替底纹
      sessionDivider: 'rgba(100, 116, 139, 0.36)',
      altDayTint: 'rgba(15, 23, 42, 0.02)',
      // 机构级左侧 OHLC K 线脊骨
      spineBull: '#D92D42',
      spineBear: '#0E8A63',
      spineDoji: '#D97706',
      bullBodyFill: 'rgba(229, 57, 53, 0.14)',
      bullBodyBorder: '#E53935',
      bearBodyFill: 'rgba(0, 137, 123, 0.16)',
      bearBodyBorder: '#00897B',
      dojiBodyFill: 'rgba(255, 213, 79, 0.34)',
      dojiBodyBorder: '#F59E0B',
      // 单元格成交量热力基色 (RGB)
      heatBidRgb: '123, 31, 162',
      heatAskRgb: '21, 101, 192',
      // 原书经典失衡配色：蓝买 / 紫卖
      buyImbText: '#1565C0',
      buyImbBg: 'rgba(21, 101, 192, 0.12)',
      sellImbText: '#7B1FA2',
      sellImbBg: 'rgba(123, 31, 162, 0.12)',
      // 克制版堆积带（今日 0.10 / 跨日延续 0.06）
      supportCellFill: 'rgba(46, 125, 50, 0.16)',
      supportBandFill: 'rgba(46, 125, 50, 0.10)',
      supportCarryFill: 'rgba(46, 125, 50, 0.06)',
      supportBandBorder: '#2E7D32',
      supportTagText: '#1B5E20',
      resistanceCellFill: 'rgba(211, 47, 47, 0.16)',
      resistanceBandFill: 'rgba(211, 47, 47, 0.10)',
      resistanceCarryFill: 'rgba(211, 47, 47, 0.06)',
      resistanceBandBorder: '#C62828',
      resistanceTagText: '#B71C1C',
      // POC 边框与底纹
      pocFill: 'rgba(48, 63, 159, 0.18)',
      pocBorder: '#283593',
      pocText: '#0F172A',
      // 右侧附着式日内量能分布 (SVP)
      svpVaBid: 'rgba(123, 31, 162, 0.36)',
      svpVaAsk: 'rgba(21, 101, 192, 0.40)',
      svpOutFill: 'rgba(100, 116, 139, 0.20)',
      svpPocFill: 'rgba(217, 119, 6, 0.78)',
      // 极清透空心吸收框 / 价值区 / VWAP / 关键位 / 封板 / 悬停斜对角高亮
      absorptionFill: 'rgba(245, 158, 11, 0.05)',
      absorptionBorder: '#D97706',
      absorptionText: '#B45309',
      vaFill: 'rgba(59, 130, 246, 0.05)',
      vaBorder: 'rgba(37, 99, 235, 0.45)',
      vwapLine: '#D97706',
      vwapBand1: 'rgba(217, 119, 6, 0.50)',
      vwapBand2: 'rgba(217, 119, 6, 0.28)',
      keyLevelLine: '#64748B',
      keyLevelBg: 'rgba(255, 255, 255, 0.94)',
      limitLockFill: 'rgba(245, 158, 11, 0.20)',
      limitLockBorder: '#D97706',
      diagHighlight: '#0F172A',
      diagLine: '#0284C7',
      // A股红涨绿跌情绪/Delta/CVD
      up: '#D92D42',
      down: '#0E8A63',
      neutral: '#64748B',
      warn: '#D97706',
      accent: '#007AFF',
      crosshair: '#64748B',
      crosshairPillBg: '#1E293B',
      crosshairPillFg: '#FFFFFF',
      latestPriceBg: '#1E293B',
      latestPriceFg: '#FFFFFF',
      selectedBorder: '#007AFF',
      selectedHalo: 'rgba(0, 122, 255, 0.08)',
      badgeBullBg: 'rgba(217, 45, 66, 0.12)',
      badgeBullFg: '#C81E35',
      badgeBearBg: 'rgba(14, 138, 99, 0.12)',
      badgeBearFg: '#0B6E4F',
      badgeWarnBg: 'rgba(217, 119, 6, 0.14)',
      badgeWarnFg: '#B45309',
      volHistogram: 'rgba(148, 163, 184, 0.24)',
      profileAsk: 'rgba(21, 101, 192, 0.45)',
      profileBid: 'rgba(123, 31, 162, 0.45)',
      // V3+ 融合：大单痕迹气泡 / 共振警示环 / T+1 计划带 / 五档挂单 / 均线
      bubbleBuyStroke: '#D92D42',
      bubbleBuyFill: 'rgba(217, 45, 66, 0.11)',
      bubbleSellStroke: '#0E8A63',
      bubbleSellFill: 'rgba(14, 138, 99, 0.11)',
      bubbleTrapHalo: '#0891B2',
      bubbleAbsorbHalo: '#D97706',
      planFocusFill: 'rgba(37, 99, 235, 0.11)',
      planFocusBorder: '#2563EB',
      planDefenseLine: '#DC2626',
      planTarget1Line: '#0891B2',
      planTarget2Line: '#7C3AED',
      costAvgLine: '#0284C7',
      orderBookAskBar: 'rgba(14, 138, 99, 0.22)',
      orderBookBidBar: 'rgba(217, 45, 66, 0.22)',
      orderBookAskText: '#0B6E4F',
      orderBookBidText: '#C81E35',
      ma5Line: '#D97706',
      ma10Line: '#0284C7',
      // V4 订单流趋势段变色 / 连续扫单 / 双轨资金流（Light）
      trendBullLine: '#D92D42',
      trendBullFill: 'rgba(217, 45, 66, 0.14)',
      trendBullRail: '#E11D48',
      trendBullSpineGlow: 'rgba(217, 45, 66, 0.24)',
      trendBearLine: '#0E8A63',
      trendBearFill: 'rgba(14, 138, 99, 0.14)',
      trendBearRail: '#0E8A63',
      trendBearSpineGlow: 'rgba(14, 138, 99, 0.24)',
      trendNeutralLine: '#64748B',
      trendNeutralRail: 'rgba(100, 116, 139, 0.40)',
      trendFlipBullBg: 'rgba(217, 45, 66, 0.12)',
      trendFlipBullFg: '#C81E35',
      trendFlipBearBg: 'rgba(14, 138, 99, 0.12)',
      trendFlipBearFg: '#0B6E4F',
      sweepBuyArrow: '#D92D42',
      sweepSellArrow: '#0E8A63',
      sweepExhaustionWarn: '#D97706',
      flowBarUp: 'rgba(217, 45, 66, 0.52)',
      flowBarDown: 'rgba(14, 138, 99, 0.52)',
      flowCumUp: '#D92D42',
      flowCumDown: '#0E8A63',
      // Web Base 宽体买卖拆分 SVP / VAH-POC-VAL / 分时 B/S 实心大单球（Light）
      wideSvpVaBuy: 'rgba(217, 45, 66, 0.66)',
      wideSvpVaSell: 'rgba(14, 138, 99, 0.58)',
      wideSvpOutBuy: 'rgba(217, 45, 66, 0.26)',
      wideSvpOutSell: 'rgba(14, 138, 99, 0.24)',
      wideSvpPocGlow: 'rgba(79, 70, 229, 0.35)',
      vahLine: '#D97706',
      pocLine: '#4F46E5',
      valLine: '#0D9488',
      vaBracket: 'rgba(71, 85, 105, 0.65)',
      ballBuyFill: 'rgba(217, 45, 66, 0.88)',
      ballBuyStroke: '#FFFFFF',
      ballSellFill: 'rgba(14, 138, 99, 0.88)',
      ballSellStroke: '#FFFFFF',
      ballGlyph: '#FFFFFF',
      ballExhaustionHalo: '#D97706',
      // Web Base 分时大单球基础视觉令牌（Light）
      ballSellNormFill: 'rgba(14, 138, 99, 0.78)',
      clusterBadgeBg: '#FFFFFF',
      absorptionBottomFill: 'rgba(217, 119, 6, 0.06)',
      absorptionBottomBorder: '#D97706',
      absorptionBottomText: '#B45309',
      absorptionTopFill: 'rgba(8, 145, 178, 0.06)',
      absorptionTopBorder: '#0891B2',
      absorptionTopText: '#0E7490',
    }),
    ashare: Object.freeze({
      surface: '#FFFFFF',
      panelBg: '#F8FAFC',
      grid: '#E8EDF3',
      border: '#D5DEE8',
      axisText: '#64748B',
      textPrimary: '#1E293B',
      textSecondary: '#475569',
      textMuted: '#94A3B8',
      wickDivider: '#CBD5E1',
      sessionDivider: 'rgba(100, 116, 139, 0.36)',
      altDayTint: 'rgba(15, 23, 42, 0.02)',
      spineBull: '#D92D42',
      spineBear: '#0E8A63',
      spineDoji: '#D97706',
      bullBodyFill: 'rgba(217, 45, 66, 0.12)',
      bullBodyBorder: '#D92D42',
      bearBodyFill: 'rgba(14, 138, 99, 0.14)',
      bearBodyBorder: '#0E8A63',
      dojiBodyFill: 'rgba(255, 213, 79, 0.34)',
      dojiBodyBorder: '#F59E0B',
      heatBidRgb: '14, 138, 99',
      heatAskRgb: '217, 45, 66',
      buyImbText: '#C81E35',
      buyImbBg: 'rgba(217, 45, 66, 0.13)',
      sellImbText: '#0B6E4F',
      sellImbBg: 'rgba(14, 138, 99, 0.13)',
      supportCellFill: 'rgba(217, 45, 66, 0.16)',
      supportBandFill: 'rgba(217, 45, 66, 0.10)',
      supportCarryFill: 'rgba(217, 45, 66, 0.06)',
      supportBandBorder: '#D92D42',
      supportTagText: '#B91C1C',
      resistanceCellFill: 'rgba(14, 138, 99, 0.16)',
      resistanceBandFill: 'rgba(14, 138, 99, 0.10)',
      resistanceCarryFill: 'rgba(14, 138, 99, 0.06)',
      resistanceBandBorder: '#0E8A63',
      resistanceTagText: '#065F46',
      pocFill: 'rgba(48, 63, 159, 0.18)',
      pocBorder: '#283593',
      pocText: '#0F172A',
      svpVaBid: 'rgba(14, 138, 99, 0.36)',
      svpVaAsk: 'rgba(217, 45, 66, 0.40)',
      svpOutFill: 'rgba(100, 116, 139, 0.20)',
      svpPocFill: 'rgba(217, 119, 6, 0.78)',
      absorptionFill: 'rgba(245, 158, 11, 0.05)',
      absorptionBorder: '#D97706',
      absorptionText: '#B45309',
      vaFill: 'rgba(59, 130, 246, 0.05)',
      vaBorder: 'rgba(37, 99, 235, 0.45)',
      vwapLine: '#D97706',
      vwapBand1: 'rgba(217, 119, 6, 0.50)',
      vwapBand2: 'rgba(217, 119, 6, 0.28)',
      keyLevelLine: '#64748B',
      keyLevelBg: 'rgba(255, 255, 255, 0.94)',
      limitLockFill: 'rgba(245, 158, 11, 0.20)',
      limitLockBorder: '#D97706',
      diagHighlight: '#0F172A',
      diagLine: '#0284C7',
      up: '#D92D42',
      down: '#0E8A63',
      neutral: '#64748B',
      warn: '#D97706',
      accent: '#007AFF',
      crosshair: '#64748B',
      crosshairPillBg: '#1E293B',
      crosshairPillFg: '#FFFFFF',
      latestPriceBg: '#1E293B',
      latestPriceFg: '#FFFFFF',
      selectedBorder: '#007AFF',
      selectedHalo: 'rgba(0, 122, 255, 0.08)',
      badgeBullBg: 'rgba(217, 45, 66, 0.12)',
      badgeBullFg: '#C81E35',
      badgeBearBg: 'rgba(14, 138, 99, 0.12)',
      badgeBearFg: '#0B6E4F',
      badgeWarnBg: 'rgba(217, 119, 6, 0.14)',
      badgeWarnFg: '#B45309',
      volHistogram: 'rgba(148, 163, 184, 0.24)',
      profileAsk: 'rgba(217, 45, 66, 0.48)',
      profileBid: 'rgba(14, 138, 99, 0.48)',
      bubbleBuyStroke: '#D92D42',
      bubbleBuyFill: 'rgba(217, 45, 66, 0.11)',
      bubbleSellStroke: '#0E8A63',
      bubbleSellFill: 'rgba(14, 138, 99, 0.11)',
      bubbleTrapHalo: '#0891B2',
      bubbleAbsorbHalo: '#D97706',
      planFocusFill: 'rgba(37, 99, 235, 0.11)',
      planFocusBorder: '#2563EB',
      planDefenseLine: '#DC2626',
      planTarget1Line: '#0891B2',
      planTarget2Line: '#7C3AED',
      costAvgLine: '#0284C7',
      orderBookAskBar: 'rgba(14, 138, 99, 0.22)',
      orderBookBidBar: 'rgba(217, 45, 66, 0.22)',
      orderBookAskText: '#0B6E4F',
      orderBookBidText: '#C81E35',
      ma5Line: '#D97706',
      ma10Line: '#0284C7',
      // V4 订单流趋势段变色 / 连续扫单 / 双轨资金流（Light）
      trendBullLine: '#D92D42',
      trendBullFill: 'rgba(217, 45, 66, 0.14)',
      trendBullRail: '#E11D48',
      trendBullSpineGlow: 'rgba(217, 45, 66, 0.24)',
      trendBearLine: '#0E8A63',
      trendBearFill: 'rgba(14, 138, 99, 0.14)',
      trendBearRail: '#0E8A63',
      trendBearSpineGlow: 'rgba(14, 138, 99, 0.24)',
      trendNeutralLine: '#64748B',
      trendNeutralRail: 'rgba(100, 116, 139, 0.40)',
      trendFlipBullBg: 'rgba(217, 45, 66, 0.12)',
      trendFlipBullFg: '#C81E35',
      trendFlipBearBg: 'rgba(14, 138, 99, 0.12)',
      trendFlipBearFg: '#0B6E4F',
      sweepBuyArrow: '#D92D42',
      sweepSellArrow: '#0E8A63',
      sweepExhaustionWarn: '#D97706',
      flowBarUp: 'rgba(217, 45, 66, 0.52)',
      flowBarDown: 'rgba(14, 138, 99, 0.52)',
      flowCumUp: '#D92D42',
      flowCumDown: '#0E8A63',
      // Web Base 宽体买卖拆分 SVP / VAH-POC-VAL / 分时 B/S 实心大单球（Light A-Share）
      wideSvpVaBuy: 'rgba(217, 45, 66, 0.68)',
      wideSvpVaSell: 'rgba(14, 138, 99, 0.60)',
      wideSvpOutBuy: 'rgba(217, 45, 66, 0.26)',
      wideSvpOutSell: 'rgba(14, 138, 99, 0.24)',
      wideSvpPocGlow: 'rgba(79, 70, 229, 0.35)',
      vahLine: '#D97706',
      pocLine: '#4F46E5',
      valLine: '#0D9488',
      vaBracket: 'rgba(71, 85, 105, 0.65)',
      ballBuyFill: 'rgba(217, 45, 66, 0.88)',
      ballBuyStroke: '#FFFFFF',
      ballSellFill: 'rgba(14, 138, 99, 0.88)',
      ballSellStroke: '#FFFFFF',
      ballGlyph: '#FFFFFF',
      ballExhaustionHalo: '#D97706',
      // Web Base 分时大单球基础视觉令牌（Light A-Share）
      ballSellNormFill: 'rgba(14, 138, 99, 0.78)',
      clusterBadgeBg: '#FFFFFF',
      absorptionBottomFill: 'rgba(217, 119, 6, 0.06)',
      absorptionBottomBorder: '#D97706',
      absorptionBottomText: '#B45309',
      absorptionTopFill: 'rgba(8, 145, 178, 0.06)',
      absorptionTopBorder: '#0891B2',
      absorptionTopText: '#0E7490',
    }),
  }),
  dark: Object.freeze({
    book: Object.freeze({
      surface: '#13161C',
      panelBg: '#1B1F27',
      grid: '#232833',
      border: '#303746',
      axisText: '#94A3B8',
      textPrimary: '#E5E7EB',
      textSecondary: '#A8B2C1',
      textMuted: '#64748B',
      wickDivider: '#3B4456',
      sessionDivider: 'rgba(148, 163, 184, 0.38)',
      altDayTint: 'rgba(148, 163, 184, 0.025)',
      spineBull: '#F04A55',
      spineBear: '#2DB88A',
      spineDoji: '#FACC15',
      bullBodyFill: 'rgba(240, 74, 85, 0.16)',
      bullBodyBorder: '#F04A55',
      bearBodyFill: 'rgba(45, 184, 138, 0.18)',
      bearBodyBorder: '#2DB88A',
      dojiBodyFill: 'rgba(250, 204, 21, 0.24)',
      dojiBodyBorder: '#FACC15',
      heatBidRgb: '168, 85, 247',
      heatAskRgb: '56, 189, 248',
      buyImbText: '#38BDF8',
      buyImbBg: 'rgba(56, 189, 248, 0.16)',
      sellImbText: '#C084FC',
      sellImbBg: 'rgba(192, 132, 252, 0.16)',
      supportCellFill: 'rgba(34, 197, 94, 0.18)',
      supportBandFill: 'rgba(34, 197, 94, 0.09)',
      supportCarryFill: 'rgba(34, 197, 94, 0.055)',
      supportBandBorder: '#4ADE80',
      supportTagText: '#86EFAC',
      resistanceCellFill: 'rgba(248, 113, 113, 0.18)',
      resistanceBandFill: 'rgba(248, 113, 113, 0.09)',
      resistanceCarryFill: 'rgba(248, 113, 113, 0.055)',
      resistanceBandBorder: '#F87171',
      resistanceTagText: '#FCA5A5',
      pocFill: 'rgba(129, 140, 248, 0.22)',
      pocBorder: '#818CF8',
      pocText: '#FFFFFF',
      svpVaBid: 'rgba(168, 85, 247, 0.44)',
      svpVaAsk: 'rgba(56, 189, 248, 0.48)',
      svpOutFill: 'rgba(148, 163, 184, 0.22)',
      svpPocFill: 'rgba(250, 204, 21, 0.82)',
      absorptionFill: 'rgba(251, 191, 36, 0.045)',
      absorptionBorder: '#F59E0B',
      absorptionText: '#FCD34D',
      vaFill: 'rgba(96, 165, 250, 0.06)',
      vaBorder: 'rgba(96, 165, 250, 0.45)',
      vwapLine: '#FBBF24',
      vwapBand1: 'rgba(251, 191, 36, 0.48)',
      vwapBand2: 'rgba(251, 191, 36, 0.26)',
      keyLevelLine: '#7C8798',
      keyLevelBg: 'rgba(19, 22, 28, 0.92)',
      limitLockFill: 'rgba(251, 191, 36, 0.22)',
      limitLockBorder: '#FBBF24',
      diagHighlight: '#F8FAFC',
      diagLine: '#38BDF8',
      up: '#FF6B78',
      down: '#32D79B',
      neutral: '#94A3B8',
      warn: '#FBBF24',
      accent: '#0A84FF',
      crosshair: '#94A3B8',
      crosshairPillBg: '#334155',
      crosshairPillFg: '#F8FAFC',
      latestPriceBg: '#3B82F6',
      latestPriceFg: '#FFFFFF',
      selectedBorder: '#38BDF8',
      selectedHalo: 'rgba(56, 189, 248, 0.10)',
      badgeBullBg: 'rgba(255, 107, 120, 0.18)',
      badgeBullFg: '#FF8590',
      badgeBearBg: 'rgba(50, 215, 155, 0.18)',
      badgeBearFg: '#5CE5B3',
      badgeWarnBg: 'rgba(251, 191, 36, 0.18)',
      badgeWarnFg: '#FCD34D',
      volHistogram: 'rgba(148, 163, 184, 0.20)',
      profileAsk: 'rgba(56, 189, 248, 0.50)',
      profileBid: 'rgba(192, 132, 252, 0.50)',
      bubbleBuyStroke: '#FF6B78',
      bubbleBuyFill: 'rgba(255, 107, 120, 0.12)',
      bubbleSellStroke: '#32D79B',
      bubbleSellFill: 'rgba(50, 215, 155, 0.12)',
      bubbleTrapHalo: '#22D3EE',
      bubbleAbsorbHalo: '#F59E0B',
      planFocusFill: 'rgba(59, 130, 246, 0.14)',
      planFocusBorder: '#60A5FA',
      planDefenseLine: '#F87171',
      planTarget1Line: '#22D3EE',
      planTarget2Line: '#C084FC',
      costAvgLine: '#38BDF8',
      orderBookAskBar: 'rgba(50, 215, 155, 0.24)',
      orderBookBidBar: 'rgba(255, 107, 120, 0.24)',
      orderBookAskText: '#5CE5B3',
      orderBookBidText: '#FF8590',
      ma5Line: '#FBBF24',
      ma10Line: '#38BDF8',
      // V4 订单流趋势段变色 / 连续扫单 / 双轨资金流（Dark）
      trendBullLine: '#F04A55',
      trendBullFill: 'rgba(240, 74, 85, 0.16)',
      trendBullRail: '#F04A55',
      trendBullSpineGlow: 'rgba(240, 74, 85, 0.28)',
      trendBearLine: '#20C997',
      trendBearFill: 'rgba(32, 201, 151, 0.16)',
      trendBearRail: '#20C997',
      trendBearSpineGlow: 'rgba(32, 201, 151, 0.28)',
      trendNeutralLine: '#7C8798',
      trendNeutralRail: 'rgba(148, 163, 184, 0.36)',
      trendFlipBullBg: 'rgba(240, 74, 85, 0.20)',
      trendFlipBullFg: '#FF8590',
      trendFlipBearBg: 'rgba(32, 201, 151, 0.20)',
      trendFlipBearFg: '#5CE5B3',
      sweepBuyArrow: '#FF6B78',
      sweepSellArrow: '#20C997',
      sweepExhaustionWarn: '#FBBF24',
      flowBarUp: 'rgba(240, 74, 85, 0.50)',
      flowBarDown: 'rgba(32, 201, 151, 0.50)',
      flowCumUp: '#FF6B78',
      flowCumDown: '#20C997',
      // Web Base 宽体买卖拆分 SVP / VAH-POC-VAL / 分时 B/S 实心大单球（Dark）
      wideSvpVaBuy: 'rgba(240, 74, 85, 0.72)',
      wideSvpVaSell: 'rgba(32, 201, 151, 0.66)',
      wideSvpOutBuy: 'rgba(240, 74, 85, 0.32)',
      wideSvpOutSell: 'rgba(32, 201, 151, 0.30)',
      wideSvpPocGlow: 'rgba(129, 140, 248, 0.45)',
      vahLine: '#F59E0B',
      pocLine: '#818CF8',
      valLine: '#2DD4BF',
      vaBracket: 'rgba(148, 163, 184, 0.68)',
      ballBuyFill: 'rgba(235, 56, 74, 0.84)',
      ballBuyStroke: '#FF9EA8',
      ballSellFill: 'rgba(20, 186, 136, 0.84)',
      ballSellStroke: '#7AF0CA',
      ballGlyph: '#FFFFFF',
      ballExhaustionHalo: '#F59E0B',
      // Web Base 分时大单球基础视觉令牌（Dark）
      ballSellNormFill: 'rgba(20, 186, 136, 0.74)',
      clusterBadgeBg: '#13161C',
      absorptionBottomFill: 'rgba(245, 158, 11, 0.055)',
      absorptionBottomBorder: '#F59E0B',
      absorptionBottomText: '#FCD34D',
      absorptionTopFill: 'rgba(34, 211, 238, 0.055)',
      absorptionTopBorder: '#22D3EE',
      absorptionTopText: '#67E8F9',
    }),
    ashare: Object.freeze({
      surface: '#13161C',
      panelBg: '#1B1F27',
      grid: '#232833',
      border: '#303746',
      axisText: '#94A3B8',
      textPrimary: '#E5E7EB',
      textSecondary: '#A8B2C1',
      textMuted: '#64748B',
      wickDivider: '#3B4456',
      sessionDivider: 'rgba(148, 163, 184, 0.38)',
      altDayTint: 'rgba(148, 163, 184, 0.025)',
      spineBull: '#FF6B78',
      spineBear: '#32D79B',
      spineDoji: '#FACC15',
      bullBodyFill: 'rgba(255, 107, 120, 0.15)',
      bullBodyBorder: '#FF6B78',
      bearBodyFill: 'rgba(50, 215, 155, 0.15)',
      bearBodyBorder: '#32D79B',
      dojiBodyFill: 'rgba(250, 204, 21, 0.24)',
      dojiBodyBorder: '#FACC15',
      heatBidRgb: '50, 215, 155',
      heatAskRgb: '255, 107, 120',
      buyImbText: '#FF7B86',
      buyImbBg: 'rgba(255, 107, 120, 0.18)',
      sellImbText: '#3EE2A8',
      sellImbBg: 'rgba(50, 215, 155, 0.18)',
      supportCellFill: 'rgba(255, 107, 120, 0.18)',
      supportBandFill: 'rgba(255, 107, 120, 0.09)',
      supportCarryFill: 'rgba(255, 107, 120, 0.055)',
      supportBandBorder: '#FF6B78',
      supportTagText: '#FDA4AF',
      resistanceCellFill: 'rgba(50, 215, 155, 0.18)',
      resistanceBandFill: 'rgba(50, 215, 155, 0.09)',
      resistanceCarryFill: 'rgba(50, 215, 155, 0.055)',
      resistanceBandBorder: '#32D79B',
      resistanceTagText: '#6EE7B7',
      pocFill: 'rgba(129, 140, 248, 0.22)',
      pocBorder: '#818CF8',
      pocText: '#FFFFFF',
      svpVaBid: 'rgba(50, 215, 155, 0.44)',
      svpVaAsk: 'rgba(255, 107, 120, 0.48)',
      svpOutFill: 'rgba(148, 163, 184, 0.22)',
      svpPocFill: 'rgba(250, 204, 21, 0.82)',
      absorptionFill: 'rgba(251, 191, 36, 0.045)',
      absorptionBorder: '#F59E0B',
      absorptionText: '#FCD34D',
      vaFill: 'rgba(96, 165, 250, 0.06)',
      vaBorder: 'rgba(96, 165, 250, 0.45)',
      vwapLine: '#FBBF24',
      vwapBand1: 'rgba(251, 191, 36, 0.48)',
      vwapBand2: 'rgba(251, 191, 36, 0.26)',
      keyLevelLine: '#7C8798',
      keyLevelBg: 'rgba(19, 22, 28, 0.92)',
      limitLockFill: 'rgba(251, 191, 36, 0.22)',
      limitLockBorder: '#FBBF24',
      diagHighlight: '#F8FAFC',
      diagLine: '#38BDF8',
      up: '#FF6B78',
      down: '#32D79B',
      neutral: '#94A3B8',
      warn: '#FBBF24',
      accent: '#0A84FF',
      crosshair: '#94A3B8',
      crosshairPillBg: '#334155',
      crosshairPillFg: '#F8FAFC',
      latestPriceBg: '#3B82F6',
      latestPriceFg: '#FFFFFF',
      selectedBorder: '#38BDF8',
      selectedHalo: 'rgba(56, 189, 248, 0.10)',
      badgeBullBg: 'rgba(255, 107, 120, 0.18)',
      badgeBullFg: '#FF8590',
      badgeBearBg: 'rgba(50, 215, 155, 0.18)',
      badgeBearFg: '#5CE5B3',
      badgeWarnBg: 'rgba(251, 191, 36, 0.18)',
      badgeWarnFg: '#FCD34D',
      volHistogram: 'rgba(148, 163, 184, 0.20)',
      profileAsk: 'rgba(255, 107, 120, 0.52)',
      profileBid: 'rgba(50, 215, 155, 0.52)',
      bubbleBuyStroke: '#FF6B78',
      bubbleBuyFill: 'rgba(255, 107, 120, 0.12)',
      bubbleSellStroke: '#32D79B',
      bubbleSellFill: 'rgba(50, 215, 155, 0.12)',
      bubbleTrapHalo: '#22D3EE',
      bubbleAbsorbHalo: '#F59E0B',
      planFocusFill: 'rgba(59, 130, 246, 0.14)',
      planFocusBorder: '#60A5FA',
      planDefenseLine: '#F87171',
      planTarget1Line: '#22D3EE',
      planTarget2Line: '#C084FC',
      costAvgLine: '#38BDF8',
      orderBookAskBar: 'rgba(50, 215, 155, 0.24)',
      orderBookBidBar: 'rgba(255, 107, 120, 0.24)',
      orderBookAskText: '#5CE5B3',
      orderBookBidText: '#FF8590',
      ma5Line: '#FBBF24',
      ma10Line: '#38BDF8',
      // V4 订单流趋势段变色 / 连续扫单 / 双轨资金流（Dark）
      trendBullLine: '#F04A55',
      trendBullFill: 'rgba(240, 74, 85, 0.16)',
      trendBullRail: '#F04A55',
      trendBullSpineGlow: 'rgba(240, 74, 85, 0.28)',
      trendBearLine: '#20C997',
      trendBearFill: 'rgba(32, 201, 151, 0.16)',
      trendBearRail: '#20C997',
      trendBearSpineGlow: 'rgba(32, 201, 151, 0.28)',
      trendNeutralLine: '#7C8798',
      trendNeutralRail: 'rgba(148, 163, 184, 0.36)',
      trendFlipBullBg: 'rgba(240, 74, 85, 0.20)',
      trendFlipBullFg: '#FF8590',
      trendFlipBearBg: 'rgba(32, 201, 151, 0.20)',
      trendFlipBearFg: '#5CE5B3',
      sweepBuyArrow: '#FF6B78',
      sweepSellArrow: '#20C997',
      sweepExhaustionWarn: '#FBBF24',
      flowBarUp: 'rgba(240, 74, 85, 0.50)',
      flowBarDown: 'rgba(32, 201, 151, 0.50)',
      flowCumUp: '#FF6B78',
      flowCumDown: '#20C997',
      // Web Base 宽体买卖拆分 SVP / VAH-POC-VAL / 分时 B/S 实心大单球（Dark A-Share）
      wideSvpVaBuy: 'rgba(240, 74, 85, 0.74)',
      wideSvpVaSell: 'rgba(32, 201, 151, 0.68)',
      wideSvpOutBuy: 'rgba(240, 74, 85, 0.32)',
      wideSvpOutSell: 'rgba(32, 201, 151, 0.30)',
      wideSvpPocGlow: 'rgba(129, 140, 248, 0.45)',
      vahLine: '#F59E0B',
      pocLine: '#818CF8',
      valLine: '#2DD4BF',
      vaBracket: 'rgba(148, 163, 184, 0.68)',
      ballBuyFill: 'rgba(235, 56, 74, 0.84)',
      ballBuyStroke: '#FF9EA8',
      ballSellFill: 'rgba(20, 186, 136, 0.84)',
      ballSellStroke: '#7AF0CA',
      ballGlyph: '#FFFFFF',
      ballExhaustionHalo: '#F59E0B',
      // Web Base 分时大单球基础视觉令牌（Dark A-Share）
      ballSellNormFill: 'rgba(20, 186, 136, 0.74)',
      clusterBadgeBg: '#13161C',
      absorptionBottomFill: 'rgba(245, 158, 11, 0.055)',
      absorptionBottomBorder: '#F59E0B',
      absorptionBottomText: '#FCD34D',
      absorptionTopFill: 'rgba(34, 211, 238, 0.055)',
      absorptionTopBorder: '#22D3EE',
      absorptionTopText: '#67E8F9',
    }),
  }),
});

export function getOrderFlowPalette(theme = 'light', colorScheme = 'book') {
  const t = theme === 'dark' ? ORDERFLOW_PALETTES.dark : ORDERFLOW_PALETTES.light;
  return colorScheme === 'ashare' ? t.ashare : t.book;
}

export function formatOrderFlowPrice(price, tickSize = 0.01) {
  const n = Number(price);
  if (!Number.isFinite(n)) return '--';
  const dec = tickSize < 0.01 ? 3 : 2;
  return n.toFixed(dec);
}

export function formatOrderFlowVolume(hands, compact = false) {
  const n = Number(hands);
  if (!Number.isFinite(n)) return '--';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (compact && abs >= 100000) return `${sign}${(abs / 10000).toFixed(1)}万`;
  if (abs >= 1000000) return `${sign}${(abs / 10000).toFixed(1)}万`;
  if (compact && abs >= 10000) return `${sign}${(abs / 10000).toFixed(2)}万`;
  return `${sign}${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatOrderFlowDelta(delta, compact = false) {
  const n = Number(delta);
  if (!Number.isFinite(n)) return '--';
  if (n === 0) return '0';
  const prefix = n > 0 ? '+' : '-';
  return `${prefix}${formatOrderFlowVolume(Math.abs(n), compact)}`;
}

export function formatOrderFlowRatio(ratio) {
  if (ratio == null || !Number.isFinite(Number(ratio))) return '--';
  const n = Number(ratio);
  if (n >= 999) return '999+';
  return n.toFixed(2);
}

export function formatOrderFlowPercent(ratio) {
  const n = Number(ratio);
  if (!Number.isFinite(n)) return '--';
  const pct = n * 100;
  return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
}

// V3+ 资金金额格式化（自适应 元 / 万 / 亿，支持有符号资金流）
export function formatCnyWan(amountCny, signed = false) {
  const n = Number(amountCny);
  if (!Number.isFinite(n)) return '--';
  const abs = Math.abs(n);
  const prefix = signed ? (n > 0 ? '+' : n < 0 ? '-' : '') : (n < 0 ? '-' : '');
  if (abs >= 1e8) return `${prefix}${(abs / 1e8).toFixed(2)}亿`;
  if (abs >= 1e7) return `${prefix}${(abs / 1e4).toFixed(0)}万`;
  if (abs >= 1e5) return `${prefix}${(abs / 1e4).toFixed(1)}万`;
  if (abs >= 1e4) return `${prefix}${(abs / 1e4).toFixed(2)}万`;
  return `${prefix}${Math.round(abs)}元`;
}

export const formatOrderFlowAmountCny = formatCnyWan;

// V3+ 星级格式化（纯 BMP 字符 ★ U+2605 / ☆ U+2606，严禁 4 字节 Emoji 防止 纯 BMP 字符集
export function formatStarRating(stars, maxStars = 5) {
  const s = Math.max(0, Math.min(maxStars, Math.round(Number(stars) || 0)));
  return '★'.repeat(s) + '☆'.repeat(Math.max(0, maxStars - s));
}

// V3+ 相对昨收涨跌幅格式化（用于双标尺 Y 轴与最新价标签）
export function formatPctFromPreClose(price, preClose) {
  const p = Number(price);
  const pc = Number(preClose);
  if (!Number.isFinite(p) || !Number.isFinite(pc) || pc <= 0) return '';
  const pct = ((p - pc) / pc) * 100;
  if (Math.abs(pct) < 0.005) return '0.00%';
  return `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%`;
}

export const ORDERFLOW_BUBBLE_RESONANCE_META = Object.freeze({
  breakout_sweep: Object.freeze({
    code: 'breakout_sweep',
    tag: 'buy_breakout',
    label: '大单吃货',
    shortLabel: '吃货',
    tone: 'bull',
    colorKey: 'bubbleBuyStroke',
    summary: '主动买大单伴随失衡与正向买力有效推进，确认多头动能。',
  }),
  trapped_wall: Object.freeze({
    code: 'trapped_wall',
    tag: 'buy_absorbed',
    label: '大单撞墙被吸',
    shortLabel: '撞墙被吸',
    tone: 'warn',
    colorKey: 'bubbleTrapHalo',
    summary: '高位主买大单遭限价卖墙吸收或收盘回落，切忌盲目追高。',
  }),
  absorb_support: Object.freeze({
    code: 'absorb_support',
    tag: 'sell_absorbed',
    label: '大单砸盘承接',
    shortLabel: '砸盘承接',
    tone: 'bull',
    colorKey: 'bubbleAbsorbHalo',
    summary: '主动卖大单集中砸盘但获被动买盘承接并收回，留意隐蔽吸筹。',
  }),
  sell_breakdown: Object.freeze({
    code: 'sell_breakdown',
    tag: 'sell_breakdown',
    label: '大单砸盘破位',
    shortLabel: '砸盘破位',
    tone: 'bear',
    colorKey: 'bubbleSellStroke',
    summary: '主卖大单伴随负向净卖压与卖方失衡推进，注意控仓防范风险。',
  }),
  normal: Object.freeze({
    code: 'normal',
    tag: 'standard',
    label: '大单痕迹',
    shortLabel: '大单',
    tone: 'neutral',
    colorKey: 'textSecondary',
    summary: '超过成交额门槛的集中主动成交记录。',
  }),
});

export const ORDERFLOW_BUBBLE_TAG_META = ORDERFLOW_BUBBLE_RESONANCE_META;

export const DEFAULT_VISIBLE_ANNOTATION_IDS = Object.freeze([
  'focus_zone',
  'defense',
  'target1',
  'window_poc',
  'weighted_cost',
  'vah',
  'val',
]);

// V4 纯粹订单流默认图层预设（去支撑压力化首屏：默认关闭静态计划位与静态关键位，开启趋势变色、扫单标记与大单气泡）
export const DEFAULT_ORDERFLOW_LAYERS = Object.freeze({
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
  planOverlay: false,
  trendColoring: true,
  sweepMarkers: true,
  orderBook: true,
  pctAxis: false,
});

export const ORDERFLOW_TREND_REGIME_META = Object.freeze({
  bull_trend: Object.freeze({
    code: 'bull_trend',
    label: '上升段',
    shortLabel: '上升',
    tone: 'bull',
    summary: '订单流主动买力与量能重心同步走强，顺势关注回踩承接。',
  }),
  bear_trend: Object.freeze({
    code: 'bear_trend',
    label: '下跌/派发段',
    shortLabel: '下跌',
    tone: 'bear',
    summary: '主动抛压与失衡偏空，持仓注意止盈与防回撤，切忌逆势追高。',
  }),
  neutral: Object.freeze({
    code: 'neutral',
    label: '多空过渡',
    shortLabel: '过渡',
    tone: 'neutral',
    summary: '多空力量相对均衡，等待关键位放量表态。',
  }),
});

export const ORDERFLOW_SWEEP_TAG_META = Object.freeze({
  breakout_sweep: Object.freeze({
    code: 'breakout_sweep',
    label: '扫盘突破',
    shortLabel: '扫破',
    tone: 'bull',
    summary: '短时连续吃穿多档价位并突破关键阻力，多头主动推力强劲。',
  }),
  exhaustion_sweep: Object.freeze({
    code: 'exhaustion_sweep',
    label: '高位衰竭扫单·防回撤',
    shortLabel: '高位衰竭',
    tone: 'warn',
    summary: '股价大幅偏离均价线时突发急拉扫单，易发冲高回落，切忌盲目追高。',
  }),
  resistance_sell_sweep: Object.freeze({
    code: 'resistance_sell_sweep',
    label: '阻力区扫盘派发',
    shortLabel: '阻力派发',
    tone: 'bear',
    summary: '上方阻力区出现连续主动砸盘穿透多档，持仓留意逢高减仓与风控。',
  }),
  support_sell_sweep: Object.freeze({
    code: 'support_sell_sweep',
    label: '跌破扫盘',
    shortLabel: '跌破扫卖',
    tone: 'bear',
    summary: '连续主动卖单击穿关键支撑位，注意防范惯性下探风险。',
  }),
  normal_sweep: Object.freeze({
    code: 'normal_sweep',
    label: '连续扫单',
    shortLabel: '连扫',
    tone: 'neutral',
    summary: '短时同向连续穿透多档价位的高纯度主动成交。',
  }),
});

export const ORDERFLOW_LIVE_WALL_META = Object.freeze({
  executed_wall: Object.freeze({
    code: 'executed_wall',
    label: '真吃单',
    askLabel: '买盘真吃单',
    bidLabel: '卖盘砸穿',
    symbol: '◆',
    tone: 'bull',
  }),
  pulled_liquidity: Object.freeze({
    code: 'pulled_liquidity',
    label: '疑似撤单',
    askLabel: '上方疑似撤单',
    bidLabel: '托单疑似撤单',
    symbol: '×',
    tone: 'warn',
  }),
  mixed_wall_shift: Object.freeze({
    code: 'mixed_wall_shift',
    label: '吃撤并存',
    askLabel: '上方吃撤并存',
    bidLabel: '下方吃撤并存',
    symbol: '◇',
    tone: 'neutral',
  }),
  live_sweep: Object.freeze({
    code: 'live_sweep',
    label: '实时扫单',
    buyLabel: '实时买扫',
    sellLabel: '实时卖扫',
    buySymbol: '▲',
    sellSymbol: '▼',
    tone: 'bull',
  }),
});

export function formatSweepRow(sweep, tickSize = 0.01) {
  if (!sweep) return null;
  const isBuy = sweep.side === 1 || sweep.direction === 'buy';
  const meta = ORDERFLOW_SWEEP_TAG_META[sweep.sweepTag] || ORDERFLOW_SWEEP_TAG_META.normal_sweep;
  const isExhBuy = sweep.sweepTag === 'exhaustion_sweep' && isBuy;
  const isExhSell = sweep.sweepTag === 'exhaustion_sweep' && !isBuy;
  const tagLabel = isExhSell ? '低位急砸扫单·观察承接' : (sweep.sweepLabel || meta.label);
  const shortTagLabel = isExhSell ? '低位急砸' : (sweep.sweepTag === 'normal_sweep' ? (isBuy ? '连扫买' : '连扫卖') : meta.shortLabel);
  const tone = isExhBuy ? 'warn' : isExhSell ? 'warn' : (meta.tone === 'neutral' ? (isBuy ? 'bull' : 'bear') : meta.tone);

  return {
    id: sweep.id,
    barIndex: sweep.barIndex,
    sessionIndex: sweep.sessionIndex ?? 0,
    tradeDate: sweep.tradeDate || '',
    shortDate: sweep.shortDate || '',
    time: sweep.time || '',
    timeShort: sweep.time ? String(sweep.time).slice(0, 8) : '',
    side: isBuy ? 1 : -1,
    direction: isBuy ? 'buy' : 'sell',
    directionLabel: isBuy ? '主动买扫' : '主动卖扫',
    symbol: isBuy ? '▲' : '▼',
    levelCount: sweep.levelCount || 0,
    levelText: `${sweep.levelCount || 0}档`,
    startPriceText: formatOrderFlowPrice(sweep.startPrice, tickSize),
    endPriceText: formatOrderFlowPrice(sweep.endPrice, tickSize),
    priceRangeText: `${formatOrderFlowPrice(sweep.startPrice, tickSize)}→${formatOrderFlowPrice(sweep.endPrice, tickSize)}`,
    volumeHands: sweep.volumeHands || 0,
    volumeText: `${formatOrderFlowVolume(sweep.volumeHands, true)}手`,
    amountCny: sweep.amountCny || 0,
    amountText: formatCnyWan(sweep.amountCny),
    deltaHands: sweep.deltaHands || 0,
    deltaText: formatOrderFlowDelta(sweep.deltaHands, true),
    purityPctText: Number.isFinite(sweep.purity) ? `${Math.round(sweep.purity * 100)}%` : '--',
    sweepTag: sweep.sweepTag || 'normal_sweep',
    tagLabel,
    shortTagLabel,
    tone,
    isExhaustionWarning: isExhBuy,
    summary: meta.summary,
  };
}

export function formatLargePrintRow(lp, tickSize = 0.01) {
  if (!lp) return null;
  const isBuy = lp.side === 1 || lp.direction === 'buy';
  const resMeta = ORDERFLOW_BUBBLE_RESONANCE_META[lp.resonanceType] || ORDERFLOW_BUBBLE_RESONANCE_META.normal;
  const tone = lp.resonanceType === 'trapped_wall'
    ? 'warn'
    : lp.resonanceType === 'absorb_support'
      ? 'bull'
      : (isBuy ? 'bull' : 'bear');
  return {
    id: lp.id,
    barIndex: lp.barIndex,
    sessionIndex: lp.sessionIndex ?? 0,
    tradeDate: lp.tradeDate || '',
    shortDate: lp.shortDate || '',
    time: lp.time || '',
    side: isBuy ? 1 : -1,
    direction: isBuy ? 'buy' : 'sell',
    directionLabel: isBuy ? '主买' : '主卖',
    price: lp.price,
    priceText: formatOrderFlowPrice(lp.price, tickSize),
    volumeHands: lp.volumeHands || 0,
    volumeText: `${formatOrderFlowVolume(lp.volumeHands, true)}手`,
    amountCny: lp.amountCny || 0,
    amountText: formatCnyWan(lp.amountCny),
    volMultiple: lp.volMultiple || 1,
    multipleText: `×${Number(lp.volMultiple || 1).toFixed(1)}`,
    resonanceTag: lp.resonanceTag || resMeta.label,
    resonanceShort: resMeta.shortLabel || '大单',
    resonanceType: lp.resonanceType || 'normal',
    tone,
  };
}

export function buildDailyLedgerItems(result) {
  const breaks = Array.isArray(result?.sessionBreaks) ? result.sessionBreaks : [];
  if (!breaks.length) return [];
  const tickSize = result?.meta?.tickSize || 0.01;
  return breaks.map(sb => {
    const chg = Number.isFinite(Number(sb.changePct)) ? Number(sb.changePct) : null;
    const netAmt = Number(sb.netAmountCny) || 0;
    const cvd = Number(sb.cvdHands ?? sb.cumDeltaDaily) || 0;
    return {
      sessionIndex: sb.sessionIndex,
      tradeDate: sb.tradeDate || '',
      shortDate: sb.shortDate || '',
      startBarIndex: sb.startBarIndex,
      endBarIndex: sb.endBarIndex,
      barCount: sb.barCount || 0,
      closePrice: sb.closePrice ?? sb.close,
      closeText: formatOrderFlowPrice(sb.closePrice ?? sb.close, tickSize),
      changePct: chg,
      changePctText: chg == null ? '--' : `${chg > 0 ? '+' : ''}${chg.toFixed(2)}%`,
      changeTone: chg == null ? 'neutral' : chg > 0 ? 'bull' : chg < 0 ? 'bear' : 'neutral',
      totalAmountCny: Number(sb.totalAmountCny) || 0,
      totalAmountText: formatCnyWan(sb.totalAmountCny || 0),
      netAmountCny: netAmt,
      netAmountText: formatCnyWan(netAmt, true),
      netFlowTone: netAmt > 0 ? 'bull' : netAmt < 0 ? 'bear' : 'neutral',
      buyVolume: sb.buyVolume || 0,
      sellVolume: sb.sellVolume || 0,
      cvdHands: cvd,
      cvdText: `${formatOrderFlowDelta(cvd, true)}手`,
      cvdTone: cvd > 0 ? 'bull' : cvd < 0 ? 'bear' : 'neutral',
      sweepCount: sb.sweepCount || 0,
      largePrintCount: sb.largePrintCount || 0,
      isExDividend: Boolean(sb.isExDividend),
      isInferred: Boolean(sb.directionFidelity && sb.directionFidelity !== 'exchange-side'),
    };
  });
}

function formatVwapDeviationPlain(vwapZ) {
  const z = Number(vwapZ);
  if (!Number.isFinite(z)) return '';
  if (Math.abs(z) < 0.25) return '贴近均价';
  return z > 0 ? `均价上方${z.toFixed(1)}倍` : `均价下方${Math.abs(z).toFixed(1)}倍`;
}

function sanitizePlainBallText(text) {
  return String(text || '')
    .replace(/VWAP-Z\s*([+-]?\d+(?:\.\d+)?)\s*σ?/gi, (_, num) => `偏离均价 ${formatVwapDeviationPlain(Number(num)) || num}`)
    .replace(/VWAP-Z/gi, '偏离均价');
}

export function formatBigOrderBallTooltip(ball, { tickSize = 0.01, preClose = null } = {}) {
  if (!ball) return null;
  const isBuy = ball.side === 'buy' || ball.side === 1 || ball.sideCode === 1;
  const sideLabel = isBuy ? '主买大单球 B' : '主卖大单球 S';
  const clusterCount = Math.max(1, Number(ball.clusterCount) || 1);
  const totalAmount = Number.isFinite(Number(ball.clusterTotalAmount)) && clusterCount >= 2
    ? Number(ball.clusterTotalAmount)
    : (Number(ball.amountCny) || 0);
  const amountText = formatCnyWan(totalAmount);
  const volumeText = `${formatOrderFlowVolume(ball.volumeHands || 0, true)}手`;
  const priceText = formatOrderFlowPrice(ball.price, tickSize);
  const pctText = Number.isFinite(Number(preClose)) && Number(preClose) > 0
    ? formatPctFromPreClose(ball.price, preClose)
    : '';
  const purityText = Number.isFinite(Number(ball.purity))
    ? `${Math.round(Number(ball.purity) * 100)}%`
    : '--';
  const vwapDevText = formatVwapDeviationPlain(ball.vwapZ);
  const zoneText = sanitizePlainBallText(ball.zoneContextText || '日内常规区间');
  const timeText = clusterCount >= 2 && ball.timeSpanText ? ball.timeSpanText : (ball.time || '');
  const archetype = isBuy ? 'b_drive' : 's_normal';
  const archetypeBadge = isBuy ? '主动买球' : '主动卖球';
  const verdictText = isBuy ? '30秒窗口内主动买盘大单聚集' : '30秒窗口内主动卖盘大单聚集';
  const line1 = `${timeText} [${sideLabel}] ${amountText}${clusterCount >= 2 ? ` (×${clusterCount})` : ''} · ${volumeText}`;
  const devPart = vwapDevText ? ` | 偏离均价 ${vwapDevText}` : '';
  const line2 = `均价 ${priceText}${pctText ? ` (${pctText})` : ''} | 纯度 ${purityText}${devPart}`;
  const lines = [line1, line2, `位置：${zoneText}`, `说明：${verdictText}`];
  return {
    id: ball.id,
    time: timeText,
    side: isBuy ? 'buy' : 'sell',
    sideLabel,
    archetype,
    archetypeLabel: archetypeBadge,
    archetypeBadge,
    tone: isBuy ? 'bull' : 'bear',
    amountText,
    volumeText,
    priceText,
    pctText,
    purityText,
    vwapDevText,
    zoneText,
    verdictText,
    clusterCount,
    lines,
    summary: lines.join('\n'),
  };
}

export const formatTimelineBallTooltip = formatBigOrderBallTooltip;

export function buildSignalSummaryChips(result) {
  const ss = result?.signalSummary;
  if (!ss) return [];
  const divCount = Number.isFinite(Number(ss.divergenceCount)) ? Number(ss.divergenceCount) : (ss.deltaDivCount || 0);
  return [
    { key: 'absorption', label: '吸收', count: ss.absorptionCount || 0, tone: 'warn' },
    { key: 'divergence', label: '背离', count: divCount, tone: 'neutral' },
    { key: 'sweeps', label: '扫单', count: ss.sweepCount || 0, tone: (ss.buySweepCount || 0) >= (ss.sellSweepCount || 0) ? 'bull' : 'bear' },
    { key: 'largePrints', label: '大单', count: ss.largePrintCount || 0, tone: 'neutral' },
    { key: 'trappedWall', label: '撞墙', count: ss.trappedWallCount || 0, tone: 'warn' },
  ];
}

export function formatSessionStatusLabel(dataMode, isFinal) {
  if (dataMode === 'closed-final' || isFinal === true) return '已收盘';
  if (dataMode === 'live' || dataMode === 'intraday' || isFinal === false) return '盘中实时';
  return '交易时段';
}

export function formatChartModeLabel(meta) {
  if (!meta) return '等时图';
  if (typeof meta === 'string') {
    if (meta === 'timeline_balls') return '分时大单球';
    if (meta === 'range') return '等价线';
    if (meta === 'volume') return '等量线';
    if (meta === 'macro') return '15分宏观';
    return '等时图';
  }
  if (meta.chartMode === 'timeline_balls') return '分时大单球';
  if (meta.chartMode === 'range') return `${meta.effectiveRangeTicks || meta.rangeTicks || 4}等价线`;
  if (meta.chartMode === 'volume') return `${formatOrderFlowVolume(meta.volumeThresholdHands || 0, true)}手等量线`;
  if (meta.resolution === 'macro') return `${meta.periodMinutes || 15}分宏观`;
  return `${meta.periodMinutes || 15}分足迹`;
}

export const ORDERFLOW_SIGNAL_META = Object.freeze({
  top_small_print: Object.freeze({
    title: '顶部微单衰竭', shortTag: '顶微衰竭', tone: 'bear',
    summary: '冲至最高价档时主动买单骤然萎缩，推涨动能耗尽。',
    watch: '留意次柱是否收阴或跌破本柱重心，不宜盲目追高。',
  }),
  bottom_small_print: Object.freeze({
    title: '底部微单衰竭', shortTag: '底微衰竭', tone: 'bull',
    summary: '探至最低价档时主动卖单骤然萎缩，杀跌抛压枯竭。',
    watch: '若随后出现阳线或主动买盘放量，低吸承接胜率提升。',
  }),
  top_large_print: Object.freeze({
    title: '顶部大单阻挡', shortTag: '顶大单', tone: 'bear',
    summary: '最高价档出现反常放量，疑似主力限价卖墙全盘吸收追涨盘。',
    watch: '关注二次上攻是否出现微单衰竭，高位可考虑分批减仓。',
  }),
  bottom_large_print: Object.freeze({
    title: '底部大单承接', shortTag: '底大单', tone: 'bull',
    summary: '最低价档出现反常放量，疑似大资金限价买墙集中托底。',
    watch: '关注二次回踩不破前低且出现底微单时的确认机会。',
  }),
  trapped_buyers: Object.freeze({
    title: '高位追涨受困', shortTag: '多头受困', tone: 'bear',
    summary: '高位追涨主动买单集中成交但价格反向低收，短期追高筹码被套。',
    watch: '反弹至受困价位附近易遇解套抛压，注意止盈与仓位保护。',
  }),
  trapped_sellers: Object.freeze({
    title: '底部空头受困', shortTag: '空头受困', tone: 'bull',
    summary: '低位杀跌主动卖单集中成交但价格迅速拉回高收，抛压已被承接。',
    watch: '以本柱低点外侧 1–2 跳为结构防守位，观察需求延续性。',
  }),
  wick_imbalance_bear: Object.freeze({
    title: '上影线需求失衡遇阻', shortTag: '上影遇阻', tone: 'bear',
    summary: '上影线区主动买盘发力却收出阴线，上方供应压制明显。',
    watch: '上影线区转化为短期压力，未放量收复前切忌追高。',
  }),
  wick_imbalance_bull: Object.freeze({
    title: '下影线供应失衡承接', shortTag: '下影承接', tone: 'bull',
    summary: '下影线区主动砸盘被迅速消化并收阳，下方承接力度较强。',
    watch: '回踩下影线不破低点可作为低吸观察区。',
  }),
  top_poc_rejection: Object.freeze({
    title: '顶部POC重心压制', shortTag: '顶POC压', tone: 'bear',
    summary: '单柱最大成交密集区落在顶部而收盘走低，高位换手遇阻。',
    watch: '若后续多柱 POC 重心连续下移，说明短期供应主导盘面。',
  }),
  bottom_poc_support: Object.freeze({
    title: '底部POC重心托底', shortTag: '底POC托', tone: 'bull',
    summary: '单柱最大成交密集区落在底部且收盘抬升，低位承接稳固。',
    watch: '若后续 POC 重心逐柱上移，确认需求持续控盘。',
  }),
  initiative_buying: Object.freeze({
    title: '多头主动出击', shortTag: '主动突破', tone: 'bull',
    summary: '伴随放量与净买盘向上脱离吸收区或价值区间上沿。',
    watch: '关注突破后回踩原上沿时的缩量承接机会。',
  }),
  initiative_selling: Object.freeze({
    title: '空头主动出击', shortTag: '主动破位', tone: 'bear',
    summary: '伴随放量与净卖盘向下跌破吸收区或价值区间下沿。',
    watch: '原支撑转为反抽阻力，注意控制回撤风险。',
  }),
  responsive_rejection_bear: Object.freeze({
    title: '价值上沿假突破回落', shortTag: '上沿遇阻', tone: 'bear',
    summary: '上穿价值区间上沿后缺乏量能跟随，被被动卖盘拉回区间内。',
    watch: '警惕假突破回踩区间中轴或下沿。',
  }),
  responsive_rejection_bull: Object.freeze({
    title: '价值下沿假跌破收回', shortTag: '下沿收回', tone: 'bull',
    summary: '下探价值区间下沿后获被动买盘吸收并迅速收回区间内。',
    watch: '关注能否向日内 POC 与上沿方向修复。',
  }),
  bull_divergence: Object.freeze({
    title: '确认型订单流底背离', shortTag: '底背离', tone: 'bull',
    summary: '价格创摆动新低但录得正 Delta 且收阳线，低位买盘主动转强。',
    watch: '结合支撑位与止损防守位观察反转延续性。',
  }),
  bear_divergence: Object.freeze({
    title: '确认型订单流顶背离', shortTag: '顶背离', tone: 'bear',
    summary: '价格创摆动新高但录得负 Delta 且收阴线，高位主动抛压抬头。',
    watch: '盈利头寸注意止盈保护，切忌高位情绪化追涨。',
  }),
  soft_bear_divergence: Object.freeze({
    title: '阳线负Delta预警', shortTag: '阳负Δ', tone: 'warn',
    summary: '虽收阳线但内部净主动卖单占优，属高位早期减速预警。',
    watch: '不急于武断判顶，密切关注下一柱是否转阴确认。',
  }),
  soft_bull_divergence: Object.freeze({
    title: '阴线正Delta预警', shortTag: '阴正Δ', tone: 'warn',
    summary: '虽收阴线但内部净主动买单占优，属低位早期承接迹象。',
    watch: '等待后续收阳确认后再评估低吸时机。',
  }),
  stop_run_bull: Object.freeze({
    title: '关键低位扫损吸收', shortTag: '扫低吸筹', tone: 'bull',
    summary: '下影短暂刺穿关键低点触发止损盘后迅速被吸收收回。',
    watch: '假跌破影线低点外侧 1–2 跳构成清晰防守位。',
  }),
  stop_run_bear: Object.freeze({
    title: '关键高位假突破回落', shortTag: '扫高回落', tone: 'bear',
    summary: '上影短暂刺穿关键高点引诱追涨后迅速跌回区间内部。',
    watch: '追高风险显著升高，宜防范假突破回撤。',
  }),
  limit_up_lock: Object.freeze({
    title: '涨停封板监控', shortTag: '涨停封板', tone: 'warn',
    summary: '股价触及涨停板，已自动监控炸板抛压并屏蔽常规失衡误报。',
    watch: '重点关注封板区抛压是否放大及回封速度。',
  }),
  limit_up_break: Object.freeze({
    title: '触板炸板警示', shortTag: '触板炸板', tone: 'bear',
    summary: '盘中触及涨停后未能封死并回落，上方炸板抛压显著释放。',
    watch: '未重新放量回封前切忌追高，盈利头寸留意逢高分批减仓。',
  }),
  limit_down_lock: Object.freeze({
    title: '跌停封板监控', shortTag: '跌停封板', tone: 'warn',
    summary: '股价触及跌停板，已自动监控翘板承接并屏蔽常规失衡误报。',
    watch: '重点观察翘板资金持续性，勿仅凭单笔翘板盲目抄底。',
  }),
});

export const ORDERFLOW_SETUP_META = Object.freeze({
  S1: Object.freeze({
    name: '失衡堆积带回踩', bullTitle: '买方堆积带回踩企稳', bearTitle: '卖方堆积带反抽遇阻',
    shortTag: '堆积回踩', bullTag: '堆积回踩', bearTag: '阻力受阻',
    bullDesc: '需求堆积支撑带回踩企稳，未跌破带体下沿并出现买盘确认。',
    bearDesc: '供应堆积阻力带反抽遇阻，未突破带体上沿并出现卖压确认。',
  }),
  S2: Object.freeze({
    name: '受困交易者反转', bullTitle: '底部空头受困反转', bearTitle: '高位追涨受困回落',
    shortTag: '受困反转', bullTag: '空头受困', bearTag: '多头受困',
    bullDesc: '底部巨量主动卖单被反杀高收，空头回补与低吸盘共同推升。',
    bearDesc: '顶部巨量主动买单被反杀低收，追高筹码浮亏形成上方压力。',
  }),
  S3: Object.freeze({
    name: '大单阻挡+微单双测', bullTitle: '底部大单承接+微单衰竭', bearTitle: '顶部大单压制+微单衰竭',
    shortTag: '双测企稳', bullTag: '大单双测', bearTag: '压制衰竭',
    bullDesc: '先有底部大单托底，二次回踩不破再现微单卖压枯竭并收阳确认。',
    bearDesc: '先有顶部大单压制，二次冲高不过再现微单买盘枯竭并收阴确认。',
  }),
  S4: Object.freeze({
    name: '吸收/价值区主动突破', bullTitle: '吸收区间放量向上突破', bearTitle: '吸收区间放量向下破位',
    shortTag: '吸收突破', bullTag: '吸收突破', bearTag: '吸收破位',
    bullDesc: '非尾盘高量换手后，放量正 Delta 伴随需求失衡向上主动突破。',
    bearDesc: '高量换手后，放量负 Delta 伴随供应失衡向下主动破位。',
  }),
  S5: Object.freeze({
    name: '关键位扫损吸收', bullTitle: '关键低位扫止损吸收', bearTitle: '关键高位扫止损回落',
    shortTag: '扫低吸筹', bullTag: '扫低吸筹', bearTag: '扫高回落',
    bullDesc: '刺穿昨低/价值下沿等关键位扫出恐慌盘后迅速吸收收回。',
    bearDesc: '刺穿昨高/价值上沿等关键位引诱追涨后迅速遭压制回落。',
  }),
  S6: Object.freeze({
    name: '确认型订单流背离', bullTitle: '确认型订单流底背离', bearTitle: '确认型订单流顶背离',
    shortTag: '底背离', bullTag: '底背离', bearTag: '顶背离',
    bullDesc: '满足“摆动新低 + 正 Delta + 阳线收盘”三重过滤的确认底背离。',
    bearDesc: '满足“摆动新高 + 负 Delta + 阴线收盘”三重过滤的确认顶背离。',
  }),
  S7: Object.freeze({
    name: '突破回踩缩量确认', bullTitle: '突破关键位后缩量回踩', bearTitle: '跌破支撑后缩量反抽',
    shortTag: '回踩确认', bullTag: '回踩确认', bearTag: '破位反抽',
    bullDesc: '放量突破关键阻力位后缩量回踩，底部抛压骤减并转阳确认阻支互换。',
    bearDesc: '放量跌破关键支撑位后缩量反抽遇阻，支转阻得到确认。',
  }),
});

export function formatConfidenceLabel(confidence) {
  if (confidence === 'very_high') return '强共振';
  if (confidence === 'high') return '高置信';
  if (confidence === 'medium') return '中等关注';
  return '早期提示';
}

export function formatOrderFlowSignalCard(signal, bar, result) {
  if (!signal) return null;
  const meta = ORDERFLOW_SIGNAL_META[signal.signalType] || {
    title: '订单流微观信号', shortTag: '盘口信号',
    tone: signal.direction === 'bull' ? 'bull' : signal.direction === 'bear' ? 'bear' : 'neutral',
    summary: '盘口成交出现明显供需不平衡。',
    watch: '结合关键价位与收盘确认综合评估。',
  };
  const tickSize = result?.meta?.tickSize || 0.01;
  return {
    id: signal.id,
    signalType: signal.signalType,
    title: meta.title,
    shortTag: meta.shortTag,
    direction: signal.direction,
    tone: meta.tone,
    confidence: signal.confidence,
    confidenceLabel: formatConfidenceLabel(signal.confidence),
    barIndex: signal.barIndex,
    tradeDate: signal.tradeDate || bar?.tradeDate || '',
    barLabel: signal.barLabel || bar?.label || '',
    barTime: signal.barTime || bar?.endTime || '',
    priceText: formatOrderFlowPrice(signal.price, tickSize),
    invalidationText: signal.invalidationPrice != null ? formatOrderFlowPrice(signal.invalidationPrice, tickSize) : '--',
    statusLabel: signal.isFinal === false ? '盘中形成中·待收盘确认' : '收盘已确认',
    summary: meta.summary,
    watch: meta.watch,
    aShareAction: signal.aShareAction,
    shortAction: signal.shortAction,
    metrics: signal.metrics || {},
  };
}

export function formatOrderFlowSetupCard(opp, result) {
  if (!opp) return null;
  const code = opp.primaryCode || opp.setupCode;
  const meta = ORDERFLOW_SETUP_META[code] || {
    bullTitle: '多头盘口共振机会', bearTitle: '高位盘口承压预警',
    bullTag: '多头共振', bearTag: '承压预警',
    bullDesc: '多头订单流共振形态。', bearDesc: '高位供应压力警示形态。',
  };
  const tickSize = result?.meta?.tickSize || 0.01;
  const isBull = opp.direction === 'bull';
  const title = opp.title || (isBull ? meta.bullTitle : meta.bearTitle);
  const shortTag = opp.shortTag || (isBull ? meta.bullTag : meta.bearTag);
  const convictionScore = Number.isFinite(Number(opp.convictionScore)) ? Number(opp.convictionScore) : null;
  const qualityGrade = isBull ? (opp.qualityGrade || null) : null;
  const qualityMeta = null;
  const qualityLabel = opp.qualityLabel || qualityMeta?.label || '';
  const cautionReasons = Array.isArray(opp.cautionReasons) ? opp.cautionReasons : [];
  const rawConfLabel = opp.confidenceLabel || formatConfidenceLabel(opp.confidence);
  const safeConfidenceLabel = qualityGrade === 'standard' && rawConfLabel === '强共振' ? '中等关注' : rawConfLabel;

  return {
    id: opp.id,
    title,
    shortTag,
    direction: opp.direction,
    tone: qualityGrade === 'standard' ? 'warn' : (isBull ? 'bull' : 'bear'),
    confirmed: opp.confirmed,
    statusLabel: opp.statusLabel || (opp.confirmed ? '收盘已确认' : '盘中形成中·待收盘确认'),
    convictionScore,
    rawConvictionScore: Number.isFinite(Number(opp.rawConvictionScore)) ? Number(opp.rawConvictionScore) : convictionScore,
    scoreText: convictionScore != null ? `${convictionScore}分` : '',
    confidence: qualityGrade === 'standard' && opp.confidence === 'very_high' ? 'medium' : opp.confidence,
    confidenceLabel: safeConfidenceLabel,
    qualityGrade,
    qualityLabel,
    qualityShortLabel: qualityMeta?.shortLabel || '',
    cautionReasons,
    vwapZ: Number.isFinite(Number(opp.vwapZ)) ? Number(opp.vwapZ) : null,
    ret5dPct: opp.ret5dPct != null && Number.isFinite(Number(opp.ret5dPct)) ? Number(opp.ret5dPct) : null,
    directionFidelity: opp.directionFidelity || 'exchange-side',
    fidelityNote: opp.directionFidelity === 'inferred'
      ? '该历史日主动方向按逐笔价差推算，仅供参考'
      : '',
    resonanceCount: opp.resonanceCount || 1,
    resonanceLabel: (opp.resonanceCount || 1) >= 2 ? `${opp.resonanceCount} 重共振` : '单一形态',
    evidenceLabels: Array.isArray(opp.evidenceLabels) ? opp.evidenceLabels : [],
    evidenceDetails: Array.isArray(opp.evidenceDetails) ? opp.evidenceDetails : [],
    vwapAdvantage: Boolean(opp.vwapAdvantage),
    vwapNote: opp.vwapAdvantage
      ? (isBull ? '位于 VWAP 成本优势侧' : '位于 VWAP 上方派发警示侧')
      : '偏离 VWAP 优势侧，注意盈亏比',
    masterGateLabel: `四条件门槛 ${opp.masterGateScore || 0}/4`,
    barIndex: opp.barIndex,
    tradeDate: opp.tradeDate || '',
    shortDate: opp.shortDate || '',
    barLabel: opp.barLabel,
    barTime: opp.barTime,
    entryRefText: formatOrderFlowPrice(opp.entryRefPrice, tickSize),
    invalidationText: formatOrderFlowPrice(opp.invalidationPrice, tickSize),
    invalidationReason: opp.invalidationReason || '',
    description: (opp.evidenceDetails && opp.evidenceDetails[0]?.detail) || (isBull ? meta.bullDesc : meta.bearDesc),
    aShareAction: opp.aShareAction,
    shortAction: opp.shortAction,
  };
}

export const formatOrderFlowOpportunityCard = formatOrderFlowSetupCard;

// Web Base P0-6：按日内相对位置与获利盘比例动态区分高低位语义，彻底杜绝日内低位出现“高位防回撤”！
function resolvePositionContext(result) {
  const rawPos = result?.decision?.dayRangePosition ?? result?.summary?.dayRangePosition;
  let dayRangePosition = Number.isFinite(Number(rawPos)) ? Number(rawPos) : null;
  if (dayRangePosition == null) {
    const bars = Array.isArray(result?.timelineBars) && result.timelineBars.length
      ? result.timelineBars.filter(b => b && !b.isFuture)
      : (Array.isArray(result?.bars) ? result.bars : []);
    if (bars.length) {
      const last = bars[bars.length - 1];
      const latestSess = last.sessionIndex ?? 0;
      let hi = -Infinity;
      let lo = Infinity;
      for (let i = bars.length - 1; i >= 0; i -= 1) {
        const b = bars[i];
        if ((b.sessionIndex ?? 0) !== latestSess) break;
        if (Number.isFinite(b.high) && b.high > hi) hi = b.high;
        if (Number.isFinite(b.low) && b.low < lo) lo = b.low;
      }
      if (Number.isFinite(hi) && Number.isFinite(lo) && hi > lo && Number.isFinite(last.close)) {
        dayRangePosition = Math.max(0, Math.min(1, (last.close - lo) / (hi - lo)));
      }
    }
  }
  const rawProfit = result?.decision?.profitRatio
    ?? result?.summary?.profitRatio
    ?? result?.costStructure?.profitRatioPct;
  const profitRatio = Number.isFinite(Number(rawProfit)) ? Number(rawProfit) : null;
  return { dayRangePosition, profitRatio };
}

function classifyBearPositionBand(posCtx = {}) {
  const pos = Number.isFinite(Number(posCtx?.dayRangePosition)) ? Number(posCtx.dayRangePosition) : null;
  const pr = Number.isFinite(Number(posCtx?.profitRatio)) ? Number(posCtx.profitRatio) : null;
  if ((pos != null && pos >= 0.60) || (pr != null && pr >= 55)) return 'high';
  if ((pos != null && pos <= 0.35) || (pr != null && pr < 30)) return 'low';
  return 'mid';
}

// Web Base P0-6：手机竖屏 <420px 紧凑胶囊（严格 <=8 字，严禁低位误报“高位防回撤”）
export function buildCompactTakeaway(regimeCode, posCtx = {}) {
  switch (regimeCode) {
    case 'limit_up_sealed': return '涨停监控';
    case 'limit_down_sealed': return '跌停警戒';
    case 'bull_initiative': return '回踩低吸';
    case 'bear_initiative': {
      const band = classifyBearPositionBand(posCtx);
      if (band === 'high') return '高位防回撤';
      if (band === 'low') return '低位待承接';
      return '抛压待企稳';
    }
    case 'bottom_accumulation': return '低位吸筹';
    case 'top_distribution': return '高位防滞涨';
    case 'absorption_coil': return '窄幅蓄势';
    default: return '区间观望';
  }
}

// 构造严格 <= 12 字且绝不内嵌长数字的移动端精简一句话研判（零数字拦腰截断、零重复力道分）
function buildMobileTakeaway(regimeCode, posCtx = {}) {
  switch (regimeCode) {
    case 'limit_up_sealed': return '涨停封板，紧盯炸板抛压';
    case 'limit_down_sealed': return '跌停封板，严控流动性风险';
    case 'bull_initiative': return '买力占优，回踩承接关注';
    case 'bear_initiative': {
      const band = classifyBearPositionBand(posCtx);
      if (band === 'high') return '高位抛压主导，谨防回撤';
      if (band === 'low') return '低位抛压未尽，待承接企稳';
      return '抛压主导，切忌逆势接刀';
    }
    case 'bottom_accumulation': return '低位吸筹，待放量站稳';
    case 'top_distribution': return '高位承压，谨防滞涨回撤';
    case 'absorption_coil': return '窄幅蓄势，待放量选方向';
    default: return '均衡震荡，观望待表态';
  }
}

// Web Base P0-6：Web Row 2 精炼单句研判（硬限 <= 22 字，位置感知、绝不截断数字）
function buildCleanTakeaway(regimeCode, supPriceText, resPriceText, posCtx = {}) {
  const fit = (s, fb) => (s.length <= 22 ? s : fb);
  switch (regimeCode) {
    case 'limit_up_sealed': return '涨停封板中，紧盯封板区炸板抛压变化。';
    case 'limit_down_sealed': return '跌停封板中，流动性受限切忌盲目抄底。';
    case 'bull_initiative': return supPriceText ? fit(`多头主动推进，回踩${supPriceText}留意承接。`, '多头主动推进，顺势关注回踩承接。') : '多头主动推进，顺势关注回踩承接。';
    case 'bear_initiative': {
      const band = classifyBearPositionBand(posCtx);
      if (band === 'low') {
        return supPriceText
          ? fit(`低位抛压未尽，留意${supPriceText}承接企稳。`, '低位抛压未尽，待承接企稳。')
          : '低位抛压未尽，待承接企稳。';
      }
      if (band === 'high') {
        return resPriceText
          ? fit(`高位抛压主导，反抽${resPriceText}谨防遇阻。`, '高位抛压主导，谨防回撤。')
          : '高位抛压主导，谨防回撤。';
      }
      return resPriceText ? fit(`主动抛压主导，反抽${resPriceText}谨防遇阻。`, '主动抛压主导，切忌逆势接飞刀。') : '主动抛压主导，切忌逆势接飞刀。';
    }
    case 'bottom_accumulation': return supPriceText ? fit(`低位现承接吸筹，守${supPriceText}看放量转强。`, '低位现承接吸筹，待放量站稳均价线。') : '低位现承接吸筹，待放量站稳均价线。';
    case 'top_distribution': return resPriceText ? fit(`高位现派发压制，${resPriceText}谨防滞涨回撤。`, '高位现派发压制，切忌情绪化追高。') : '高位现派发压制，切忌情绪化追高。';
    case 'absorption_coil': return resPriceText ? fit(`窄幅高量蓄势，静待放量突破${resPriceText}。`, '窄幅高量蓄势，静待放量选择方向。') : '窄幅高量蓄势，静待放量选择方向。';
    default: return supPriceText && resPriceText ? fit(`多空均衡拉锯，留意${supPriceText}–${resPriceText}。`, '多空均衡拉锯，观望等待关键位表态。') : '多空均衡拉锯，观望等待关键位表态。';
  }
}

export function buildOrderFlowDecisionSummary(result) {
  if (!result || !result.ok || !result.bars?.length) {
    return {
      ready: false,
      regimeCode: 'empty',
      regimeLabel: '暂无数据',
      regimeTone: 'neutral',
      strengthScore: 50,
      takeaway: result?.emptyReason === 'auction_only'
        ? '当前仅有集合竞价记录，等待连续竞价逐笔数据。'
        : '该时段暂无逐笔成交明细，无法进行订单流研判。',
      cleanTakeaway: '暂无逐笔成交明细',
      mobileTakeaway: '暂无逐笔成交明细',
      compactTakeaway: '暂无数据',
      inferredNotice: '',
      incompleteNotice: '',
      factors: [],
      nearestSupport: null,
      nearestResistance: null,
      multiDayContext: null,
      valueAreaCue: null,
      playbook: null,
      opportunityCount: 0,
      opportunities: [],
    };
  }
  const tickSize = result.meta?.tickSize || 0.01;
  const opps = (result.opportunities || result.setups || []).map(o => formatOrderFlowSetupCard(o, result));
  const inferredNotice = result.meta?.hasInferredDirection
    ? '部分历史交易日主动买卖方向按逐笔价差推算，量价分布精确，方向指标仅供参考'
    : '';
  const incompleteNotice = result.meta?.sessionIncomplete
    ? '当日分笔时段尚不完整，当前统计基于已采集成交'
    : '';

  const posCtx = resolvePositionContext(result);
  if (result.decision) {
    const d = result.decision;
    const sup = d.nearestSupport ? { ...d.nearestSupport, priceText: formatOrderFlowPrice(d.nearestSupport.price, tickSize) } : null;
    const res = d.nearestResistance ? { ...d.nearestResistance, priceText: formatOrderFlowPrice(d.nearestResistance.price, tickSize) } : null;
    return {
      ready: true,
      regimeCode: d.regime.code,
      regimeLabel: d.regime.label,
      regimeTone: d.regime.tone,
      strengthScore: d.strengthScore,
      dayRangePosition: posCtx.dayRangePosition,
      profitRatio: posCtx.profitRatio,
      takeaway: d.playbook.stance,
      cleanTakeaway: buildCleanTakeaway(d.regime.code, sup?.priceText || '', res?.priceText || '', posCtx),
      mobileTakeaway: buildMobileTakeaway(d.regime.code, posCtx),
      compactTakeaway: buildCompactTakeaway(d.regime.code, posCtx),
      inferredNotice,
      incompleteNotice,
      trigger: d.playbook.trigger,
      defense: d.playbook.defense,
      riskNote: d.playbook.riskNote,
      factors: d.factors || [],
      nearestSupport: sup,
      nearestResistance: res,
      multiDayContext: d.multiDayContext || null,
      valueAreaCue: result.valueAreaCue || null,
      playbook: d.playbook,
      opportunityCount: opps.length,
      bullOpportunityCount: d.bullOpportunityCount ?? opps.filter(o => o.direction === 'bull').length,
      bearOpportunityCount: d.bearOpportunityCount ?? opps.filter(o => o.direction === 'bear').length,
      opportunities: opps,
    };
  }

  const s = result.summary || {};
  const dr = Number(s.cumDeltaToVolRatio) || 0;
  const score = Math.max(0, Math.min(100, Math.round(50 + dr * 160)));
  const tone = score >= 62 ? 'bull' : score <= 38 ? 'bear' : 'neutral';
  const code = tone === 'bull' ? 'bull_initiative' : tone === 'bear' ? 'bear_initiative' : 'balanced_wait';
  const label = tone === 'bull' ? '多头主动推进' : tone === 'bear' ? '空头主动打压' : '均衡震荡·观望';
  return {
    ready: true,
    regimeCode: code,
    regimeLabel: label,
    regimeTone: tone,
    strengthScore: score,
    takeaway: `${label}，关注关键支撑阻力位的放量表态。`,
    dayRangePosition: posCtx.dayRangePosition,
    profitRatio: posCtx.profitRatio,
    cleanTakeaway: buildCleanTakeaway(code, '', '', posCtx),
    mobileTakeaway: buildMobileTakeaway(code, posCtx),
    compactTakeaway: buildCompactTakeaway(code, posCtx),
    inferredNotice,
    incompleteNotice,
    trigger: '关注支撑带企稳与放量突破机会。',
    defense: '以最近关键支撑外侧 2 跳作为防守参考。',
    riskNote: 'A股 T+1 制度下坚持收盘确认，切忌盲目追高。',
    factors: [],
    nearestSupport: null,
    nearestResistance: null,
    multiDayContext: null,
    valueAreaCue: result.valueAreaCue || null,
    playbook: null,
    opportunityCount: opps.length,
    bullOpportunityCount: opps.filter(o => o.direction === 'bull').length,
    bearOpportunityCount: opps.filter(o => o.direction === 'bear').length,
    opportunities: opps,
  };
}

export function buildOrderFlowHudModel(result, selectedBarIndex = -1) {
  if (!result || !result.ok || !result.bars?.length) {
    return {
      ready: false,
      emptyText: result?.emptyReason === 'auction_only'
        ? '当前仅有开盘集合竞价成交，等待连续竞价逐笔数据'
        : '该时段暂无逐笔成交明细，无法构建足迹图',
      chips: [],
      decision: buildOrderFlowDecisionSummary(result),
      topSetup: null,
    };
  }
  const idx = selectedBarIndex >= 0 && selectedBarIndex < result.bars.length
    ? selectedBarIndex
    : result.bars.length - 1;
  const bar = result.bars[idx];
  const tickSize = result.meta.tickSize || 0.01;
  const summary = result.summary;
  const opps = result.opportunities || result.setups || [];
  const topSetup = opps.length ? formatOrderFlowSetupCard(opps[opps.length - 1], result) : null;
  const decision = buildOrderFlowDecisionSummary(result);

  return {
    ready: true,
    tradeDate: result.meta.tradeDate || '',
    sessionCount: result.meta.sessionCount || 1,
    sessionStatus: formatSessionStatusLabel(result.meta.dataMode, bar.isFinal),
    modeLabel: formatChartModeLabel(result.meta),
    stepLabel: `步长 ${formatOrderFlowPrice(result.meta.priceStep, tickSize)}${result.meta.stepMode === 'auto' ? '(自动)' : ''}`,
    biasLabel: decision.regimeLabel,
    biasTone: decision.regimeTone,
    strengthScore: decision.strengthScore,
    takeaway: decision.takeaway,
    cleanTakeaway: decision.cleanTakeaway,
    mobileTakeaway: decision.mobileTakeaway,
    compactTakeaway: decision.compactTakeaway,
    vwapRelation: summary.vwapRelation,
    isForming: !bar.isFinal,
    formingNotice: !bar.isFinal ? '当前柱盘中形成中，形态需待收盘确认' : '',
    incompleteNotice: result.meta.sessionIncomplete ? '当日分笔时段尚不完整，当前统计基于已采集成交' : '',
    inferredNotice: result.meta.hasInferredDirection ? '部分历史交易日主动买卖方向按逐笔价差推算，量价分布精确，方向指标仅供参考' : '',
    fidelityNote: result.meta.hasInferredDirection ? '部分历史交易日主动买卖方向按逐笔价差推算，量价分布精确，方向指标仅供参考' : '',
    limitBoardNotice: result.limitBoard.hasLimitUpTouch
      ? `触及涨停封板（炸板抛压 ${formatOrderFlowVolume(result.limitBoard.limitUpBreakSellVol)} 手，常规失衡已保护）`
      : result.limitBoard.hasLimitDownTouch
        ? `触及跌停封板（翘板承接 ${formatOrderFlowVolume(result.limitBoard.limitDownLiftBuyVol)} 手，常规失衡已保护）`
        : '',
    decision,
    metrics: [
      { key: 'delta', label: '单柱Delta', value: formatOrderFlowDelta(bar.delta, true), tone: bar.delta > 0 ? 'bull' : bar.delta < 0 ? 'bear' : 'neutral' },
      { key: 'cvd', label: result.meta.cvdMode === 'continuous' && (result.meta.sessionCount || 1) > 1 ? '多日CVD' : '日内CVD', value: formatOrderFlowDelta(bar.cumDelta, true), tone: bar.cumDelta > 0 ? 'bull' : bar.cumDelta < 0 ? 'bear' : 'neutral' },
      { key: 'vol', label: '成交量', value: `${formatOrderFlowVolume(bar.volume, true)}手`, tone: 'neutral' },
      { key: 'poc', label: '日内VPOC', value: formatOrderFlowPrice(result.sessionProfile?.pocPrice ?? bar.pocPrice, tickSize), tone: 'warn' },
      { key: 'vwap', label: 'VWAP', value: formatOrderFlowPrice(bar.vwap, tickSize), tone: 'warn' },
      {
        key: 'va',
        label: '70%价值区',
        value: result.sessionProfile
          ? `${formatOrderFlowPrice(result.sessionProfile.val, tickSize)}–${formatOrderFlowPrice(result.sessionProfile.vah, tickSize)}`
          : '--',
        tone: 'neutral',
      },
      {
        key: 'opportunities',
        label: '精选机会',
        value: opps.length > 0 ? `${opps.length} 个` : '观望',
        tone: opps.length > 0 ? (opps[opps.length - 1].direction === 'bull' ? 'bull' : 'bear') : 'neutral',
      },
    ],
    topSetup,
  };
}

// 书内 p.29 / PDF p.36 逐柱 7 项核心统计汇总矩阵
export function buildOrderFlowBarSummaryMatrix(result, startIndex = 0, visibleCount = null) {
  if (!result || !result.ok || !result.bars?.length) return { columns: [], rows: [] };
  const start = Math.max(0, startIndex);
  const end = visibleCount != null ? Math.min(result.bars.length, start + visibleCount) : result.bars.length;
  const slice = result.bars.slice(start, end);
  const multiDay = (result.meta?.sessionCount || 1) > 1;

  const columns = slice.map(b => ({
    index: b.index,
    label: multiDay && b.isSessionFirstBar && b.shortDate ? b.shortDate : b.label,
    tradeDate: b.tradeDate || '',
    isSessionFirstBar: Boolean(b.isSessionFirstBar),
    isFinal: b.isFinal,
  }));
  const rows = [
    {
      key: 'delta', label: 'Delta',
      values: slice.map(b => ({ raw: b.delta, text: formatOrderFlowDelta(b.delta, true), tone: b.delta > 0 ? 'bull' : b.delta < 0 ? 'bear' : 'neutral' })),
    },
    {
      key: 'maxDelta', label: 'Max Δ',
      values: slice.map(b => ({ raw: b.maxDelta, text: formatOrderFlowDelta(b.maxDelta, true), tone: b.maxDelta > 0 ? 'bull' : 'neutral' })),
    },
    {
      key: 'minDelta', label: 'Min Δ',
      values: slice.map(b => ({ raw: b.minDelta, text: formatOrderFlowDelta(b.minDelta, true), tone: b.minDelta < 0 ? 'bear' : 'neutral' })),
    },
    {
      key: 'cumDelta', label: 'Cum Δ',
      values: slice.map(b => ({ raw: b.cumDelta, text: formatOrderFlowDelta(b.cumDelta, true), tone: b.cumDelta > 0 ? 'bull' : b.cumDelta < 0 ? 'bear' : 'neutral' })),
    },
    {
      key: 'cumDeltaRatio', label: 'CumΔ/Vol',
      values: slice.map(b => ({ raw: b.cumDeltaToVolRatio, text: formatOrderFlowPercent(b.cumDeltaToVolRatio), tone: b.cumDeltaToVolRatio > 0 ? 'bull' : b.cumDeltaToVolRatio < 0 ? 'bear' : 'neutral' })),
    },
    {
      key: 'volume', label: 'Volume',
      values: slice.map(b => ({ raw: b.volume, text: formatOrderFlowVolume(b.volume, true), tone: 'neutral' })),
    },
    {
      key: 'cumVolume', label: 'Cum Vol',
      values: slice.map(b => ({ raw: b.cumVolume, text: formatOrderFlowVolume(b.cumVolume, true), tone: 'neutral' })),
    },
  ];
  return { columns, rows };
}

export function buildOrderFlowBarInspector(result, barIndex) {
  if (!result || !result.ok || !Array.isArray(result.bars)) return null;
  const bar = result.bars[barIndex];
  if (!bar) return null;
  const tickSize = result.meta.tickSize || 0.01;
  const barSignals = (result.signals || []).filter(s => s.barIndex === barIndex).map(s => formatOrderFlowSignalCard(s, bar, result));
  const barSetups = (result.opportunities || result.setups || []).filter(s => s.barIndex === barIndex).map(s => formatOrderFlowSetupCard(s, result));
  const topLevels = bar.levels
    .filter(l => l.totalVol > 0)
    .slice()
    .sort((a, b) => b.totalVol - a.totalVol)
    .slice(0, 6)
    .map(l => ({
      priceText: formatOrderFlowPrice(l.price, tickSize),
      bidText: formatOrderFlowVolume(l.bidVol),
      askText: formatOrderFlowVolume(l.askVol),
      neutralText: l.neutralVol > 0 ? formatOrderFlowVolume(l.neutralVol) : '',
      totalText: formatOrderFlowVolume(l.totalVol),
      diagBuyRatioText: l.diagBuyRatio != null ? formatOrderFlowRatio(l.diagBuyRatio) : '--',
      diagSellRatioText: l.diagSellRatio != null ? formatOrderFlowRatio(l.diagSellRatio) : '--',
      isPoc: l.isPoc,
      buyImb: l.buyImb,
      sellImb: l.sellImb,
      isStackedBuy: l.isStackedBuy,
      isStackedSell: l.isStackedSell,
      isLimitLocked: l.isLimitLocked,
    }));

  const pocZoneLabel = bar.pocZone === 'top' ? '顶部密集区' : bar.pocZone === 'bottom' ? '底部密集区' : '中部均衡区';
  const pocMigLabel = bar.pocMigration === 'up' ? '重心上移' : bar.pocMigration === 'down' ? '重心下移' : '重心持平';
  const ratioSuffix = (flag, levelCount) => {
    if (bar.isDoji) return '（十字星过滤）';
    if (levelCount < 3) return '（档位不足3档）';
    if (flag === 'small_print') return '（微单衰竭）';
    if (flag === 'large_print') return '（大单阻挡/承接）';
    return '';
  };

  // 修复 M7 尾部多余中点：仅拼接非空比率项供阶梯标题栏直接使用
  const ladderMetaParts = [];
  if (bar.topRatio != null) ladderMetaParts.push(`顶比 ${formatOrderFlowRatio(bar.topRatio)}`);
  if (bar.bottomRatio != null) ladderMetaParts.push(`底比 ${formatOrderFlowRatio(bar.bottomRatio)}`);
  const ladderHeaderMeta = ladderMetaParts.join(' · ');

  const datePrefix = (result.meta?.sessionCount || 1) > 1 && bar.shortDate ? `${bar.shortDate} ` : '';

  return {
    barIndex: bar.index,
    tradeDate: bar.tradeDate || '',
    shortDate: bar.shortDate || '',
    title: `${datePrefix}${bar.label}（${bar.startTime.slice(0, 5)}–${bar.endTime.slice(0, 5)}）`,
    statusLabel: bar.isFinal ? '已收盘确认' : '盘中形成中·待收盘确认',
    candleTypeLabel: bar.isDoji ? '十字星（平盘）' : bar.isBull ? '阳线' : '阴线',
    contested: Boolean(bar.contested),
    ladderHeaderMeta,
    ohlc: {
      open: formatOrderFlowPrice(bar.open, tickSize),
      high: formatOrderFlowPrice(bar.high, tickSize),
      low: formatOrderFlowPrice(bar.low, tickSize),
      close: formatOrderFlowPrice(bar.close, tickSize),
    },
    stats: [
      { label: '总成交量', value: `${formatOrderFlowVolume(bar.volume)} 手（相对中位 ${(bar.volRelMedian ?? 1).toFixed(2)}×）` },
      { label: '主动买 / 卖', value: `${formatOrderFlowVolume(bar.buyVolume)} / ${formatOrderFlowVolume(bar.sellVolume)} 手` },
      { label: '中性/竞价量', value: `${formatOrderFlowVolume(bar.neutralVolume)} 手` },
      { label: '单柱 Delta', value: `${formatOrderFlowDelta(bar.delta)}（${formatOrderFlowPercent(bar.deltaRatio)}）` },
      { label: 'Min / Max Δ', value: `${formatOrderFlowDelta(bar.minDelta)} / ${formatOrderFlowDelta(bar.maxDelta)}` },
      { label: '累积 CVD', value: `${formatOrderFlowDelta(bar.cumDelta)}（占量 ${formatOrderFlowPercent(bar.cumDeltaToVolRatio)}）` },
      { label: '单柱 POC', value: `${formatOrderFlowPrice(bar.pocPrice, tickSize)}（${pocZoneLabel}·${pocMigLabel}）` },
      { label: '顶部主买比率', value: `${formatOrderFlowRatio(bar.topRatio)}${ratioSuffix(bar.topRatioFlag, bar.levels.length)}` },
      { label: '底部主卖比率', value: `${formatOrderFlowRatio(bar.bottomRatio)}${ratioSuffix(bar.bottomRatioFlag, bar.levels.length)}` },
      { label: 'VWAP 参考', value: formatOrderFlowPrice(bar.vwap, tickSize) },
    ],
    // 修复 W-10：notes 不自带前导“注：”，由外层展示容器统一决定是否加前缀，杜绝“注：注：”
    notes: [
      bar.isClosingWindow ? '尾盘 14:50–15:00 不计入趋势吸收区间与高置信机会。' : '',
      bar.isLimitLocked ? '该柱触及涨跌停封板价位，封板档常规斜对角失衡与末端比率已自动保护。' : '',
      bar.contested ? '本柱多空证据激烈分歧，按风控规则归入观望不输出单边结论。' : '',
      bar.dojiFilteredRatios ? '本柱为十字星平盘，极值比率信号已自动过滤。' : '',
      bar.inferredVolRatio >= 0.5 ? '该历史交易日主动买卖方向按逐笔价差推算，量价分布（POC/价值区间/VWAP）精确，方向类指标仅供参考。' : '',
    ].filter(Boolean),
    signals: barSignals,
    opportunities: barSetups,
    setups: barSetups,
    topLevels,
  };
}

export const ORDERFLOW_READING_GUIDE = Object.freeze([
  Object.freeze({
    id: 'footprint-basics',
    title: '一、足迹图结构、K线脊骨与斜对角读法',
    points: [
      '每根足迹柱左侧为彩色 OHLC K线脊骨（红阳/绿阴/黄十字星），右侧展开为逐价位阶梯：左列是主动卖单（Bid，砸向买一成交），右列是主动买单（Ask，吃掉卖一成交），底色深浅反映该档成交量热力强度。',
      '盘口买一与卖一相差一跳，因此默认采用斜对角线对比：用右上格的主动买单对比左下格的主动卖单（悬停或轻触任意数字即可高亮配对两格并直接显示精确比值）。',
      '右侧附着直方图为量能分布（SVP）：亮色腹地为 70% 价值区间（VAL–VAH），金色高柱为成交最密集的筹码重心（VPOC）。多日模式下可自由切换「当日分布」与「可视区合并分布」。',
    ],
  }),
  Object.freeze({
    id: 'imbalance-stacks',
    title: '二、市场失衡与跨日堆积支撑/阻力带',
    points: [
      '当斜对角一侧成交量达到另一侧的 300%（3:1）且高于自适应手数门槛时触发失衡：单元格边沿出现高饱和竖直强调条，数字加粗高亮。',
      '同一柱内连续 ≥ 3 档同向失衡形成“失衡堆积”：需求堆积向右延伸为买方支撑带，供应堆积向右延伸为卖方阻力带；昨日未打破的机构堆积带会以虚线延续至今日（标为「昨买堆」/「昨卖堆」），直到收盘有效打破或被隔夜跳空击穿为止。',
      '画布默认仅展示距离现价最近且有效的 2 条买堆积支撑带与 2 条卖堆积阻力带，保持盘面清爽。',
    ],
  }),
  Object.freeze({
    id: 'terminal-ratios',
    title: '三、末端比率：微单（衰竭）与大单（被动墙）',
    points: [
      '顶部主买比率 = 次高档主动买 ÷ 最高档主动买；底部主卖比率 = 次低档主动卖 ÷ 最低档主动卖。',
      '微单（比率 ≥ 24）：推至极值时主动资金突然萎缩，代表原方向动能耗尽；大单（比率 ≤ 0.699，理想 < 0.50）：极值档反常放量，代表主力限价墙集中吸收。',
      '画布默认仅在真正触发高置信大单/微单时弹出极端标签，隐藏无意义的中性数字，并自动施加 3 档门槛、绝对手数门禁、稀疏零档防伪与十字星过滤。',
    ],
  }),
  Object.freeze({
    id: 'confluence-opportunities',
    title: '四、高置信共振机会与多日连续研判',
    points: [
      '并非每根柱子都值得出手：只有出现在局部摆动高低点或关键结构位附近、量能有效且无多空冲突的拐点，才会合并为一张「精选机会卡」。',
      '多日视图中，VWAP 每日开盘自动重置，昨日真实 70% 价值区（昨VAH/昨VAL/昨POC）直接作为今日核心结构位；CVD 支持「当日归零」（看单日博弈）与「多日连续」（看波段资金累积）双口径切换。',
      '每张机会卡均给出明确的结构防守位（通常位于堆积带或拐点极值外侧 2 跳），一旦收盘有效跌破即承认逻辑失效。',
    ],
  }),
  Object.freeze({
    id: 'big_order_cost',
    title: '五、大单痕迹共振过滤、筹码成本与真实五档挂单',
    points: [
      '大单痕迹气泡按单笔与 15 秒内同价同向突发簇自动聚合（红环主买、绿环主卖，圆环半径随成交额缩放），辅助观察放量突破与高量换手区间。',
      '筹码成本结构基于当前窗口真实逐笔成交实时计算：展示加权平均成本、全窗口筹码峰（VPOC）、70% 价值区（VAL–VAH）以及短线获利盘与上方套牢盘比例；双击任意大单气泡即可聚焦放大至微观足迹核验内部成交细节。',
      '右侧五档盘口严格呈现实时「挂单 · 五档」与买卖拆分成交量分布，切换至历史交易日时自动收起五档列，绝不将过时盘口叠加到历史日期上。',
    ],
  }),
  Object.freeze({
    id: 'ashare-discipline',
    title: '六、A股 T+1 适配与涨跌停封板保护',
    points: [
      'A股 T+1 仅做多转译：多头共振提示低吸/承接或底仓 T+0 接回参考；空头共振一律转译为止盈预警、逢高减仓与切忌追高。',
      '涨跌停封板保护：封涨停时所有成交打在买一、封跌停时打在卖一，系统按桶索引严格隔离封板档位防止误触发失衡，并在多空力道评分中豁免封板柱的负向扣分。',
      '盘后固定价格交易（>15:00:10）自动过滤；开盘/尾盘集合竞价与中性单只计入总成交量、POC、价值区间与 VWAP，绝不伪造主动买卖方向。',
    ],
  }),
  Object.freeze({
    id: 'trend-coloring-sweeps',
    title: '七、订单流趋势段变色、连续扫单与双轨资金流',
    points: [
      '主图趋势段变色严格按因果订单流状态机实时递推（绝无未来函数）：红段代表上升推进、青绿段代表下跌派发、灰段代表多空过渡；宏观全景以连续变色趋势线/K线搭配金色日内 VWAP 呈现，放大至剖面与高清足迹时自动切换为顶部/底部 3px 连续状态轨与左侧脊骨微光，绝不遮挡 Bid | Ask 数字。',
      '连续扫单雷达实时捕捉 15 秒内同向高纯度穿透 ≥4 档的机构级主动扫盘（▲买扫 / ▼卖扫）：当买扫发生在 VWAP + 1.5σ 上方时自动标出琥珀色「高位衰竭扫单·防回撤」警示防追高；阻力区卖扫标出「阻力区扫盘派发」提示持仓风控。',
      '中副图「双轨资金流」在同一零轴对齐叠加逐柱主动净额（红/青绿柱）与双色累计净额曲线，清晰呈现当日或跨日资金进出节奏。',
    ],
  }),
  Object.freeze({
    id: 'live-bookmap-lite',
    title: '八、盘中实时五档流动性热力图（真吃单 vs 疑似撤单）',
    points: [
      '基于盘中真实五档挂单与逐笔成交实时录制流动性热力轨迹（遵循 A 股红买绿卖惯例：上方青绿卖墙、下方红色买墙），同步计算盘口五档加权失衡、成交流失衡、微价与价差。',
      '当显著大挂单墙单帧骤降 ≥40% 时，系统自动交叉核验同期同价位真实成交量：真实成交覆盖大半减量标为「真吃单 ◆」，几乎无成交匹配则标为「疑似撤单 ×」，辅助识别盘口虚实。',
      '非交易时段展示收盘静态五档与当日真实分时大单复盘轨迹，历史交易日明确标注不可用，绝不编造虚假历史热力轨迹。',
    ],
  }),
  Object.freeze({
    id: 'timeline-balls-vp20',
    title: '九、分时 3 秒大单球：如何阅读日内大单分布？',
    points: [
        '241 槽无午休分时轴：严格按 A 股交易时段 09:30–11:30 与 13:00–15:00 拼接，消除午间空白断层，叠加金色日内 VWAP 均价线与右侧 70% 价值区。',
        '30 秒固定时间桶自适应大单球：按因果在线分位自动过滤小单噪音，红球 B 代表主动买盘大单聚集、绿球 S 代表主动卖盘大单聚集，球体半径按成交额非线性缩放。',
        '邻近同向聚簇合并（×N）：高频同方向大单在相近价位自动聚合显示数量与合计金额，并经防碰撞求解避免买卖双球重叠遮挡。',
      ],
  }),
]);

// V3+ 筹码与 T+1 结构计划摘要模型（Web 右侧抽屉与响应式侧栏共用，零重复计算）
export function buildOrderFlowPlanSummaryCard(result, visibleCostOverride = null) {
  if (!result || !result.ok || !result.bars?.length) {
    return { ready: false, cost: null, plan: null, rankedKeyLevels: [], annotations: [], bubbleStats: null };
  }
  const tickSize = result.meta?.tickSize || 0.01;
  const cost = visibleCostOverride || result.costStructure || null;
  const plan = result.structurePlan || null;
  const rankedKeyLevels = (result.rankedKeyLevels || []).map(kl => ({
    ...kl,
    priceText: formatOrderFlowPrice(kl.price, tickSize),
    distanceText: `${kl.distancePct > 0 ? '+' : ''}${kl.distancePct.toFixed(2)}%`,
    starText: kl.starText || formatStarRating(kl.stars),
  }));
  const bubbles = Array.isArray(result.bigOrderBubbles) ? result.bigOrderBubbles : [];
  const bubbleStats = {
    total: bubbles.length,
    thresholdText: result.meta?.effectiveBigOrderThresholdCny
      ? `≥${formatCnyWan(result.meta.effectiveBigOrderThresholdCny)}`
      : '--',
    breakoutCount: bubbles.filter(b => b.resonanceType === 'breakout_sweep').length,
    trappedWallCount: bubbles.filter(b => b.resonanceType === 'trapped_wall').length,
    absorbSupportCount: bubbles.filter(b => b.resonanceType === 'absorb_support').length,
    sellBreakdownCount: bubbles.filter(b => b.resonanceType === 'sell_breakdown').length,
  };

  return {
    ready: true,
    cost: cost ? {
      weightedCostText: formatOrderFlowPrice(cost.weightedCost, tickSize),
      windowPocText: formatOrderFlowPrice(cost.windowPoc, tickSize),
      vahText: formatOrderFlowPrice(cost.vah, tickSize),
      valText: formatOrderFlowPrice(cost.val, tickSize),
      profitRatioPct: cost.profitRatioPct,
      trappedRatioPct: cost.trappedRatioPct,
      vaBuyRatioPct: cost.vaBuyRatioPct,
      costDeviationPct: cost.costDeviationPct,
      concentration70Pct: cost.concentration70Pct,
      totalAmountText: formatCnyWan(cost.totalAmountCny),
      chipRegime: cost.chipRegime,
      summary: cost.summary,
    } : null,
    plan: plan ? {
      actionCode: plan.actionCode,
      actionLabel: plan.actionLabel,
      focusZoneText: plan.focusZone
        ? `${formatOrderFlowPrice(plan.focusZone[0], tickSize)}–${formatOrderFlowPrice(plan.focusZone[1], tickSize)}`
        : '--',
      focusReason: plan.focusReason,
      defenseText: plan.defensePrice != null ? formatOrderFlowPrice(plan.defensePrice, tickSize) : '--',
      defenseReason: plan.defenseReason,
      target1Text: plan.target1 != null ? formatOrderFlowPrice(plan.target1, tickSize) : '--',
      target1Reason: plan.target1Reason,
      target2Text: plan.target2 != null ? formatOrderFlowPrice(plan.target2, tickSize) : '--',
      target2Reason: plan.target2Reason,
      riskRewardText: plan.riskRewardRatio != null ? `${plan.riskRewardRatio.toFixed(2)}:1` : '--',
      rationale: plan.rationale,
    } : null,
    rankedKeyLevels,
    annotations: result.chartAnnotations || plan?.annotations || [],
    bubbleStats,
  };
}

export function getOrderFlowReadingGuide() {
  return ORDERFLOW_READING_GUIDE;
}
