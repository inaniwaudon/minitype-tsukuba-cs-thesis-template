import {
  command,
  type DocumentStyle,
  type Gap,
  gray,
  hbox,
  type InlineOrExtender,
  type ListStyle,
  physical,
  pt,
  ratio,
  type TextStyle,
} from "@minitype/minitype";
import {
  gothicFont,
  italicFont,
  leading,
  mathSymbolFont,
  minchoFont,
  sizes,
  ttFont,
} from "./styles/font.js";
import { tpt } from "./styles/utils.js";

// ------
// 単位
// ------

export const black = gray(0);

// ------
// 版面
// ------

/** A4 の用紙寸法（mm）． */
const paper = { width: 210, height: 297 };

/**
 * 版面の幅（全角 41 文字分）．
 * 文字幅の合計との浮動小数点の誤差で 41 文字目が溢れないよう，わずかな余裕を加える．
 */
export const textWidth = 41 * sizes.normalsize.size + 1e-6;

/**
 * 版面の左端．左右の余白が等しくなるよう，版面を用紙の中央に置く．
 * サンプル（1in + \oddsidemargin 0.1in）よりも約 1.15 mm 右に寄る．
 */
export const textLeft = (paper.width - textWidth) / 2;

/** 版面の上端（1in + \topmargin 0in + \headheight 12pt + \headsep 25pt）． */
export const textTop = pt(72) + tpt(12 + 25);

/** \textheight． */
export const textHeight = tpt(597);

/** 章見出し（\chapter，\chapter*）の上端の位置（実測値）． */
export const chapterTop = pt(147.79);

/** ページ番号（ノンブル）の上端の位置（実測値）． */
export const nombreTop = pt(724.24);

type Metrics = { size: number; lineHeight: number };

// ------
// スタイル
// ------

export const paragraphStyle: Partial<TextStyle> = {
  font: minchoFont,
  size: sizes.normalsize.size,
  lineHeight: sizes.normalsize.lineHeight,
  firstIndent: sizes.normalsize.size,
  align: "justify",
};

/** 見出しのスタイル．行送りは単独行の見出しでは用いられない． */
const headingStyle = (
  metrics: Metrics,
  needspace: number,
): Partial<TextStyle> => ({
  font: gothicFont,
  size: metrics.size,
  lineHeight: metrics.lineHeight,
  firstIndent: 0,
  align: "left",
  needspace,
});

export const h1Style = headingStyle(sizes.huge, 0);
const h2Style = headingStyle(sizes.Large, sizes.normalsize.lineHeight * 2);
const h3Style = headingStyle(sizes.large, sizes.normalsize.lineHeight * 2);
const h4Style = headingStyle(sizes.normalsize, sizes.normalsize.lineHeight * 2);

export const captionStyle: Partial<TextStyle> = {
  ...paragraphStyle,
  firstIndent: 0,
  // LaTeX の \@makecaption と同様に，1 行に収まる場合は中央揃えとする．
  align: (_, lineCount) => (lineCount === 1 ? "center" : "justify"),
};

// 見出し前後の空き．\section 等は前に 1.5\Cvs，後に 0.5\Cvs の空きを入れる．
const sectionBefore = 1.5 * sizes.normalsize.lineHeight;
const sectionAfter = 0.5 * sizes.normalsize.lineHeight;

/** 章見出しの後の空き（3\Cvs）． */
export const chapterAfter = 3 * sizes.normalsize.lineHeight;

const headingGaps = (type: "h2" | "h3" | "h4"): Gap[] => [
  ["fallback", type, sectionBefore],
  [type, "fallback", sectionAfter],
  ["h1", type, chapterAfter],
];

// ------
// リスト（itemize，enumerate）
// ------

/** 欧文 1em（10.95pt）． */
export const latinEm = tpt(11);

/** \leftmargini–iii（jreport，11pt，1 段組）． */
export const leftMargins = [2.5 * latinEm, 2.2 * latinEm, 1.87 * latinEm];

/** \labelsep． */
export const labelSep = 0.5 * latinEm;

const toAlpha = (n: number) => String.fromCharCode(0x60 + n);

/** ローマ数字（小文字）． */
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

/** \labelitemi–iii（\textbullet，\textendash，\textasteriskcentered）． */
const itemLabels: InlineOrExtender[] = [
  command("∙", { style: { font: mathSymbolFont } }),
  command("–", { style: { font: gothicFont } }),
  command("∗", { style: { font: mathSymbolFont } }),
];

