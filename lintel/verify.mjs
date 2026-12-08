// verify.mjs —— 把故事里的全部尺寸单数字与字体实测/错位重排结果逐项核对。
//
// 直接运行：node lintel/verify.mjs
// 被 mocha 引用：test/lintel.spec.mjs 调用 runVerification()。

import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
    loadLintelFont,
    measureLine,
    applyPairPulls,
    formatBox,
    format1,
    solvePullUnits,
} from './lintel-layout.mjs';
import {
    LINTEL_CASES,
    DELIVERED_BOARDS,
    ACCEPTANCE_BOARD_IDS,
    expectedAdjustedBoxes,
    FONT_FILE,
    FONT_SIZE,
} from './board-data.mjs';

const REPORT_URL = new URL('../lintel-report.json', import.meta.url);

/**
 * 运行全套核对。
 * @param {object} [options]
 * @param {boolean} [options.writeReport=true] 是否写出 /workspace/lintel-report.json
 * @param {boolean} [options.solve=true] 是否反解每个配对的唯一字体单位收进量
 * @returns {object} 结构化核对报告
 */
export function runVerification(options = {}) {
    const writeReport = options.writeReport !== false;
    const runSolve = options.solve !== false;
    const font = loadLintelFont();

    const checks = [];
    const addCheck = (name, ok, detail = '') => {
        checks.push({ name, ok: Boolean(ok), detail: String(detail) });
    };

    const boards = [];

    // 1) 待调整的六块板：基准外框/总宽 -> 台账错位 -> 调整后外框/总宽 + 反解唯一性
    for (const board of LINTEL_CASES) {
        const line = measureLine(font, board.text, { fontSize: FONT_SIZE });

        addCheck(
            `${board.id} 基准总宽 ${board.baseWidth}`,
            line.advanceText === format1(board.baseWidth),
            `实测 ${line.advanceText}`
        );

        for (let i = 0; i < board.baseBoxes.length; i += 1) {
            const expected = formatBox(board.baseBoxes[i]);
            const actual = line.strokes[i] ? line.strokes[i].boxText : '<缺笔>';
            addCheck(
                `${board.id} 基准第${i + 1}笔外框 ${expected}`,
                actual === expected,
                `实测 ${actual}（${line.strokes[i] ? line.strokes[i].name : 'n/a'}）`
            );
        }

        const adjusted = applyPairPulls(line, board.pulls);
        const expectedBoxes = expectedAdjustedBoxes(board);

        addCheck(
            `${board.id} 调整后总宽 ${board.fixedWidth}`,
            adjusted.advanceText === format1(board.fixedWidth),
            `实测 ${adjusted.advanceText}（基准 ${line.advanceText} - 错位 ${
                board.pulls.reduce((sum, p) => sum + p.pullUnits, 0)
            } units * ${line.scale.toFixed(5)}）`
        );

        for (let i = 0; i < expectedBoxes.length; i += 1) {
            const expected = formatBox(expectedBoxes[i]);
            const actual = adjusted.strokes[i].boxText;
            addCheck(
                `${board.id} 调整后第${i + 1}笔外框 ${expected}`,
                actual === expected,
                `实测 ${actual}`
            );
        }

        // 传播规则：每个 pull 的 boundary 及其后每一笔都累计同一 shiftUnits；
        // y 向（上沿/下沿）必须完全不变，只有 x 向左。
        for (const pull of board.pulls) {
            for (let i = pull.boundary; i < adjusted.strokes.length; i += 1) {
                const s = adjusted.strokes[i];
                addCheck(
                    `${board.id} 传播 第${i + 1}笔左靠 ${pull.pullUnits} units`,
                    s.shiftUnits === pull.pullUnits &&
                        Math.abs(s.box.y1 - line.strokes[i].box.y1) < 1e-9 &&
                        Math.abs(s.box.y2 - line.strokes[i].box.y2) < 1e-9,
                    `shiftUnits=${s.shiftUnits}, y=${format1(s.box.y1)},${format1(s.box.y2)}`
                );
            }
            if (runSolve) {
                const targetLeft = board.fixedBoxes[pull.boundary][0];
                const solutions = solvePullUnits(line, pull.boundary, targetLeft);
                addCheck(
                    `${board.id} 配对 ${pull.boundary - 1}->${pull.boundary} 的 ${pull.pullUnits} units 是目标左沿 ${targetLeft} 的唯一整数解`,
                    solutions.length === 1 && solutions[0] === pull.pullUnits,
                    `扫描解=${JSON.stringify(solutions)}`
                );
            }
        }

        boards.push({
            id: board.id,
            board: board.board,
            title: board.title,
            text: board.text,
            acceptance: Boolean(board.acceptance),
            crossCheck: board.crossCheck || null,
            glyphSequence: line.strokes.map((s) => s.name),
            baseWidth: line.advanceText,
            baseBoxes: line.strokes.map((s) => s.boxText),
            pulls: board.pulls.map((p) => ({
                boundary: p.boundary,
                pullUnits: p.pullUnits,
                pair: p.pair,
                note: p.note || '',
            })),
            finalWidth: adjusted.advanceText,
            finalBoxes: adjusted.strokes.map((s) => s.boxText),
            mondayRows: board.mondayRows.map((row) => ({
                stroke: row.stroke,
                box: formatBox(row.box),
            })),
        });
    }

    // 2) 柜里已交货的字：默认排版原样回归
    const delivered = [];
    for (const d of DELIVERED_BOARDS) {
        const line = measureLine(font, d.text, { fontSize: FONT_SIZE });
        addCheck(
            `已交货 ${d.label} 总宽 ${d.width}`,
            line.advanceText === format1(d.width),
            `实测 ${line.advanceText}`
        );
        for (let i = 0; i < d.boxes.length; i += 1) {
            const expected = formatBox(d.boxes[i]);
            const actual = line.strokes[i] ? line.strokes[i].boxText : '<缺笔>';
            addCheck(
                `已交货 ${d.label} 第${i + 1}笔外框 ${expected}`,
                actual === expected,
                `实测 ${actual}`
            );
        }
        delivered.push({
            id: d.id,
            label: d.label,
            text: d.text,
            width: line.advanceText,
            boxes: line.strokes.map((s) => s.boxText),
            glyphSequence: line.strokes.map((s) => s.name),
        });
    }

    const failures = checks.filter((c) => !c.ok);
    const report = {
        task: 'lintel-script-lab',
        generatedAt: new Date().toISOString(),
        font: FONT_FILE,
        fontSize: FONT_SIZE,
        unitsPerEm: font.unitsPerEm,
        acceptanceBoardIds: ACCEPTANCE_BOARD_IDS,
        passed: failures.length === 0,
        totalChecks: checks.length,
        failureCount: failures.length,
        checks,
        boards,
        delivered,
    };

    if (writeReport) {
        writeFileSync(REPORT_URL, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    }
    return report;
}

/**
 * 打印简洁核对摘要。
 * @param {object} report runVerification 的返回
 */
export function printSummary(report) {
    const ok = report.passed;
    console.log(`\nlintel-script-lab 核对：${report.totalChecks - report.failureCount}/${report.totalChecks} 项通过`);
    if (ok) {
        console.log('全部外框与总宽与尺寸单对上。');
    } else {
        console.log('失败项：');
        for (const c of report.checks.filter((c) => !c.ok)) {
            console.log(`  [FAIL] ${c.name} -- ${c.detail}`);
        }
    }
    return ok;
}

// 直接 `node lintel/verify.mjs` 运行时执行核对并按结果退出。
const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : '';
if (invokedPath === import.meta.url) {
    const report = runVerification();
    const ok = printSummary(report);
    if (!ok) process.exitCode = 1;
}
