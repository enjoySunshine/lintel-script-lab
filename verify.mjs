#!/usr/bin/env node
// 根目录核对入口：node verify.mjs
// 运行 lintel-script-lab 的全套尺寸单核对（75 项），全部通过退出码 0，否则 1。
// 核心实现见 lintel/verify.mjs；npm test 中的 test/lintel.spec.mjs 也会跑同一套核对。

import { runVerification, printSummary } from './lintel/verify.mjs';

const report = runVerification();
const ok = printSummary(report);
if (ok) {
    console.log('\n周一四块验收木板：');
    for (const id of ['marhaba', 'ra', 'rgh', 'la']) {
        const b = report.boards.find((item) => item.id === id);
        if (id === 'marhaba') {
            console.log(`  مرحبا 总宽 ${b.finalWidth}`);
            console.log(`    第四笔 ${b.finalBoxes[3]}`);
            console.log(`    第五笔 ${b.finalBoxes[4]}`);
        } else {
            console.log(`  ${b.board} 第二笔 ${b.finalBoxes[1]}（总宽 ${b.finalWidth}）`);
        }
    }
    process.exitCode = 0;
} else {
    process.exitCode = 1;
}
