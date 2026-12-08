// lintel-layout.mjs
//
// 门楣刻字的“错位”排版引擎（lintel-script-lab）。
//
// 店里用 test/fonts/Scheherazade-Bold.ttf，字号 1000，通过 opentype.js 的
// font.getPaths / glyph.getPath 把每一笔画出来，外框记 Path.getBoundingBox()
// 的 左、上、右、下（坐标已经按基线 y=0 翻转，上沿为负值），整行宽度记
// font.getAdvanceWidth()。
//
// 客户反馈门楣后半段偏开后， Workshop 的做法是把“相邻两笔配对”上的收进量
// 记成一个以字体单位（font units，upm=2048）表示的错位 pull：
//
//   - pull 记在配对 (strokes[boundary-1], strokes[boundary]) 上；
//   - boundary 是第一支被移动的笔的下标（即配对右侧那笔的下标）；
//   - 正数表示把 boundary 及其后所有笔整体向左靠 pull 个字体单位；
//   - 错位沿字链向后传播：后面每一笔的起点都跟着挪同一个累计量；
//   - 配对之间的前进步长（前一笔的 advance，含 kerning）同步减掉该错位，
//     所以整行 getAdvanceWidth 也正好收掉 pull * fontSize/unitsPerEm。
//
// 同一套错位也可以记在每笔的“入笔”上（entryPulls[i] 就是第 i 笔与其前一笔
// 配对的 pull）；每笔的“出笔”记录与之等价。本模块把两种记录都编译成同一套
// boundary pulls。
//
// 只依赖 opentype.js 的源码 ESM，node 直接运行或被 mocha 引用均可。

import { parse } from '../src/opentype.mjs';
import { readFileSync } from 'node:fs';

export const DEFAULT_FONT_URL = new URL('../test/fonts/Scheherazade-Bold.ttf', import.meta.url);
export const DEFAULT_FONT_SIZE = 1000;

/**
 * 加载门楣专用字体。
 * @param {URL|string} [fontPath]
 * @returns {import('../src/font.mjs').default}
 */
export function loadLintelFont(fontPath = DEFAULT_FONT_URL) {
    const url = fontPath instanceof URL ? fontPath : new URL(fontPath, import.meta.url);
    return parse(readFileSync(url));
}

/**
 * 与车间尺寸单一致的一位小数四舍五入（0.05 边界按常见的 half-up 处理）。
 * @param {number} value
 * @returns {number}
 */
export function round1(value) {
    return Math.round((value + Number.EPSILON) * 10) / 10;
}

/**
 * 把坐标格式化成尺寸单上的一位小数字符串，例如 0 -> "0.0"、-207 -> "-207.0"。
 * @param {number} value
 * @returns {string}
 */
export function format1(value) {
    const rounded = round1(value);
    return (Object.is(rounded, -0) ? 0 : rounded).toFixed(1);
}

/**
 * 把外框 {x1,y1,x2,y2} 或 [l,t,r,b] 格式化成 "左,上,右,下"。
 * @param {{x1:number,y1:number,x2:number,y2:number}|number[]} box
 * @returns {string}
 */
export function formatBox(box) {
    if (Array.isArray(box)) {
        return box.map(format1).join(',');
    }
    return [format1(box.x1), format1(box.y1), format1(box.x2), format1(box.y2)].join(',');
}

/**
 * 按字号测量一行字的每一笔。顺序与 font.getPaths(text,0,0,fontSize) 完全一致
 * （在本仓库的 opentype.js 中即 Bidi 塑形 + arabic init/medi/fina/rlig 替换后
 * 的视觉从左到右顺序），并额外保留每笔的落笔 x（pen）、advance 与 glyph 引用，
 * 便于按错位重新落位。
 *
 * @param {import('../src/font.mjs').default} font
 * @param {string} text
 * @param {object} [options]
 * @param {number} [options.fontSize=1000]
 * @param {object} [options.renderOptions] 透传给 getPaths/forEachGlyph 的渲染选项
 * @returns {{text:string,fontSize:number,unitsPerEm:number,scale:number,
 *            advanceWidth:number,advanceText:string,strokes:Array}}
 */
export function measureLine(font, text, options = {}) {
    const fontSize = options.fontSize ?? DEFAULT_FONT_SIZE;
    const renderOptions = Object.assign({}, font.defaultRenderOptions, options.renderOptions || {});
    const scale = fontSize / font.unitsPerEm;

    const glyphs = font.stringToGlyphs(text, renderOptions);
    const pens = [];
    font.forEachGlyph(text, 0, 0, fontSize, renderOptions, (_glyph, x) => {
        pens.push(x);
    });

    const strokes = [];
    for (let i = 0; i < glyphs.length; i += 1) {
        const glyph = glyphs[i];
        const path = glyph.getPath(pens[i], 0, fontSize, renderOptions, font);
        const box = path.getBoundingBox();
        strokes.push({
            index: i,
            glyphIndex: glyph.index,
            name: glyph.name || font.glyphIndexToName(glyph.index),
            glyph,
            penX: pens[i],
            advanceUnits: glyph.advanceWidth,
            advancePx: glyph.advanceWidth * scale,
            path,
            box,
            boxText: formatBox(box),
        });
    }

    const advanceWidth = font.getAdvanceWidth(text, fontSize, renderOptions);
    return {
        font,
        text,
        fontSize,
        unitsPerEm: font.unitsPerEm,
        scale,
        renderOptions,
        advanceWidth,
        advanceText: format1(advanceWidth),
        strokes,
    };
}