/** \labelenumi–iii（1.，(a)，i.）． */
const enumLabel = (level: number, index: number) => {
  return level === 0
    ? `${index}.`
    : level === 1
      ? `(${toAlpha(index)})`
      : `${toRoman(index)}.`;
};

/**
 * リストの項目のスタイル．LaTeX と同様に，ラベルを \leftmargin − \labelsep の位置で右揃えとする．
 */
const listStyle = (
  level: number,
  ordered: boolean,
): Partial<TextStyle & ListStyle> => {
  const indent = leftMargins.slice(0, level + 1).reduce((sum, m) => sum + m, 0);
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

// リストの前後（\topsep + \partopsep）と項目間（\itemsep + \parsep）の空き
const listGaps: Gap[] = (() => {
  const types = [
    ["li1", "ol1"],
    ["li2", "ol2"],
    ["li3", "ol3"],
  ];
  const gaps: Gap[] = [];
  const outerSep = [9, 4.5, 2.5];
  types.forEach((level, i) => {
    for (const a of level) {
      for (const b of level) {
        gaps.push([a, b, tpt(outerSep[i])]);
      }
      // 入れ子のリストの開始（内側の \topsep）と終了
      for (const b of types[i + 1] ?? []) {
        gaps.push([a, b, tpt(outerSep[i + 1])]);
        gaps.push([b, a, tpt(outerSep[i])]);
      }
    }
  });
  return gaps;
})();

/** 同じ位置（上端・下端）に置かれたフロートの間（\floatsep 12pt）． */
const floatGaps: Gap[] = ["t", "b"].flatMap((placement) =>
  ["figure", "table"].flatMap((a) =>
    ["figure", "table"].map(
      (b): Gap => [`${a}-${placement}`, `${b}-${placement}`, tpt(12)],
    ),
  ),
);

const envBefore = tpt(9);
const envAfter = tpt(9);

// 本文の段落やキャプションの下端には行間が含まれるため，図表との空きはその分を差し引く．
const gaps: Gap[] = [
  ["h1", "fallback", chapterAfter],
  ...headingGaps("h2"),
  ...headingGaps("h3"),
  ...headingGaps("h4"),

  // 説明リスト
  ["fallback", "description", envBefore],
  ["description", "fallback", envAfter],
  // フロートと本文の間（\textfloatsep 20pt minus 4pt）
  ["table-t", "fallback", tpt(20) + leading],
  ["figure-t", "fallback", tpt(20)],
  ...["figure-b", "table-b"].map(
    (b): Gap => ["fallback", b, tpt(16) - leading],
  ),
  ...floatGaps,

  // 本文中の図表（前後に \intextsep 12pt）
  ...["figure-h", "table-h"].map(
    (b): Gap => ["fallback", b, tpt(12) - leading],
  ),
  ["figure-h", "fallback", tpt(12)],
  ["table-h", "fallback", tpt(12) + leading],
  // リスト・verbatim 環境の前後
  ["fallback", "list", envBefore],
  ["list", "fallback", envAfter + leading],
  ["list", "list", envAfter],
  ["fallback", "code", envBefore],
  ["code", "fallback", envAfter + leading],
  ...listGaps,
  ["h2", "h3", sectionBefore],
  ["h3", "h4", sectionBefore],
];

export const documentStyle: Partial<DocumentStyle> = {
  size: "A4",
  padding: physical(
    textTop,
    paper.width - textLeft - textWidth,
    paper.height - textTop - textHeight,
    textLeft,
  ),
  block: {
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
    // verbatim 環境（タイプライタ体，本文と同じ行送り）
    code: {
      ...paragraphStyle,
      font: ttFont,
      firstIndent: 0,
      align: "left",
    },
    // 脚注（\footnotesize：9pt，行送り 11pt）
    footnote: {
      ...paragraphStyle,
      size: tpt(9),
      lineHeight: tpt(11),
      indent: tpt(1.8 * 9),
      firstIndent: -tpt(1.8 * 9),
      separatorWidth: ratio(0.4),
      separatorLineWidth: tpt(0.4),
      separatorOffset: tpt(2.6),
    },
  },
  command: {
    b: { font: gothicFont },
    em: { font: italicFont },
    c: { font: ttFont },
  },
  gaps,
};
