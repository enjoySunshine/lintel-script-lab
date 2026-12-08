#!/usr/bin/env node
// cli.mjs —— lintel-script-lab 命令行。
//
// 用法（在 /workspace 下）：
//   node lintel/cli.mjs report          核对全部数字，打印并写出周一尺寸单
//                                       （lintel-report.json、lintel-dimensions.txt）
//   node lintel/cli.mjs verify          只跑核对，有失败则退出码 1
//   node lintel/cli.mjs json            打印四块验收木板的计算结果 JSON
//   node lintel/cli.mjs svg [id...]     把调整后的笔画写成 SVG 到 lintel-out/
//
// 也可以用仓库根目录的入口：node lintel-script-lab.mjs <command>
// 或可执行包装：./bin/lintel <command>

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runVerification, printSummary } from './verify.mjs';
import { loadLintelFont, measureLine, applyPairPulls } from './lintel-layout.mjs';
import { ACCEPTANCE_BOARD_IDS, LINTEL_CASES } from './board-data.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

/**
 * 由核对报告生成周一对尺寸用的纯文本尺寸单（数字全部来自计算结果）。
 * @param {object} report
 * @returns {string}
 */
export function buildDimensionSheet(report) {
    const byId = new Map(report.boards.map((b) => [b.id, b]));
    const lines = [];
    lines.push('门楣刻字重排尺寸单（lintel-script-lab）');
    lines.push(`字体 ${report.font}；字号 ${report.fontSize}；坐标 = 左,上,右,下；总宽 = getAdvanceWidth`);
    lines.push(`核对结果：${report.passed ? '全部对上' : `有 ${report.failureCount} 项未对上`}`);
    lines.push('');

    const marhaba = byId.get('marhaba');
    lines.push(`门楣 مرحبا（总宽 ${marhaba.finalWidth}）：`);
    lines.push(`  第四笔 ${marhaba.finalBoxes[3]}`);
    lines.push(`  第五笔 ${marhaba.finalBoxes[4]}`);
    lines.push('');

    for (const id of ['ra', 'rgh', 'la']) {
        const b = byId.get(id);
        const caseData = LINTEL_CASES.find((c) => c.id === id);
        const row = caseData.mondayRows[0];
        lines.push(`${b.board}（总宽 ${b.finalWidth}）：`);
        lines.push(`  ${row.stroke} ${b.finalBoxes[1]}`);
        lines.push('');
    }

    lines.push('四块木板的外框与总宽如上；与板子数字对上即可重新上机。');
    lines.push('');
    return lines.join('\n');
}

/**
 * 把一块板调整后的全部笔画打包成 SVG 文档（坐标沿用字号 1000 的测量空间）。
 * @param {ReturnType<typeof applyPairPulls>} layout
 * @returns {string}
 */
function svgDocument(layout) {
    const pads = 8;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const s of layout.strokes) {
        minX = Math.min(minX, s.box.x1);
        minY = Math.min(minY, s.box.y1);
        maxX = Math.max(maxX, s.box.x2);
        maxY = Math.max(maxY, s.box.y2);
    }
    minX -= pads;
    minY -= pads;
    const width = maxX - minX + pads * 2;
    const height = maxY - minY + pads * 2;

    const paths = layout.strokes
        .map((s) => `  <path data-stroke="${s.index + 1}" data-glyph="${s.name}" d="${s.path.toPathData({ decimalPlaces: 3 })}"/>`)
        .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}">\n` +
        `  <title>${layout.text} (lintel adjusted, fontSize ${layout.fontSize})</title>\n` +
        `  <g fill="#111111">\n${paths}\n  </g>\n</svg>\n`;
}

function exportSvgs(ids) {
    const font = loadLintelFont();
    const outDir = join(ROOT, 'lintel-out');
    mkdirSync(outDir, { recursive: true });
    const wanted = ids.length ? ids : LINTEL_CASES.map((c) => c.id);
    for (const id of wanted) {
        const board = LINTEL_CASES.find((c) => c.id === id);
        if (!board) {
            throw new Error(`未知板 id: ${id}（可选 ${LINTEL_CASES.map((c) => c.id).join(', ')}）`);
        }
        const line = measureLine(font, board.text, { fontSize: 1000 });
        const adjusted = applyPairPulls(line, board.pulls);
        const file = join(outDir, `${id}.svg`);
        writeFileSync(file, svgDocument(adjusted), 'utf8');
        console.log(`wrote lintel-out/${id}.svg`);
    }
}

function main(argv) {
    const command = argv[0] || 'report';

    if (command === 'verify') {
        const report = runVerification();
        const ok = printSummary(report);
        if (!ok) process.exitCode = 1;
        return;
    }

    if (command === 'json') {
        const report = runVerification({ writeReport: false });
        const acceptance = report.boards
            .filter((b) => ACCEPTANCE_BOARD_IDS.includes(b.id))
            .map((b) => ({
                id: b.id,
                board: b.board,
                text: b.text,
                finalWidth: b.finalWidth,
                finalBoxes: b.finalBoxes,
                mondayRows: b.mondayRows,
            }));
        console.log(JSON.stringify({ passed: report.passed, acceptance }, null, 2));
        if (!report.passed) process.exitCode = 1;
        return;
    }

    if (command === 'svg') {
        exportSvgs(argv.slice(1));
        return;
    }

    if (command === 'report' || command === 'sheet') {
        const report = runVerification();
        const sheet = buildDimensionSheet(report);
        writeFileSync(join(ROOT, 'lintel-dimensions.txt'), sheet, 'utf8');
        console.log(sheet);
        printSummary(report);
        if (!report.passed) process.exitCode = 1;
        console.log('\n报告已写入 lintel-report.json；尺寸单已写入 lintel-dimensions.txt');
        return;
    }

    console.error(`未知命令: ${command}（可用: report | verify | json | svg）`);
    process.exitCode = 2;
}

try {
    main(process.argv.slice(2));
} catch (err) {
    console.error(err);
    process.exit(1);
}