/**
 * 把“每笔入笔/出笔”式的错位记录编译成配对 pulls。
 *
 * @param {number} strokeCount 一笔的数量
 * @param {object} [ledger]
 * @param {Array<{boundary:number,pullUnits:number}>} [ledger.pulls] 配对式记录
 * @param {Object<number,number>} [ledger.entryPulls] 以“后一笔下标”为键的入笔收进量
 * @param {Object<number,number>} [ledger.exitPulls] 以“前一笔下标”为键的出笔收进量
 * @returns {Array<{boundary:number,pullUnits:number}>}
 */
export function compilePulls(strokeCount, ledger = {}) {
    const byBoundary = new Map();
    const add = (boundary, pullUnits, source) => {
        if (!Number.isInteger(boundary) || boundary < 1 || boundary >= strokeCount) {
            throw new RangeError(`错位配对下标越界: boundary=${boundary}（共 ${strokeCount} 笔）`);
        }
        if (!Number.isFinite(pullUnits) || pullUnits < 0) {
            throw new RangeError(`收进量必须是非负数字: ${pullUnits}`);
        }
        const existing = byBoundary.get(boundary);
        if (existing && existing.pullUnits !== pullUnits) {
            throw new Error(`配对 ${boundary - 1}->${boundary} 的错位记录不一致: ` +
                `${existing.pullUnits}(${existing.source}) vs ${pullUnits}(${source})`);
        }
        byBoundary.set(boundary, { boundary, pullUnits, source });
    };

    for (const pull of ledger.pulls || []) {
        add(pull.boundary, pull.pullUnits, 'pair');
    }
    for (const [key, units] of Object.entries(ledger.entryPulls || {})) {
        add(Number(key), units, 'entry');
    }
    for (const [key, units] of Object.entries(ledger.exitPulls || {})) {
        // 第 i 笔的出笔对应配对 (i, i+1)，即 boundary = i + 1
        add(Number(key) + 1, units, 'exit');
    }
    return [...byBoundary.values()].sort((a, b) => a.boundary - b.boundary);
}

/**
 * 按配对错位重新落位一行字。
 *
 * @param {ReturnType<measureLine>} line measureLine 的结果
 * @param {Array<{boundary:number,pullUnits:number}>|object} pulls 配对 pulls，
 *        或可被 compilePulls 编译的 ledger
 * @returns {object} 调整后的行（strokes 带新的 pen/box，advanceWidth 为新整行宽度）
 */
export function applyPairPulls(line, pulls) {
    const normalized = Array.isArray(pulls)
        ? pulls
        : compilePulls(line.strokes.length, pulls);

    const cumulativeUnits = new Array(line.strokes.length).fill(0);
    for (const pull of normalized) {
        for (let i = pull.boundary; i < line.strokes.length; i += 1) {
            cumulativeUnits[i] += pull.pullUnits;
        }
    }

    const adjustedStrokes = [];
    for (let i = 0; i < line.strokes.length; i += 1) {
        const stroke = line.strokes[i];
        const shiftPx = cumulativeUnits[i] * line.scale; // 正数 -> 向左
        const penXPrime = stroke.penX - shiftPx;
        const path = stroke.glyph.getPath(penXPrime, 0, line.fontSize, line.renderOptions, line.font);
        const box = path.getBoundingBox();

        // 调整后该笔之后的前进步长（px）。配对错位从配对左侧那笔的步长里扣除，
        // 因此下游每一笔的起点与整行宽度都随之改变。
        let stepPxPrime = null;
        if (i < line.strokes.length - 1) {
            const nextPenBase = line.strokes[i + 1].penX;
            const nextCumulative = cumulativeUnits[i + 1] * line.scale;
            const nextPenPrime = nextPenBase - nextCumulative;
            stepPxPrime = nextPenPrime - penXPrime;
        }

        adjustedStrokes.push({
            ...stroke,
            penX: penXPrime,
            basePenX: stroke.penX,
            shiftUnits: cumulativeUnits[i],
            shiftPx,
            stepPxPrime,
            path,
            box,
            boxText: formatBox(box),
        });
    }

    const totalPullUnits = cumulativeUnits[line.strokes.length - 1] || 0;
    const advanceWidthPrime = line.advanceWidth - totalPullUnits * line.scale;

    return {
        ...line,
        pulls: normalized,
        cumulativeUnits,
        strokes: adjustedStrokes,
        advanceWidth: advanceWidthPrime,
        advanceText: format1(advanceWidthPrime),
    };
}

/**
 * 反解：给定某支被移动笔调整后记录的左沿（尺寸单上的一位小数），
 * 扫描字体单位整数收进量，返回所有能复现该左沿的 pull 值。
 * 车间这批板子的每个目标左沿都只有唯一解，且与配对台账一致。
 *
 * @param {ReturnType<measureLine>} line
 * @param {number} boundary 第一支被移动笔的下标
 * @param {number} targetLeft 目标左沿（1000 字号坐标，已四舍五入到 0.1）
 * @param {object} [options]
 * @param {number} [options.maxUnits=2000]
 * @returns {number[]}
 */
export function solvePullUnits(line, boundary, targetLeft, options = {}) {
    const maxUnits = options.maxUnits ?? 2000;
    const solutions = [];
    for (let units = 0; units <= maxUnits; units += 1) {
        const adjusted = applyPairPulls(line, [{ boundary, pullUnits: units }]);
        if (round1(adjusted.strokes[boundary].box.x1) === round1(targetLeft)) {
            solutions.push(units);
        }
    }
    return solutions;
}

/**
 * 便捷组合：加载字体 -> 测量 -> 应用台账 -> 返回调整结果。
 * @param {string} text
 * @param {Array|object} pullsOrLedger
 * @param {object} [options]
 */
export function layoutLintelLine(text, pullsOrLedger, options = {}) {
    const font = options.font || loadLintelFont(options.fontPath);
    const line = measureLine(font, text, options);
    return applyPairPulls(line, pullsOrLedger);
}
