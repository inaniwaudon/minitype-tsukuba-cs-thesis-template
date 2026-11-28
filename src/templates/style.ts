import {
  type CompositeFont,
  command,
  type DocumentStyle,
  em,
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

// ------
// 単位
// ------

/** TeX の pt（1/72.27 in）を mm に変換する． */
export const tpt = (value: number) => value * (25.4 / 72.27);

/** PDF の pt（1/72 in，LaTeX の bp）を mm に変換する． */
export const bp = pt;

// ------
// 色
// ------

export const black = gray(0);

// ------
// フォント
// ------

/**
 * pLaTeX の jis.tfm では，和文の全角幅（1zw）が指定サイズの 0.962216 倍となる．
 * minitype のフォントサイズは和文の全角幅を指すため，欧文はその逆数倍に拡大する．
 */
const JFM_SCALE = 0.962216;
const latinScale = em(1 / JFM_SCALE);

/** ASCII の空白・記号類は既定では欧文クラスに含まれないため，個別に欧文フォントを割り当てる． */
const asciiChars = (font: string) =>
  Object.fromEntries(
    Array.from({ length: 0x7f - 0x20 }, (_, i) => [
      String.fromCharCode(0x20 + i),
      { font, scale: latinScale },
    ]),
  );

/** ASCII の印字可能文字（欧文フォントで組む文字）かどうか． */
export const isAscii = (char: string) => /^[\x21-\x7e]/.test(char);

/** 和文の全角幅 size（mm）に対応する欧文の大きさ（mm）． */
export const latinSize = (size: number) => size / JFM_SCALE;

/** 欧文の記号のうち，ASCII 以外のもの（引用符，ダッシュ，チルダアクセント等）． */
const latinSymbols = (font: string) =>
  Object.fromEntries(
    ["“", "”", "‘", "’", "–", "—", "˜", " "].map((char) => [
      char,
      { font, scale: latinScale },
    ]),
  );

/** 本文（明朝＋Times）． */
export const minchoFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyretermes-regular", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-regular"),
    ...latinSymbols("texgyretermes-regular"),
  },
};

/** 太字（\bfseries：ゴシック＋Times Bold）． */
export const gothicFont: CompositeFont = {
  default: { font: "HaranoAjiGothic-Medium" },
  latin: { font: "texgyretermes-bold", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-bold"),
    ...latinSymbols("texgyretermes-bold"),
  },
};

/** イタリック体（\em，\it）．和文は明朝のまま組む． */
export const italicFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyretermes-italic", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-italic"),
    ...latinSymbols("texgyretermes-italic"),
  },
};

/**
 * タイプライタ体（\tt：Courier）．
 * サンプルでは `{\tt $\backslash$maketitle}` のように逆斜線を数式で記述しているため，
 * 逆斜線のみ Computer Modern の数式記号（Latin Modern Math）で組む．
 */
export const ttFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyrecursor-regular", scale: latinScale },
  chars: {
    ...asciiChars("texgyrecursor-regular"),
    "\\": { font: "latinmodern-math", scale: latinScale },
  },
};

/** 数式記号（逆斜線等）． */
export const mathSymbolFont: CompositeFont = {
  default: { font: "latinmodern-math", scale: latinScale },
};

/**
 * LaTeX のフォントサイズ（\@setfontsize の第 1 引数，第 2 引数）．
 * size は minitype に指定する和文の全角幅（mm），lineHeight は行送り（mm）．
 */
const fontSize = (size: number, baselineskip: number) => ({
  size: tpt(size * JFM_SCALE),
  lineHeight: tpt(baselineskip),
});

/** jsize11.clo に定義されたフォントサイズ． */
export const sizes = {
  normalsize: fontSize(10.95, 15.5),
  large: fontSize(12, 17),
  Large: fontSize(14.4, 21),
  LARGE: fontSize(17.28, 25),
  huge: fontSize(20.74, 28),
};

/**
 * minitype は行の上端を全角の字面の上端に揃え，ベースラインは上端から 0.88 em の位置にある．
 * ベースラインの位置を基準とした指定を minitype の行の上端に変換するために用いる．
 */
export const ascent = (size: number) => 0.88 * size;

/** pLaTeX の \xkanjiskip（和欧文間のアキ）．文字の大きさによらず一定である． */
export const xkanjiskip = tpt(2.40553);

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
export const textTop = bp(72) + tpt(12 + 25);

