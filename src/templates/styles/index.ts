import {
  type BlockStyleRecord,
  type CommandStyleRecord,
  command,
  type DocumentStyle,
  gray,
  hbox,
  type InlineOrExtender,
  type ListStyle,
  pageSizeToSize,
  physical,
  pt,
  ratio,
  type TextStyle,
} from "@minitype/minitype";
import {
  fontSizes,
  gothicFont,
  italicFont,
  mathSymbolFont,
  minchoFont,
  ttFont,
} from "./font.js";
import { gaps } from "./gap.js";

type Metrics = { size: number; lineHeight: number };

export const black = gray(0);
export const lineWidth = 0.15;

// ------
// 版面
// ------

/**
 * 版面の幅（全角 41 文字分）．
 */
export const textWidth = 41 * fontSizes.base.size + 1e-6;

const paperSize = pageSizeToSize("A4");
export const horizontalPadding = (paperSize.width - textWidth) / 2;
export const textTop = 38;
export const textHeight = 210;

/**
 * 章見出しの上端の位置．
 */
export const chapterTop = 52;

/**
 * ページ番号（ノンブル）の上端の位置．
 */
export const nombreTop = 256;

// ------
// スタイル
// ------

export const paragraphStyle: Partial<TextStyle> = {
  font: minchoFont,
  size: fontSizes.base.size,
  lineHeight: fontSizes.base.lineHeight,
  firstIndent: fontSizes.base.size,
  align: "justify",
};

/**
 * 見出しのスタイルを返す．
 */
const headingStyle = (
  metrics: Metrics,
  needspace: number,
): Partial<TextStyle> => {
  return {
    font: gothicFont,
    size: metrics.size,
    lineHeight: metrics.lineHeight,
    firstIndent: 0,
    align: "left",
    needspace,
  };
};

export const h1Style = headingStyle(fontSizes.xxxl, 0);
const h2Style = headingStyle(fontSizes.xl, fontSizes.base.lineHeight * 2);
const h3Style = headingStyle(fontSizes.large, fontSizes.base.lineHeight * 2);
const h4Style = headingStyle(fontSizes.base, fontSizes.base.lineHeight * 2);

export const captionStyle: Partial<TextStyle> = {
  ...paragraphStyle,
  firstIndent: 0,
  align: (_, lineCount) => (lineCount === 1 ? "center" : "justify"),
};

// ------
// リスト
// ------

export const leftMargins = [
  2.5 * fontSizes.base.size,
  2.2 * fontSizes.base.size,
  1.9 * fontSizes.base.size,
];

export const labelSep = 0.5 * fontSizes.base.size;

/**
 * 数値をアルファベット（小文字）に変換する．
 */
const toAlpha = (value: number) => {
  return String.fromCharCode(0x60 + value);
};

/**
 * 数値をローマ数字（小文字）に変換する．
 */
export const toRoman = (value: number) => {
  const numerals: [number, string][] = [
    [1000, "m"],
    [900, "cm"],
    [500, "d"],
    [400, "cd"],
    [100, "c"],
    [90, "xc"],
    [50, "l"],
    [40, "xl"],
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
  ];
  let rest = value;
  let result = "";
  for (const [amount, numeral] of numerals) {
    while (rest >= amount) {
      result += numeral;
      rest -= amount;
    }
  }
  return result;
};

const itemLabels: InlineOrExtender[] = [
  command("∙", { style: { font: mathSymbolFont } }),
  command("–", { style: { font: gothicFont } }),
  command("∗", { style: { font: mathSymbolFont } }),
];

const enumLabel = (level: number, index: number) => {
  return level === 0
    ? `${index}.`
    : level === 1
      ? `(${toAlpha(index)})`
      : `${toRoman(index)}.`;
};

/**
 * リストの項目のスタイルを返す．
 * LaTeX と同様に，ラベルを \leftmargin − \labelsep の位置で右揃えとする．
 */
const listStyle = (
  level: number,
  ordered: boolean,
): Partial<TextStyle & ListStyle> => {
  const indent = leftMargins
    .slice(0, level + 1)
    .reduce((sum, margin) => sum + margin, 0);

  return {
    ...paragraphStyle,
    indent,
    firstIndent: -leftMargins[level],
    marker: (_, indices) =>
      hbox(
        leftMargins[level],
        [
          ordered
            ? enumLabel(level, indices[level] ?? indices.at(-1) ?? 1)
            : itemLabels[level],
          hbox(labelSep, []),
        ],
        { align: "right" },
      ),
  };
};

const blockStyle: BlockStyleRecord = {
  paragraph: paragraphStyle,
  h1: h1Style,
  h2: h2Style,
  h3: h3Style,
  h4: h4Style,
  caption: captionStyle,
  li1: listStyle(0, false),
  li2: listStyle(1, false),
  li3: listStyle(2, false),
  ol1: listStyle(0, true),
  ol2: listStyle(1, true),
  ol3: listStyle(2, true),
  code: {
    ...paragraphStyle,
    font: ttFont,
    firstIndent: 0,
    align: "left",
  },
  footnote: {
    ...paragraphStyle,
    size: pt(9),
    lineHeight: pt(11),
    indent: 6,
    firstIndent: -6,
    separatorWidth: ratio(0.4),
    separatorLineWidth: lineWidth,
    separatorOffset: 1,
  },
};

const commandStyle: CommandStyleRecord = {
  b: { font: gothicFont },
  em: { font: italicFont },
  c: { font: ttFont },
};

export const documentStyle: Partial<DocumentStyle> = {
  size: "A4",
  padding: physical(
    textTop,
    horizontalPadding,
    paperSize.height - textTop - textHeight,
    horizontalPadding,
  ),
  block: blockStyle,
  command: commandStyle,
  gaps,
};
