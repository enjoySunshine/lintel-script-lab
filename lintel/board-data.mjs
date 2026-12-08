// board-data.mjs
//
// 工作台上的尺寸单（全部数字来自客户门楣与三块边角料、لا / سلام、柜里已交货
// 字的记录）。坐标一律是 Scheherazade-Bold.ttf 在字号 1000 下、
// opentype.js getBoundingBox 的 [左, 上, 右, 下]（y 已按基线翻转），
// 宽度是 getAdvanceWidth 的一位小数记录。
//
// baseBoxes / baseWidth：上机时仓库字体默认排版（getPaths 视觉从左到右顺序）。
// pulls：相邻两笔配对上的错位台账，pullUnits 以字体单位计（upm=2048，
//        130 units = 63.48px@1000）；boundary 是第一支左靠的笔的下标。
// fixedBoxes / fixedWidth：按错位重排后车间要对的外框与总宽（故事给定值）。
// acceptance=true 的四块就是下周一重新对尺寸、对上即可重新上机的木板。

export const FONT_FILE = 'test/fonts/Scheherazade-Bold.ttf';
export const FONT_SIZE = 1000;
export const UNITS_PER_EM = 2048;

export const ACCEPTANCE_BOARD_IDS = ['marhaba', 'ra', 'rgh', 'la'];

/**
 * 待调整的板子（含门楣、三块边角料、لا 与 سلام 传播校验）。
 * 顺序字段 baseBoxes 的下标与 font.getPaths(text,0,0,1000) 返回的 Path 顺序一致。
 */
export const LINTEL_CASES = [
    {
        id: 'marhaba',
        board: '门楣',
        title: '门楣 مرحبا —— 客户抬回、第四第五笔偏开的那块',
        text: 'مرحبا',
        acceptance: true,
        baseWidth: 1573.2,
        baseBoxes: [
            [39.1, -483.9, 222.7, 0.0],   // 第1笔 ا uni0627.fina
            [157.2, -164.1, 432.1, 168.5], // 第2笔 ب uni0628.medi
            [365.7, -296.4, 905.3, 0.0],   // 第3笔 ح uni062D.init
            [896.5, -140.6, 1294.4, 240.7], // 第4笔 ر uni0631.fina
            [1228.5, -272.9, 1534.2, 0.0], // 第5笔 م uni0645.init
        ],
        pulls: [
            {
                boundary: 3,
                pullUnits: 130,
                pair: ['uni062D.init', 'uni0631.fina'],
                note: '第3笔(ح)与第4笔(ر)配对收进 130 字体单位；第4、第5笔成组一起左靠，移动量相同。',
            },
        ],
        fixedBoxes: {
            3: [833.0, -140.6, 1231.0, 240.7],
            4: [1165.0, -272.9, 1470.7, 0.0],
        },
        fixedWidth: 1509.8,
        mondayRows: [
            { stroke: '第四笔', box: [833.0, -140.6, 1231.0, 240.7] },
            { stroke: '第五笔', box: [1165.0, -272.9, 1470.7, 0.0] },
        ],
    },
    {
        id: 'ra',
        board: '边角料 را',
        title: '三块没连成词的边角料之一：را（ا + 弯笔 ر）',
        text: 'را',
        acceptance: true,
        baseWidth: 485.8,
        baseBoxes: [
            [39.1, -482.9, 135.3, 2.9],  // 第1笔 ا uni0627（与已交货的 ا 同框）
            [121.1, -207.0, 448.2, 226.1], // 第2笔 ر uni0631（同一支弯笔）
        ],
        pulls: [
            {
                boundary: 1,
                pullUnits: 130,
                pair: ['uni0627', 'uni0631'],
                note: 'ا 与弯笔 ر 的配对收进 130 字体单位。',
            },
        ],
        fixedBoxes: {
            1: [57.6, -207.0, 384.8, 226.1],
        },
        fixedWidth: 422.4,
        mondayRows: [
            { stroke: '第二笔', box: [57.6, -207.0, 384.8, 226.1] },
        ],
    },
    {
        id: 'rgh',
        board: '边角料 رغ',
        title: '三块边角料之二：رغ（غ + 弯笔 ر），靠进去最多的一套',
        text: 'رغ',
        acceptance: true,
        baseWidth: 865.2,
        baseBoxes: [
            [39.1, -533.2, 554.7, 369.6], // 第1笔 غ uni063A（带尾坠）
            [500.5, -207.0, 827.6, 226.1], // 第2笔 ر uni0631
        ],
        pulls: [
            {
                boundary: 1,
                pullUnits: 300,
                pair: ['uni063A', 'uni0631'],
                note: 'غ 与弯笔 ر 的配对收进 300 字体单位（146.48px），三套里最大。',
            },
        ],
        fixedBoxes: {
            1: [354.0, -207.0, 681.2, 226.1],
        },
        fixedWidth: 718.8,
        mondayRows: [
            { stroke: '第二笔', box: [354.0, -207.0, 681.2, 226.1] },
        ],
    },
    {
        id: 'rm',
        board: '边角料 رم',
        title: '三块边角料之三：رم（م + 弯笔 ر）',
        text: 'رم',
        acceptance: false,
        crossCheck: '三块后一笔都是同一支弯笔，靠入量却是三套；رم 这套台账同样是 130 单位，' +
            '因落笔相位不同，尺寸单上左沿差记为 63.4（را/مرحبا 记为 63.5）。',
        baseWidth: 633.8,
        baseBoxes: [
            [33.2, -284.2, 294.9, 314.0], // 第1笔 م uni0645（与 سلام 首笔同框）
            [269.0, -207.0, 596.2, 226.1], // 第2笔 ر uni0631
        ],
        pulls: [
            {
                boundary: 1,
                pullUnits: 130,
                pair: ['uni0645', 'uni0631'],
                note: 'م 与弯笔 ر 的配对收进 130 字体单位。',
            },
        ],
        fixedBoxes: {
            1: [205.6, -207.0, 532.7, 226.1],
        },
        fixedWidth: 570.3,
        mondayRows: [],
    },
    {
        id: 'la',
        board: '木板 لا',
        title: '另一块木板：لا（特殊连写，两笔）',
        text: 'لا',
        acceptance: true,
        baseWidth: 542.0,
        baseBoxes: [
            [11.2, -538.1, 383.8, 1.0],    // 第1笔 ا uni0627.fina.postLamIni
            [203.1, -560.1, 498.0, 2.0],   // 第2笔 ل uni0644.init.preAlef
        ],
        pulls: [
            {
                boundary: 1,
                pullUnits: 95,
                pair: ['uni0627.fina.postLamIni', 'uni0644.init.preAlef'],
                note: '单独 لا 这对的配对收进 95 字体单位（46.39px）；上沿下沿不变，整笔左靠。',
            },
        ],
        fixedBoxes: {
            1: [156.7, -560.1, 451.7, 2.0],
        },
        fixedWidth: 495.6,
        mondayRows: [
            { stroke: '第二笔', box: [156.7, -560.1, 451.7, 2.0] },
        ],
    },
    {
        id: 'salam',
        board: 'سلام 中的 لا 段',
        title: '把 لا 放进 سلام：第三、第四笔一起挪，前两笔停原地',
        text: 'سلام',
        acceptance: false,
        crossCheck: '单词里的 ل 是 medi 形（uni0644.medi.preAlef），与单独 لا 的 init 形不同，' +
            '配对收进只有 57 字体单位（27.83px）；第四笔 س 随第三笔同量传播。' +
            '这证明错位记在相邻配对上、并沿链向后传播的规则。',
        baseWidth: 1419.4,
        baseBoxes: [
            [33.2, -284.2, 294.9, 314.0],   // 第1笔 م uni0645.init（保持）
            [346.2, -414.1, 682.6, -81.5],  // 第2笔 ا uni0627.fina.postLamMed（保持）
            [438.0, -478.0, 927.7, 58.1],   // 第3笔 ل uni0644.medi.preAlef
            [862.3, -286.6, 1369.1, 0.0],   // 第4笔 س uni0633.init（随第3笔挪）
        ],
        pulls: [
            {
                boundary: 2,
                pullUnits: 57,
                pair: ['uni0627.fina.postLamMed', 'uni0644.medi.preAlef'],
                note: 'سلام 中 ا->ل 配对收进 57 字体单位；boundary=2，第3、第4笔同量左靠。',
            },
        ],
        fixedBoxes: {
            2: [410.2, -478.0, 899.9, 58.1],
            3: [834.5, -286.6, 1341.3, 0.0],
        },
        fixedWidth: 1391.6,
        mondayRows: [],
    },
];

