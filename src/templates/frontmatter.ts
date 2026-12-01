import {
  type Block,
  type BlockExtender,
  type Flow,
  type LabelMap,
  p,
  type TextStyle,
  vspace,
} from "@minitype/minitype";
import { fontSizes, gothicFont } from "./styles/font.js";
import {
  chapterTop,
  h1Style,
  horizontalPadding,
  nombreTop,
  paragraphStyle,
  textTop,
  textWidth,
  toRoman,
} from "./styles/index.js";

/**
 * 本文の先頭ブロックの ID．本文のページ番号はこのブロックのページを 1 とする．
 */
export const MAIN_START = "main-start";

/**
 * 付録の見出しの ID の接頭辞．見出し番号の書式の判定に用いる．
 */
export const APPENDIX_HEADING_PREFIX = "appendix-heading-";

/**
 * 付録の章番号（1 → A，2 → B，...）を返す．
 */
export const appendixLetter = (chapter: number) => {
  return String.fromCharCode(64 + chapter);
};

/**
 * 節・小節の番号（「1.2」．付録では「A.2」）を返す．
 */
export const sectionNumber = (number: number[], appendix: boolean) => {
  return [
    appendix ? appendixLetter(number[0]) : number[0],
    ...number.slice(1),
  ].join(".");
};

/**
 * 中央揃えの段落のスタイルを返す．
 */
export const centered = (
  metrics: { size: number; lineHeight: number },
  extra?: Partial<TextStyle>,
): Partial<TextStyle> => {
  return {
    ...paragraphStyle,
    size: metrics.size,
    lineHeight: metrics.lineHeight,
    firstIndent: 0,
    align: "center",
    ...extra,
  };
};

// ------
// 概要
// ------

/**
 * サンプル（概要が 6 行）における「概要」の上端の位置（実測値）．
 */
const ABSTRACT_HEADING_TOP = 97.79;
const ABSTRACT_SAMPLE_LINES = 6;

/**
 * 概要のページを生成する．
 * 概要は上下中央に配置するため，概要の行数に応じて，行数の差の半分だけ開始位置をずらす．
 * @param lineCount 概要の本文の行数（前回の組版結果から求める）．
 */
export const abstractPage = (
  body: (Block | BlockExtender)[],
  lineCount: number,
): (Block | BlockExtender)[] => {
  const headingTop = Math.max(
    ABSTRACT_HEADING_TOP -
      ((lineCount - ABSTRACT_SAMPLE_LINES) * fontSizes.base.lineHeight) / 2,
    textTop,
  );
  return [
    vspace(headingTop - textTop),
    {
      ...p([["概要"]], centered(fontSizes.base, { font: gothicFont })),
      id: "abstract-heading",
    },
    // 5mm 空けて本文が続く
    vspace(5),
    {
      type: "box",
      id: "abstract-body",
      blocks: body,
      style: { splitable: true },
    } as Block,
  ];
};

// ------
// ページ番号・章見出し
// ------

/**
 * startId のブロックがあるページを 1 としたページ番号を返す．求められない場合は undefined を返す．
 */
export const pageNumber = (
  labels: LabelMap,
  pageIndex: number | null | undefined,
  startId: string,
) => {
  const start = labels.block.id[startId]?.pageIndex;
  return pageIndex === null ||
    pageIndex === undefined ||
    start === null ||
    start === undefined
    ? undefined
    : pageIndex - start + 1;
};

/**
 * 章見出しの前の空きを生成する．章見出しは改ページ後のページ先頭に置かれるため，
 * ページの上端からの位置を vspace で指定する．
 */
export const chapterSpace = () => {
  return vspace(chapterTop - textTop);
};

/**
 * 章見出しと同じ体裁の番号なし見出しを生成する．
 */
export const unnumberedChapter = (title: string, id: string): Block[] => {
  return [
    chapterSpace(),
    {
      type: "text",
      textType: "h1",
      lines: [[title]],
      unnumbered: true,
      id,
      style: h1Style,
    },
  ];
};

// ------
// ノンブル
// ------

/**
 * ページ下端中央のノンブルを生成する．
 * @param style arabic（1, 2, 3）または roman（i, ii, iii）．
 */
export const nombre = (style: "arabic" | "roman", startId: string): Flow => {
  return {
    type: "flow",
    position: "page",
    inlineOffset: horizontalPadding,
    blockOffset: nombreTop,
    inlineSize: textWidth,
    blocks: [
      p(
        [
          [
            {
              type: "inlineExtender",
              function: ({ labels, location }) => {
                const number = pageNumber(
                  labels,
                  labels.block.id[location.current.id ?? ""]?.pageIndex,
                  startId,
                );
                return [
                  number === undefined
                    ? "?"
                    : style === "roman"
                      ? toRoman(number)
                      : String(number),
                ];
              },
            },
          ],
        ],
        { ...paragraphStyle, firstIndent: 0, align: "center" },
      ),
    ],
  };
};
