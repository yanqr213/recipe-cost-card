# Recipe Cost Card

一个零构建、可离线使用的配方成本卡 PWA。它面向餐饮小店、家庭厨房、烘焙工作室和菜单研发：录入原料采购规格、采购成本、损耗率、菜谱用量、份数和售价，自动计算总成本、单份成本、单份毛利、毛利率、采购清单和替代原料场景。

应用只使用浏览器本地存储，不联网、不上传数据。第一屏就是工具本身，可以直接录入和导出。

## 功能

- 纯 HTML/CSS/JS，无构建步骤。
- 支持重量、体积和计数单位：g、kg、oz、lb、ml、l、tsp、tbsp、cup、each。
- 计算损耗后的有效用量和原料成本。
- 计算总配方成本、单份成本、单份毛利和毛利率。
- 替代原料成本场景，一键比较毛利变化。
- 按批次数生成采购清单。
- JSON 和 CSV 导入/导出。
- 本地保存，Service Worker 离线缓存，可安装为 PWA。
- 打印版成本卡。

## 快速开始

```bash
npm test
node --check app.js
node --check costing.js
node --check sw.js
node --check tests/smoke.test.js
```

直接打开 `index.html` 即可使用。为了测试 PWA 行为，可用任意静态服务器：

```bash
npx serve .
```

## 工作流

1. 设置币种、份数和售价。
2. 输入每个原料的采购规格、采购成本、损耗率和菜谱用量。
3. 查看总成本、单份成本和毛利率。
4. 若有替代原料价格，勾选替代场景比较成本。
5. 设置批次数，生成采购清单。
6. 导出 JSON 备份，或导出 CSV 给表格工具继续分析。
7. 打印成本卡用于厨房、研发或采购沟通。

## CSV 格式

```csv
name,purchase_qty,purchase_unit,purchase_cost,waste_pct,recipe_qty,recipe_unit,substitute_cost
Flour,5,kg,6.5,2,600,g,0
Butter,1,kg,9.2,0,180,g,7.8
```

## 部署

把整个目录部署到任意静态托管即可，例如 GitHub Pages、Netlify、Cloudflare Pages 或普通静态服务器。Service Worker 使用相对路径，支持部署在根路径或子路径。

## 隐私

配方、采购价和售价只保存在当前浏览器 `localStorage` 中。清理站点数据或更换设备会丢失本地记录，请定期导出 JSON 备份。

## 限制

- 单位换算是常用厨房近似值，不处理密度换算。
- 重量、体积和计数单位不能混用。
- 不含库存、供应商管理、税费、人工、房租和平台抽成。
- 毛利率只基于售价和原料成本，不能替代完整财务核算。
- CSV parser 面向简单导入，不是完整电子表格引擎。

## English

Recipe Cost Card is a zero-build offline PWA for kitchen recipe costing. It helps small restaurants, home kitchens, bakeries, and menu developers enter purchase pack sizes, purchase costs, waste percentages, recipe quantities, servings, and selling price, then calculate total recipe cost, cost per serving, gross profit, gross margin, shopping lists, and substitute ingredient scenarios.

The app is local-only. It stores data in browser `localStorage`, does not upload anything, and works offline after the first load.

### Features

- Plain HTML, CSS, and JavaScript. No build step.
- Weight, volume, and count units: g, kg, oz, lb, ml, l, tsp, tbsp, cup, each.
- Waste-adjusted ingredient costing.
- Total cost, cost per serving, gross profit, and gross margin.
- Substitute cost scenario.
- Batch shopping list.
- JSON and CSV import/export.
- Local persistence, service worker cache, installable PWA, and print card.

### Quick Start

```bash
npm test
node --check app.js
node --check costing.js
node --check sw.js
node --check tests/smoke.test.js
```

Open `index.html` directly, or serve the folder with a static server for closer PWA behavior:

```bash
npx serve .
```

### Workflow

Set currency, servings, and selling price. Add ingredients with purchase quantity, purchase unit, purchase cost, waste percentage, recipe quantity, and recipe unit. Review margin, compare substitute scenarios, generate a shopping list, export JSON or CSV, and print a cost card.

### Privacy and Limits

Data stays in the current browser. Export JSON backups if the recipe matters. The unit conversion table is practical but approximate, and the app does not model taxes, labor, rent, inventory, supplier contracts, or delivery platform fees.

## License

MIT
