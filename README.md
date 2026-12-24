<div align="center">

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/logo-horizontal-white.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/logo-horizontal-black.png">
  <img alt="开盘见 · KaiPanJian" src="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/logo-horizontal-black.png" width="240">
</picture>

# orderflow-a-share-js

**纯 JavaScript 零依赖 A 股订单流 Web 基础引擎 & HTML5 Canvas 三档缩放足迹图**

*Zero-dependency ES2020 China A-share Order Flow Footprint Engine, 3-Tier LOD HTML5 Canvas Renderer, 3s Intraday Big-Order Balls, 20-Day Ex-Dividend Forward-Adjusted Split Volume Profile Aggregator, and Honest Closing 5-Level Book Replay.*

<br/>

[![在线交互演练场](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E6%BC%94%E7%BB%83%E5%9C%BA-%E7%9C%9F%E5%AE%9EA%E8%82%A13%E7%A7%92%E9%80%90%E7%AC%94%E8%AF%95%E7%8E%A9-2563EB?style=for-the-badge)](https://kaipanjian.github.io/orderflow-a-share-js/)
[![License: MIT](https://img.shields.io/badge/License-MIT-059669?style=for-the-badge)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-111827?style=for-the-badge)](#)
[![Node Test CI](https://img.shields.io/badge/Tests-Node%20ESM-0EA5E9?style=for-the-badge)](#快速上手--quickstart)
[![开盘见官网](https://img.shields.io/badge/%E5%BC%80%E7%9B%98%E8%A7%81%E5%AE%98%E7%BD%91-kaipanjian.cn-F59E0B?style=for-the-badge)](https://kaipanjian.cn)

<br/>

👉 **[点击直接打开在线演练场（免登录 · 内置凌霄泵业 / 贵州茅台 / 宁德时代 50,924 笔真实 3 秒逐笔）↗](https://kaipanjian.github.io/orderflow-a-share-js/)**

</div>

---

## 为什么做这个开源项目？

市面上做海外期货订单流（Footprint / Market Profile / Volume Profile）的工具很多，但放到 **A 股（T+1、涨跌停板、9:15–9:25 集合竞价、11:30–13:00 午休断层、高价股除权缺口、3 秒逐笔 + 五档盘口）** 场景下，直接套海外开源脚本几乎处处踩坑：

1. **午休断层与盘后污染**：11:30–13:00 画出空白幽灵柱，集合竞价与 15:00 后盘后定价成交混入连续竞价失衡。
2. **涨跌停板假失衡**：封涨停时全在买一砸盘、封跌停时全在卖一翘板，普通足迹图会疯狂误报卖方/买方失衡。
3. **高价股除权打歪多日筹码峰**：贵州茅台这类高价股一旦分红除权产生跳空，多日合成的 Volume Profile 会被直接劈成两半。
4. **多日逐笔传输过重**：20 个交易日接近 10 万笔 3 秒逐笔，直接传前端极易卡顿。

`orderflow-a-share-js` 把我们在 **开盘见（KaiPanJian）Web 端** 打磨好的**订单流核心底座、HTML5 Canvas 绘制引擎、20 日除权前复权聚合器与收盘五档复盘**整理成零依赖纯 JS 模块以 **MIT 协议** 开源出来，方便社区量化开发者直接复用、二次开发或学习 A 股微观结构可视化。

---

## 实景演示 · Live Playground

<div align="center">

<a href="https://kaipanjian.github.io/orderflow-a-share-js/">
  <img src="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/orderflow-playground-demo.png" alt="orderflow-a-share-js 真实 A 股订单流 Web 在线演练场" width="880" />
</a>

*内置 3 只真实 A 股 5 日完整 3 秒逐笔 + 真实收盘五档样本（`002884` 凌霄泵业、`600519` 贵州茅台、`300750` 宁德时代）· 支持滚轮三档缩放与拖拽平移*

</div>

---

## 核心能力 · Features

| 模块 | 文件 | 核心功能 |
| --- | --- | --- |
| **多日足迹分析引擎** | [`src/orderflow-engine.mjs`](./src/orderflow-engine.mjs) | 等时（5/15/30/60m）、等价柱（Range Bar）、等量柱（Volume Bar）、自适应步长、3:1 斜对角/水平失衡、跨日未破堆积带、涨跌停锁格保护、极端比率防伪、吸收平衡区、因果连续扫单、因果趋势着色、70% 价值区（VAH/POC/VAL）、窗口筹码获利/套牢占比 |
| **分时 3 秒大单球** | [`src/orderflow-engine.mjs`](./src/orderflow-engine.mjs) | 241 槽零午休分时轴、30 秒固定桶因果在线自适应大单门槛（零未来函数前缀不变）、主买 B / 主卖 S 大单球与日内 VWAP 偏离定位 |
| **20 日除权前复权聚合** | [`src/orderflow-macro-aggregator.mjs`](./src/orderflow-macro-aggregator.mjs) | 自动检测跨日除权缺口（>0.2%）并执行累计前复权对齐，将 ~9.5 万笔 20 日逐笔无损压缩至 ~100 KB 宏观元组，支持浏览器端 `< 5ms` 15m → 30m/60m 无损合成与分色筹码峰 |
| **Web Canvas 三档缩放绘制** | [`src/orderflow-canvas-painter.mjs`](./src/orderflow-canvas-painter.mjs) | 纯 HTML5 Canvas 2D，滚轮无级切换 **Tier 1 宏观大单气泡 → Tier 2 中观买卖剖面 → Tier 3 微观 `Bid\|Ask` 足迹**，买卖拆分 SVP、价格/涨跌幅双 Y 轴、四合一联动副图（CVD / 资金流 / 量能）、深浅双主题 + A 股红绿/原书蓝紫双配色 |
| **收盘五档复盘 & 盘口缓冲** | [`src/orderflow-live-book.mjs`](./src/orderflow-live-book.mjs) | 纯五档流动性缓冲环（180 快照）、真吃单 vs 疑似撤单事件检测；非交易时段严格呈现 **收盘静态五档 + 日内真实分时与 3 秒大单球复盘**，**绝不编造虚假盘口热力轨迹** |
| **真实 A 股测试样本** | [`examples/real-a-share-samples.mjs`](./examples/real-a-share-samples.mjs) | 收录 `002884` 凌霄泵业、`600519` 贵州茅台、`300750` 宁德时代 5 个交易日共 50,924 笔真实 3 秒逐笔与收盘五档快照 |

---

## 快速上手 · Quickstart

### 1. 本地运行测试与在线演练场

```bash
git clone https://github.com/kaipanjian/orderflow-a-share-js.git
cd orderflow-a-share-js

# 运行全量单元测试（Node >= 18，零外部依赖，无需 npm install）
npm test

# 启动本地静态服务打开交互演练场（任意静态服务器均可）
npx serve .
```

### 2. 代码调用示例（ESM / 浏览器与 Node.js 通用）

```js
import {
  decodeOrderFlowTicksResponse,
  analyzeOrderFlow,
  paintOrderFlowFootprint,
  buildOrderFlowDayMacroSummary,
  mergeOrderFlowMacroWindow,
  analyzeOrderFlowMacro,
} from './src/index.mjs';
import { REAL_ASHARE_SAMPLES } from './examples/real-a-share-samples.mjs';

// 1) 解码真实 5 日 3 秒逐笔样本并运行足迹分析
const decoded = decodeOrderFlowTicksResponse(REAL_ASHARE_SAMPLES['002884']);
const result = analyzeOrderFlow({
  ticks: decoded.ticks,
  sessions: decoded.sessions,
  quote: decoded.quote,
  keyLevels: decoded.keyLevels,
  config: { chartMode: 'time', periodMinutes: 15, svpScope: 'visible' },
});

console.log({
  bars: result.bars.length,
  sweeps: result.sweeps.length,
  poc: result.costStructure.windowPoc,
  profitRatioPct: result.costStructure.profitRatioPct,
});

// 2) 在浏览器 HTML5 Canvas 上渲染三档缩放足迹图
// const hitMap = paintOrderFlowFootprint(canvas.getContext('2d'), {
//   result,
//   width: 1120,
//   height: 480,
//   dpr: window.devicePixelRatio || 1,
//   applyDprScale: true,
//   theme: 'dark',
//   colorScheme: 'ashare',
//   visibleCount: 28,
// });
```

---

## 口径边界与开源基础版说明

提前把口径和能力边界交代清楚：

- **数据口径**：面向 A 股标准 3 秒逐笔成交与五档盘口口径，**不包含**逐笔委托/撤单队列；盘后复盘严格基于真实成交与静态收盘五档，不造假热力带。
- **Open-Core 边界**：本开源仓库提供**完整的 Web 基础订单流引擎、三档缩放足迹绘制、分时 3 秒大单球、20 日除权前复权聚合与收盘五档复盘**（MIT 协议，零依赖、零黑盒）。
- 如果你需要**全 A 股 5,000+ 只股票的实时与 20 日历史 3 秒逐笔云端数据**，以及我们基于 26 只实盘股 × 60 交易日（693 万笔真实逐笔）70/30 样本外盲测打磨的 **V4.6 增强版（承接绿球 vs 破位绿球分层、防追高位置质量校准、多端协同看盘）**，欢迎直接前往 **[开盘见官网 (kaipanjian.cn)](https://kaipanjian.cn)** 免费体验。

---

## 交流群与赞助支持

欢迎加入 **开盘见量化交流群** 一起讨论订单流微观结构、威科夫量价与 Pine 策略开发；如果这个轮子帮到了你，欢迎点个 Star ⭐ 或请作者喝杯咖啡 ☕！

<div align="center">

| 💬 微信交流群 · 开盘见量化交流群 | 💚 微信赞赏支持 | 💙 支付宝赞赏支持 |
| :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/wechat-group.png" alt="开盘见量化交流群二维码" width="210" /> | <img src="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/sponsor-wechat.jpg" alt="微信赞赏支持" width="210" /> | <img src="https://raw.githubusercontent.com/kaipanjian/.github/main/assets/sponsor-alipay.jpg" alt="支付宝赞赏支持" width="210" /> |
| 扫码进群交流技术与策略<br/><sub>若群码过期，请提 Issue 或访问 [kaipanjian.cn](https://kaipanjian.cn)</sub> | 微信扫码请作者喝杯咖啡 ☕<br/><sub>感谢支持开源社区持续维护</sub> | 支付宝扫码请作者喝杯咖啡 ☕<br/><sub>感谢支持开源社区持续维护</sub> |

</div>

---

<div align="center">

<sub>免责声明：本项目源码、在线演练场及内置历史成交样本仅用于量化工程技术交流与微观结构可视化研究，不构成任何证券投资建议。</sub>

</div>