/** \textheight． */
export const textHeight = tpt(597);

/** \topskip．ページ先頭の行のベースラインは，版面の上端からこの位置に置かれる． */
export const topskip = tpt(8.51457);

/** \parindent（1zw）． */
export const parindent = sizes.normalsize.size;

const body = sizes.normalsize;

/**
 * minitype の版面の上端．
 * ページ先頭に置いた本文の行のベースラインが，LaTeX と同じく \textTop + \topskip となるようにする．
 */
export const pageTop = textTop + topskip - ascent(body.size);

/**
 * minitype の版面の下端．
 * LaTeX では最終行のベースラインが \textheight の下端を超えないため，
 * 行の下端（ベースライン + 行送りの残り）までを版面とする．
 */
export const pageBottom =
  textTop + textHeight + body.lineHeight - ascent(body.size);

/** 本文の行のベースラインより下の行送り（minitype の行の下端までの距離）． */
const leadingBelow = body.lineHeight - ascent(body.size);

/** 章見出し（\chapter，\chapter*）のベースラインの位置（実測値）． */
export const chapterBaseline = bp(165.29);

/** ページ番号（ノンブル）のベースラインの位置（実測値）． */
export const nombreBaseline = bp(733.52);

// ------
// 垂直方向の間隔
// ------

type Metrics = { size: number; lineHeight: number };

/**
 * ブロック A の最終行のベースラインから，ブロック B の先頭行のベースラインまでの距離を
 * distance とするための gap（mm）を返す．
 */
export const gapBetween = (distance: number, a: Metrics, b: Metrics) => {
  return distance - a.lineHeight - ascent(b.size) + ascent(a.size);
};

// ------
// スタイル
// ------

export const paragraphStyle: Partial<TextStyle> = {
  font: minchoFont,
  size: body.size,
  lineHeight: body.lineHeight,
  firstIndent: parindent,
  align: "justify",
  effects: [{ type: "fill", color: black }],
};

/** 見出しのスタイル．行送りは単独行の見出しでは用いられない． */
const headingStyle = (
  metrics: Metrics,
  needspace: number,
): Partial<TextStyle> => ({
  ...paragraphStyle,
  font: gothicFont,
  size: metrics.size,
  lineHeight: metrics.lineHeight,
  firstIndent: 0,
  align: "left",
  needspace,
});

export const chapterStyle = headingStyle(sizes.huge, 0);
const sectionStyle = headingStyle(sizes.Large, body.lineHeight * 2);
const subsectionStyle = headingStyle(sizes.large, body.lineHeight * 2);
const subsubsectionStyle = headingStyle(body, body.lineHeight * 2);

export const captionStyle: Partial<TextStyle> = {
  ...paragraphStyle,
  firstIndent: 0,
  // LaTeX の \@makecaption と同様に，1 行に収まる場合は中央揃えとする．
  align: (_, lineCount) => (lineCount === 1 ? "center" : "justify"),
};

/** \Cvs（本文の行送り）． */
export const Cvs = body.lineHeight;

// 見出し前後の間隔（ベースライン間の距離）．
// \section 等は前に 1.5\Cvs，後に 0.5\Cvs の空きを入れる．
const sectionBefore = 1.5 * Cvs;
const sectionAfter = 0.5 * Cvs;

/** 章見出しのベースラインから本文の先頭行のベースラインまでの距離（3\Cvs + 行送り）． */
export const chapterAfter = 3 * Cvs + body.lineHeight;

const headingGaps = (type: "h2" | "h3" | "h4", metrics: Metrics): Gap[] => [
  [
    "fallback",
    type,
    gapBetween(sectionBefore + metrics.lineHeight, body, metrics),
  ],
  [type, "fallback", gapBetween(sectionAfter + body.lineHeight, metrics, body)],
  ["h1", type, gapBetween(chapterAfter, sizes.huge, metrics)],
];

// ------
// リスト（itemize，enumerate）
// ------

