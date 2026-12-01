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
import {
  ascent,
  chapterBaseline,
  chapterStyle,
  gapBetween,
  gothicFont,
  nombreBaseline,
  pageTop,
  paragraphStyle,
  sizes,
  textLeft,
  textWidth,
  toRoman,
  tpt,
} from "./style.js";

/** 本文の先頭ブロックの ID．本文のページ番号はこのブロックのページを 1 とする． */
export const MAIN_START = "main-start";

/** 付録の見出しの ID の接頭辞．見出し番号の書式の判定に用いる． */
export const APPENDIX_HEADING_PREFIX = "appendix-heading-";

/** 付録の章番号（\Alph：1 → A，2 → B，...）． */
export const appendixLetter = (n: number) => String.fromCharCode(64 + n);

/** 節・小節の番号（「1.2」．付録では「A.2」）． */
export const sectionNumber = (number: number[], appendix: boolean) =>
  [appendix ? appendixLetter(number[0]) : number[0], ...number.slice(1)].join(
    ".",
  );

// ------
// 表紙
// ------

/** 表紙の各行のベースラインの位置（実測値，PDF の pt）． */
const coverBaselines = {
  /** 「筑波大学大学院博士課程」 */
  header: 157.84,
  /** 見出し 3 行の行送り（\Large の行 + \vspace{5mm}） */
  headerPitch: 29.615,
  /** 題目の 1 行目 */
  title: 316.1,
  /** 題目の最終行から著者名まで */
  author: 161.67,
  /** 著者名から学位まで */
  degree: 34.1,
  /** 学位から学位プログラム名まで */
  program: 31.43,
  /** 学位プログラム名から指導教員まで */
  advisor: 45.12,
  /** 指導教員から年月まで */
  date: 45.12,
};

const centered = (
  metrics: { size: number; lineHeight: number },
  extra?: Partial<TextStyle>,
): Partial<TextStyle> => ({
  ...paragraphStyle,
  size: metrics.size,
  lineHeight: metrics.lineHeight,
  firstIndent: 0,
  align: "center",
  ...extra,
});

/** 表紙．版面の幅で中央揃えとする． */
export const cover = (): Flow => {
  const { Large, LARGE, huge } = sizes;
  // 題目は \baselineskip 1.5em で組む
  const titleMetrics = { size: huge.size, lineHeight: tpt(1.5 * 20.74) };
  const titleLines = thesis.title.split("\n");

  const blocks: Block[] = [];
  let previous: { size: number; lineHeight: number } | undefined;
  let baseline = 0;
  /** 直前の行のベースラインから distance（PDF の pt）だけ下に行を置く． */
  const line = (
    distance: number,
    metrics: { size: number; lineHeight: number },
    inlines: InlineOrExtender[],
  ) => {
    if (previous) {
      blocks.push(vspace(gapBetween(pt(distance), previous, metrics)));
    } else {
      baseline = pt(distance);
    }
    blocks.push(p([inlines], centered(metrics)));
    previous = metrics;
  };

  line(coverBaselines.header, Large, ["筑波大学大学院博士課程"]);
  line(coverBaselines.headerPitch, Large, ["理工情報生命学術院"]);
  line(coverBaselines.headerPitch, Large, ["システム情報工学研究群修士論文"]);
  blocks.push(
    vspace(
      gapBetween(
        pt(
          coverBaselines.title -
            coverBaselines.header -
            2 * coverBaselines.headerPitch,
        ),
        Large,
        titleMetrics,
      ),
    ),
  );
  blocks.push(
    p(
      [titleLines.flatMap((text, i) => (i === 0 ? [text] : [fbr(), text]))],
      centered(titleMetrics),
    ),
  );
  previous = titleMetrics;
  line(coverBaselines.author, huge, [thesis.author]);
  line(coverBaselines.degree, huge, [thesis.degree]);
  line(coverBaselines.program, LARGE, [`（${thesis.program}学位プログラム）`]);
  line(coverBaselines.advisor, LARGE, [
    "指導教員",
    hbox(em(1), []),
    thesis.advisor,
  ]);
  line(coverBaselines.date, LARGE, [thesis.yearAndMonth]);

  return {
    type: "flow",
    position: "page",
    inlineOffset: textLeft,
    blockOffset: baseline - ascent(Large.size),
    inlineSize: textWidth,
    page: (pageIndex) => pageIndex === 0,
    blocks,
  };
};

// ------
// 概要
// ------

/** サンプル（概要が 6 行）における「概要」のベースラインの位置（実測値）． */
const ABSTRACT_HEADING_BASELINE = pt(286.47);
const ABSTRACT_SAMPLE_LINES = 6;

/**
 * 概要のページ．
 * LaTeX では上下の \vspace{0pt plus 1fil} により上下中央に配置されるため，
 * 概要の行数に応じて，行数の差の半分だけ開始位置をずらす．
 * @param lineCount 概要の本文の行数（前回の組版結果から求める）．
 */
export const abstractPage = (
  body: (Block | BlockExtender)[],
  lineCount: number,
): (Block | BlockExtender)[] => {
  const headingBaseline = Math.max(
    ABSTRACT_HEADING_BASELINE -
      ((lineCount - ABSTRACT_SAMPLE_LINES) * sizes.normalsize.lineHeight) / 2,
    pageTop + ascent(sizes.normalsize.size),
  );
  return [
    vspace(headingBaseline - ascent(sizes.normalsize.size) - pageTop),
    {
      ...p([["概要"]], centered(sizes.normalsize, { font: gothicFont })),
      id: "abstract-heading",
    },
    // \vspace{5mm} の後に本文が続く
    vspace(
      gapBetween(
        5 + sizes.normalsize.lineHeight,
        sizes.normalsize,
        sizes.normalsize,
      ),
    ),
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

/** startId のブロックがあるページを 1 としたページ番号．求められない場合は undefined． */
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
 * 章見出しの前の空き．章見出しは改ページ後のページ先頭に置かれるため，
 * ページの上端からの位置を vspace で指定する．
 */
export const chapterSpace = () =>
  vspace(chapterBaseline - ascent(sizes.huge.size) - pageTop);

/** 章見出しと同じ体裁の見出し（\chapter*）． */
export const unnumberedChapter = (title: string, id: string): Block[] => [
  chapterSpace(),
  {
    type: "text",
    textType: "h1",
    lines: [[title]],
    unnumbered: true,
    id,
    style: chapterStyle,
  },
];

// ------
// ノンブル
// ------

/**
 * ページ下端中央のノンブル（\pagestyle{plain}）．
 * @param style arabic（1, 2, 3）または roman（i, ii, iii）．
 */
export const nombre = (style: "arabic" | "roman", startId: string): Flow => {
  return {
    type: "flow",
    position: "page",
    inlineOffset: textLeft,
    blockOffset: nombreBaseline - ascent(sizes.normalsize.size),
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
