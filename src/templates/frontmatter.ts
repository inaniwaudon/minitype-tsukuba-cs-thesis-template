import {
  type Block,
  type BlockExtender,
  type Flow,
  fbr,
  hbox,
  type InlineOrExtender,
  type LabelMap,
  p,
  type TextStyle,
  vspace,
} from "@minitype/minitype";
import { thesis } from "../info.js";
import {
  ascent,
  bp,
  Cvs,
  chapterBaseline,
  chapterStyle,
  gapBetween,
  gothicFont,
  nombreBaseline,
  pageTop,
  paragraphStyle,
  parindent,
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

// sie-jp-utf8.sty の \maketitle を再現する．目次・図目次は toc.ts．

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

/**
 * 表紙．
 * minipage（幅 6in）は段落の字下げ（1zw）だけ右にずれて配置されるため，その位置で中央揃えとする．
 */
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
      blocks.push(vspace(gapBetween(bp(distance), previous, metrics)));
    } else {
      baseline = bp(distance);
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
        bp(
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
  // sie-jp-utf8.sty では，以下の行の末尾に空白（ソースの改行等）が残るため，
  // その幅だけ行の中央がずれる．末尾の空白の幅を hbox で再現する．
  const space = (size: number) => tpt(0.25 * size);
  line(coverBaselines.program, LARGE, [
    `（${thesis.program}学位プログラム）`,
    hbox(space(17.28) + space(10.95), []),
  ]);
  // 「指導教員 ~ 」は欧文の空白 3 つ分を空ける
  line(coverBaselines.advisor, LARGE, [
    "指導教員",
    hbox(3 * space(17.28), []),
    thesis.advisor,
    hbox(space(10.95), []),
  ]);
  line(coverBaselines.date, LARGE, [
    thesis.yearAndMonth,
    hbox(space(10.95), []),
  ]);

  return {
    type: "flow",
    position: "page",
    inlineOffset: textLeft + parindent,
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
const ABSTRACT_HEADING_BASELINE = bp(286.47);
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
  const normal = sizes.normalsize;
  const headingBaseline = Math.max(
    ABSTRACT_HEADING_BASELINE - ((lineCount - ABSTRACT_SAMPLE_LINES) * Cvs) / 2,
    pageTop + ascent(normal.size),
  );
  return [
    vspace(headingBaseline - ascent(normal.size) - pageTop),
    {
      ...p([["概要"]], centered(normal, { font: gothicFont })),
      id: "abstract-heading",
    },
    // \vspace{5mm} の後に本文が続く
    vspace(gapBetween(5 + Cvs, normal, normal)),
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
  const normal = sizes.normalsize;
  return {
    type: "flow",
    position: "page",
    inlineOffset: textLeft,
    blockOffset: nombreBaseline - ascent(normal.size),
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
