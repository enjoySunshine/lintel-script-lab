# lintel-script-lab —— 门楣刻字错位重排

客户把刻好的阿拉伯文门楣 `مرحبا` 抬回店里：第四、第五笔与前面的笔之间偏开，
还能再塞进一指。本实验室用仓库自带的
[`test/fonts/Scheherazade-Bold.ttf`](../test/fonts/Scheherazade-Bold.ttf)
和 opentype.js 的 `getPath` / `getPaths` / `getBoundingBox` / `getAdvanceWidth`
（字号 1000）复现尺寸单上的全部数字，并实现故事里描述的“相邻配对错位”模型：

- 错位记在**相邻两笔的配对**上（`pulls: [{ boundary, pullUnits }]`），
  也等价于记在每笔的**入笔/出笔**上（`entryPulls` / `exitPulls`）；
- 一个配对的错位确定后，`boundary` 及其后所有笔的起点按累计量一起左靠；
- 配对之间的前进步长同步扣减，整行 `getAdvanceWidth` 收掉同样的量；
- 外框的上沿、下沿不变，只有 x 向左移动。

## 结论：四块验收木板的数字（全部由字体实测重算，逐项核对通过）

| 木板 | 调整笔 | 新外框 `左,上,右,下` | 新总宽 | 配对错位（字体单位，upm=2048） |
| --- | --- | --- | --- | --- |
| 门楣 `مرحبا` 第四笔 | ر `uni0631.fina` | `833.0,-140.6,1231.0,240.7` | `1509.8`（原 1573.2） | ح→ر 配对 `boundary=3, 130` |
| 门楣 `مرحبا` 第五笔 | م `uni0645.init` | `1165.0,-272.9,1470.7,0.0` | 同上 | 随第四笔同量传播 |
| `را` 第二笔 | ر `uni0631` | `57.6,-207.0,384.8,226.1` | `422.4`（原 485.8） | ا→ر `boundary=1, 130` |
| `رغ` 第二笔 | ر `uni0631` | `354.0,-207.0,681.2,226.1` | `718.8`（原 865.2） | غ→ر `boundary=1, 300` |
| `لا` 第二笔 | ل `uni0644.init.preAlef` | `156.7,-560.1,451.7,2.0` | `495.6`（原 542.0） | ا→ل `boundary=1, 95` |

传播校验：`سلام` 中第三笔 ل（medi 形）按 `57` 单位收进
`410.2,-478.0,899.9,58.1`，第四笔 س 同量挪到
`834.5,-286.6,1341.3,0.0`，总宽 `1419.4 → 1391.6`，前两笔不动；
`رم` 的弯笔 ر 与 `را` 同为 130 单位台账，仅因落笔相位不同，
尺寸单上的左沿差分别记为 63.4 与 63.5（一位小数四舍五入所致）。

每个 `pullUnits` 都是能复现目标左沿的**唯一**整数字体单位解
（`solvePullUnits` 扫描 0..2000 验证）。柜里已交货的 ب / ر / ا / بر / في / مر
六块字保持默认排版，作为基准回归，数字与墙上尺寸单完全一致。

## 运行

```bash
# 完整核对（75 项断言），写出 lintel-report.json 与 lintel-dimensions.txt
node lintel-script-lab.mjs report
# 或
npm run lintel

# 只跑核对，失败时退出码为 1
node lintel/verify.mjs
npm run lintel:verify

# 四块验收木板的计算结果 JSON
node lintel/cli.mjs json
npm run lintel:json

# 把调整后的笔画导出为机器可用的 SVG（lintel-out/*.svg）
node lintel/cli.mjs svg
npm run lintel:svg

# mocha 回归规格（也包含在 npm test 的 mocha --recursive 中）
npx mocha test/lintel.spec.mjs
```

## 代码地图

- `lintel/lintel-layout.mjs` —— 字体加载、`measureLine`（复刻 getPaths 测量）、
  `compilePulls`（配对/入笔/出笔三种记录归一）、`applyPairPulls`（累计传播 +
  重新落位 + 新外框/总宽）、`solvePullUnits`（唯一整数反解）、`formatBox/format1`。
- `lintel/board-data.mjs` —— 故事尺寸单台账：六块待调板的基准外框/总宽、
  配对错位、目标外框/总宽，以及六块已交货字的回归基准。
- `lintel/verify.mjs` —— 逐项核对并生成 `/workspace/lintel-report.json`；
  可作为模块被 mocha 引用，也可直接运行。
- `lintel/cli.mjs` —— `report | verify | json | svg` 命令行与尺寸单文本生成。
- `lintel-script-lab.mjs` / `bin/lintel` —— 根入口与可执行包装。
- `test/lintel.spec.mjs` —— mocha 规格，固化全部数字。
- `lintel-report.json` —— 最近一次核对的机器可读报告（含每条检查）。
- `lintel-dimensions.txt` —— 周一对尺寸用的纯文本尺寸单。
- `lintel-out/*.svg` —— 六块板调整后的笔画 SVG（`svg` 命令生成）。

## 坐标与取整约定

- 字号 1000，字体 `unitsPerEm=2048`，缩放 `scale = 1000/2048`；
  opentype.js 生成字形路径时把字体 y 轴翻转到基线坐标，所以外框“上”为负值、
  下行笔画“下”为正值，与故事记录一致。
- 尺寸单数字一律保留一位小数（`Math.round((v+EPSILON)*10)/10` 后 `toFixed(1)`）。
- 错位以字体单位记账、在测量空间里乘 scale 落位；因此同一个整数错位在不同
  落笔相位的笔上，框边一位小数可能出现 ±0.1 的表面差异——这正是故事中
  63.5/63.4 两套记录的来源，模型层面是同一条 130 单位配对。
