import {
  type Block,
  type BlockExtender,
  em,
  type Flow,
  fbr,
  hbox,
  type InlineOrExtender,
  type LabelMap,
  p,
  pt,
  type TextStyle,
  vspace,
} from "@minitype/minitype";
import { thesis } from "../info.js";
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
 * 付録の章番号（\Alph：1 → A，2 → B，...）を返す．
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

// ------
// 表紙
// ------

/**
 * 表紙の各行の位置（実測値）．
 * header はページの上端から 1 行目の上端まで，それ以外は前の行の下端から次の行の上端までの空き．
 */
const coverSpaces = {
  /** 「筑波大学大学院博士課程」． */
  header: 51.4,
  /** 見出し 3 行の間（\vspace{5mm} を含む）． */
  headerGap: 3.1,
  /** 見出しから題目まで． */
  title: 25.7,
  /** 題目の最終行から著者名まで． */
  author: 46.1,
  /** 著者名から学位まで． */
  degree: 2.2,
  /** 学位から学位プログラム名まで． */
  program: 2.3,
  /** 学位プログラム名から指導教員まで． */
  advisor: 7.1,
  /** 指導教員から年月まで． */
  date: 7.1,
};

/**
 * 中央揃えの段落のスタイルを返す．
 */
const centered = (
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

/**
 * 表紙を生成する．版面の幅で中央揃えとする．
 */
export const cover = (): Flow => {
  const { xl, xxl, xxxl } = fontSizes;
  // 題目は \baselineskip 1.5em で組む
  const titleMetrics = { size: xxxl.size, lineHeight: pt(1.5 * 20.74) };
  const titleLines = thesis.title.split("\n");

  const blocks: Block[] = [];
  /**
   * 直前の行から space だけ空けて行を置く．
   */
  const line = (
    space: number,
    metrics: { size: number; lineHeight: number },
    inlines: InlineOrExtender[],
  ) => {
    if (blocks.length > 0) {
      blocks.push(vspace(space));
    }
    blocks.push(p([inlines], centered(metrics)));
  };

  line(0, xl, ["筑波大学大学院博士課程"]);
  line(coverSpaces.headerGap, xl, ["理工情報生命学術院"]);
  line(coverSpaces.headerGap, xl, ["システム情報工学研究群修士論文"]);
  line(coverSpaces.title, titleMetrics, [
    ...titleLines.flatMap((text, i) => (i === 0 ? [text] : [fbr(), text])),
  ]);
  line(coverSpaces.author, xxxl, [thesis.author]);
  line(coverSpaces.degree, xxxl, [thesis.degree]);
  line(coverSpaces.program, xxl, [`（${thesis.program}学位プログラム）`]);
  line(coverSpaces.advisor, xxl, ["指導教員", hbox(em(1), []), thesis.advisor]);
  line(coverSpaces.date, xxl, [thesis.yearAndMonth]);

  return {
    type: "flow",
    position: "page",
    inlineOffset: horizontalPadding,
    blockOffset: coverSpaces.header,
    inlineSize: textWidth,
    page: (pageIndex) => pageIndex === 0,
    blocks,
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
 * LaTeX では上下の \vspace{0pt plus 1fil} により上下中央に配置されるため，
 * 概要の行数に応じて，行数の差の半分だけ開始位置をずらす．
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
    // \vspace{5mm} の後に本文が続く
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
 * 章見出しと同じ体裁の見出し（\chapter*）を生成する．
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
 * ページ下端中央のノンブル（\pagestyle{plain}）を生成する．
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