/**
 * 柜里已经交货、按现在外框继续使用的字（尺寸单钉在墙上）。
 * 这些不做任何错位调整，作为字体测量的回归基准。
 */
export const DELIVERED_BOARDS = [
    { id: 'beh', label: 'ب', text: 'ب', width: 734.9, boxes: [[42.0, -342.8, 690.9, 191.4]] },
    { id: 'reh', label: 'ر', text: 'ر', width: 311.5, boxes: [[-53.2, -207.0, 273.9, 226.1]] },
    { id: 'alef', label: 'ا', text: 'ا', width: 174.3, boxes: [[39.1, -482.9, 135.3, 2.9]] },
    {
        id: 'bar', label: 'بر', text: 'بر', width: 530.3,
        boxes: [
            [-48.8, -140.6, 349.1, 240.7],
            [283.2, -303.7, 489.3, 164.6],
        ],
    },
    {
        id: 'fi', label: 'في', text: 'في', width: 805.7,
        boxes: [
            [42.0, -100.1, 589.4, 434.1],
            [523.9, -537.1, 777.8, 0.0],
        ],
    },
    {
        id: 'mar', label: 'مر', text: 'مر', width: 627.9,
        boxes: [
            [-48.8, -140.6, 349.1, 240.7],
            [283.2, -272.9, 588.9, 0.0],
        ],
    },
];

/**
 * 由 baseBoxes 与 fixedBoxes 拼出调整后每一笔的期望外框（未列出的笔保持原样）。
 * @param {typeof LINTEL_CASES[number]} board
 * @returns {number[][]}
 */
export function expectedAdjustedBoxes(board) {
    return board.baseBoxes.map((box, index) => board.fixedBoxes[index] || box);
}
