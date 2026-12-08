#!/usr/bin/env node
// lintel-script-lab 根入口。
//
// 用法：
//   node lintel-script-lab.mjs report   # 核对并生成周一尺寸单（默认）
//   node lintel-script-lab.mjs verify    # 只核对
//   node lintel-script-lab.mjs json     # 四块验收木板 JSON
//   node lintel-script-lab.mjs svg      # 导出调整后 SVG
//
// 核心实现见 lintel/ 目录；测试见 test/lintel.spec.mjs。

import './lintel/cli.mjs';