/** 欧文 1em（10.95pt）． */
export const latinEm = tpt(10.95);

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
const enumLabel = (level: number, index: number) =>
  level === 0
    ? `${index}.`
    : level === 1
      ? `(${toAlpha(index)})`
      : `${toRoman(index)}.`;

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
const listGaps = (): Gap[] => {
  const item = (extra: number) => gapBetween(Cvs + tpt(extra), body, body);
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
        gaps.push([a, b, item(outerSep[i])]);
      }
      // 入れ子のリストの開始（内側の \topsep）と終了
      for (const b of types[i + 1] ?? []) {
        gaps.push([a, b, item(outerSep[i + 1])]);
        gaps.push([b, a, item(outerSep[i])]);
      }
    }
  });
  return gaps;
};

/** 和文文字の深さ（jis.tfm，10.95pt）． */
const JAPANESE_DEPTH = 1.52045;

/** 同じ位置（上端・下端）に置かれたフロートの間（\floatsep 12pt）． */
const floatGaps = (): Gap[] =>
  ["t", "b"].flatMap((placement) =>
    ["figure", "table"].flatMap((a) =>
      ["figure", "table"].map(
        (b): Gap => [`${a}-${placement}`, `${b}-${placement}`, tpt(12)],
      ),
    ),
  );

export const documentStyle: Partial<DocumentStyle> = {
  size: "A4",
  padding: physical(
    pageTop,
    paper.width - textLeft - textWidth,
    paper.height - pageBottom,
    textLeft,
  ),
  block: {
    paragraph: paragraphStyle,
    h1: chapterStyle,
    h2: sectionStyle,
    h3: subsectionStyle,
    h4: subsubsectionStyle,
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
      size: tpt(9 * JFM_SCALE),
      lineHeight: tpt(11),
      indent: tpt(1.8 * 9),
      firstIndent: -tpt(1.8 * 9),
      separatorWidth: ratio(0.4),
      separatorLineWidth: tpt(0.4),
      separatorLineColor: black,
      separatorOffset: tpt(2.6),
    },
  },
  command: {
    b: { font: gothicFont },
    em: { font: italicFont },
    c: { font: ttFont },
  },
  gaps: [
    ["h1", "fallback", gapBetween(chapterAfter, sizes.huge, body)],
    ...headingGaps("h2", sizes.Large),
    ...headingGaps("h3", sizes.large),
    ...headingGaps("h4", body),
    // 説明リスト（前後に \topsep，前に空行がある場合は \partopsep を加える）
    ["fallback", "description", gapBetween(Cvs + tpt(9 + 3), body, body)],
    ["description", "fallback", gapBetween(Cvs + tpt(9), body, body)],
    // フロートと本文の間（\textfloatsep 20pt minus 4pt 等．一部は実測値）
    ["table-t", "fallback", bp(22.36)],
    ["figure-t", "fallback", tpt(20 + 8.51457 + 1.52) - body.lineHeight],
    ["fallback", "figure-b", tpt(16) - leadingBelow],
    ["fallback", "table-b", tpt(16) - leadingBelow],
    ...floatGaps(),
    // 本文中の図表（前後に \intextsep 12pt．前の行の深さ・後の行の \baselineskip を考慮する）
    ["fallback", "figure-h", tpt(12 + JAPANESE_DEPTH) - leadingBelow],
    ["fallback", "table-h", tpt(12 + JAPANESE_DEPTH) - leadingBelow],
    [
      "figure-h",
      "fallback",
      tpt(12) + Cvs - ascent(body.size) - (leadingBelow - tpt(JAPANESE_DEPTH)),
    ],
    ["table-h", "fallback", tpt(12) + Cvs - ascent(body.size)],
    // リスト・verbatim 環境の前後（前に空行がある場合の \topsep + \partopsep，後に \topsep）
    ["fallback", "list", gapBetween(Cvs + tpt(9 + 3), body, body)],
    ["list", "fallback", gapBetween(Cvs + tpt(9), body, body)],
    ["list", "list", gapBetween(Cvs + tpt(9), body, body)],
    ["fallback", "code", gapBetween(Cvs + tpt(9 + 3), body, body)],
    ["code", "fallback", gapBetween(Cvs + tpt(9), body, body)],
    ...listGaps(),
    [
      "h2",
      "h3",
      gapBetween(
        sectionBefore + sizes.large.lineHeight,
        sizes.Large,
        sizes.large,
      ),
    ],
    [
      "h3",
      "h4",
      gapBetween(sectionBefore + body.lineHeight, sizes.large, body),
    ],
  ],
};
