import assert from 'assert';
import { runVerification } from '../lintel/verify.mjs';
import {
    LINTEL_CASES,
    DELIVERED_BOARDS,
    ACCEPTANCE_BOARD_IDS,
} from '../lintel/board-data.mjs';
import {
    loadLintelFont,
    measureLine,
    applyPairPulls,
    formatBox,
} from '../lintel/lintel-layout.mjs';

// 这个规格把客户故事里的全部尺寸单数字固化成回归测试：
// 字体默认测量必须复现“现在的外框/总宽”，配对错位重排必须复现
// 四块木板下周一要对的目标数字（以及 سلام 的传播与柜里已交货字）。
describe('lintel-script-lab 门楣错位排版', function () {
    this.timeout(30000);

    const report = runVerification({ writeReport: false });

    it('所有逐项核对全部通过（基准外框、调整外框、总宽、传播、唯一反解、已交货字）', function () {
        if (!report.passed) {
            const failures = report.checks
                .filter((c) => !c.ok)
                .map((c) => `  - ${c.name} :: ${c.detail}`)
                .join('\n');
            assert.fail(`lintel 尺寸核对存在失败项：\n${failures}`);
        }
        assert.strictEqual(report.failureCount, 0);
    });

    it('验收木板恰为四块：مرحبا、را、رغ、لا', function () {
        assert.deepStrictEqual(ACCEPTANCE_BOARD_IDS, ['marhaba', 'ra', 'rgh', 'la']);
        for (const id of ACCEPTANCE_BOARD_IDS) {
            const board = LINTEL_CASES.find((c) => c.id === id);
            assert.ok(board && board.acceptance === true, `${id} 应标记为 acceptance`);
        }
    });

    it('四块木板的周一目标数字与故事逐字一致', function () {
        const byId = new Map(report.boards.map((b) => [b.id, b]));

        const marhaba = byId.get('marhaba');
        assert.strictEqual(marhaba.finalWidth, '1509.8');
        assert.strictEqual(marhaba.finalBoxes[3], '833.0,-140.6,1231.0,240.7');
        assert.strictEqual(marhaba.finalBoxes[4], '1165.0,-272.9,1470.7,0.0');

        assert.strictEqual(byId.get('ra').finalWidth, '422.4');
        assert.strictEqual(byId.get('ra').finalBoxes[1], '57.6,-207.0,384.8,226.1');

        assert.strictEqual(byId.get('rgh').finalWidth, '718.8');
        assert.strictEqual(byId.get('rgh').finalBoxes[1], '354.0,-207.0,681.2,226.1');

        assert.strictEqual(byId.get('la').finalWidth, '495.6');
        assert.strictEqual(byId.get('la').finalBoxes[1], '156.7,-560.1,451.7,2.0');
    });

    it('سلام 中第三笔按 57 单位收进且第四笔同量传播，前两笔不动', function () {
        const salam = report.boards.find((b) => b.id === 'salam');
        assert.strictEqual(salam.finalWidth, '1391.6');
        assert.strictEqual(salam.finalBoxes[0], '33.2,-284.2,294.9,314.0');
        assert.strictEqual(salam.finalBoxes[1], '346.2,-414.1,682.6,-81.5');
        assert.strictEqual(salam.finalBoxes[2], '410.2,-478.0,899.9,58.1');
        assert.strictEqual(salam.finalBoxes[3], '834.5,-286.6,1341.3,0.0');
    });

    it('柜里六块已交货字的默认外框与总宽保持不变', function () {
        assert.strictEqual(report.delivered.length, DELIVERED_BOARDS.length);
        const expected = {
            beh: { width: '734.9', boxes: ['42.0,-342.8,690.9,191.4'] },
            reh: { width: '311.5', boxes: ['-53.2,-207.0,273.9,226.1'] },
            alef: { width: '174.3', boxes: ['39.1,-482.9,135.3,2.9'] },
            bar: {
                width: '530.3',
                boxes: ['-48.8,-140.6,349.1,240.7', '283.2,-303.7,489.3,164.6'],
            },
            fi: {
                width: '805.7',
                boxes: ['42.0,-100.1,589.4,434.1', '523.9,-537.1,777.8,0.0'],
            },
            mar: {
                width: '627.9',
                boxes: ['-48.8,-140.6,349.1,240.7', '283.2,-272.9,588.9,0.0'],
            },
        };
        for (const d of report.delivered) {
            assert.strictEqual(d.width, expected[d.id].width, `${d.id} width`);
            assert.deepStrictEqual(d.boxes, expected[d.id].boxes, `${d.id} boxes`);
        }
    });

    it('配对台账也能由每笔入笔记录（entryPulls）等价编译', function () {
        const font = loadLintelFont();
        const board = LINTEL_CASES.find((c) => c.id === 'marhaba');
        const line = measureLine(font, board.text, { fontSize: 1000 });
        // 台账里 boundary=3 的 130 单位，等价于第 4 笔（下标 3）的入笔错位。
        const viaEntry = applyPairPulls(line, { entryPulls: { 3: 130 } });
        const viaPair = applyPairPulls(line, board.pulls);
        assert.deepStrictEqual(
            viaEntry.strokes.map((s) => s.boxText),
            viaPair.strokes.map((s) => s.boxText)
        );
        assert.strictEqual(viaEntry.advanceText, '1509.8');
        // 出笔记录：第 3 笔（下标 2）的出笔对应 boundary=3。
        const viaExit = applyPairPulls(line, { exitPulls: { 2: 130 } });
        assert.deepStrictEqual(
            viaExit.strokes.map((s) => s.boxText),
            viaPair.strokes.map((s) => s.boxText)
        );
    });

    it('formatBox 接受数字数组并输出一位小数', function () {
        assert.strictEqual(formatBox([833, -140.6, 1231, 240.7]), '833.0,-140.6,1231.0,240.7');
    });
});
