import {
  type Block,
  fr,
  hbox,
  type InlineExtender,
  type InlineOrExtender,
  p,
  ref,
  type TextStyle,
  vspace,
} from "@minitype/minitype";
import {
  appendixLetter,
  MAIN_START,
  pageNumber,
  sectionNumber,
  unnumberedChapter,
} from "./frontmatter.js";
import {
  chapterAfter,
  gapBetween,
  gothicFont,
  latinEm,
  minchoFont,
  paragraphStyle,
  sizes,
  tpt,
} from "./style.js";

// jreport.cls の \tableofcontents，\listoffigures，\listoftables を再現する．

/** 目次のエントリ． */
export type TocEntry = {
  level: 1 | 2 | 3;
  id: string;
  /** 見出し番号．番号のない見出しの場合は undefined． */
  number?: number[];
  /** 付録の見出しかどうか． */
  appendix?: boolean;
  inlines: InlineOrExtender[];
};

/** 図目次・表目次のエントリ． */
export type LofEntry = {
  label: string;
  /** 章番号．章が変わるごとに 10pt の空きを入れる． */
  chapter: number;
  inlines: InlineOrExtender[];
};

/** \@pnumwidth（1.55em）． */
const pnumWidth = 1.55 * latinEm;
/** 章の番号の幅（4zw）． */
const chapterNumberWidth = 4 * sizes.normalsize.size;
/** 目次のリーダ．三点リーダを並べる． */
const LEADER_CHAR = "…";

const entryStyle = (font: typeof minchoFont): Partial<TextStyle> => ({
  ...paragraphStyle,
  font,
  firstIndent: 0,
  align: "left",
});

/** \@dottedtocline{level}{indent}{numwidth} に相当するエントリ． */
const dottedLine = (
  indent: number,
  numWidth: number,
  number: InlineOrExtender[],
  inlines: InlineOrExtender[],
  target: string,
): Block =>
  p(
    [
      [
        hbox(numWidth, number),
        ...inlines,
        hbox(fr(1), LEADER_CHAR),
        hbox(pnumWidth, [relativePageref(target, MAIN_START)], {
          align: "right",
        }),
      ],
    ],
    {
      ...entryStyle(minchoFont),
      indent: indent + numWidth,
      firstIndent: -numWidth,
    },
  );

/**
 * 参照先のページ番号を，startId のブロックがあるページを 1 として返す．
 * minitype の pageref は文書全体の通し番号を返すため，本文の開始ページを基準に換算する．
 */
const relativePageref = (target: string, startId: string): InlineExtender => ({
  type: "inlineExtender",
  function: ({ labels }) => {
    const page =
      labels.block.id[target]?.pageIndex ??
      labels.block.label[target]?.pageIndex;
    const number = pageNumber(labels, page, startId);
    return [number === undefined ? "?" : String(number)];
  },
});

/** 目次（\tableofcontents）． */
export const tableOfContents = (entries: TocEntry[]): Block[] => {
  const blocks: Block[] = [...unnumberedChapter("目 次", "toc")];
  entries.forEach((entry, i) => {
    const previous = blocks.at(-1);
    if (entry.level === 1) {
      // \addvspace{1.0em}
      const distance =
        i === 0 ? chapterAfter : sizes.normalsize.lineHeight + latinEm;
      blocks.push(
        vspace(
          i === 0
            ? gapBetween(distance, sizes.huge, sizes.normalsize)
            : gapBetween(distance, sizes.normalsize, sizes.normalsize),
        ),
      );
      blocks.push(
        p(
          [
            [
              hbox(
                chapterNumberWidth,
                entry.number
                  ? entry.appendix
                    ? ["付録", appendixLetter(entry.number[0])]
                    : ["第", String(entry.number[0]), "章"]
                  : [],
              ),
              ...entry.inlines,
              hbox(fr(1), []),
              hbox(pnumWidth, [relativePageref(entry.id, MAIN_START)], {
                align: "right",
              }),
            ],
          ],
          {
            ...entryStyle(gothicFont),
            indent: chapterNumberWidth,
            firstIndent: -chapterNumberWidth,
          },
        ),
      );
    } else {
      if (previous?.type === "text" && previous.textType === "h1") {
        blocks.push(
          vspace(gapBetween(chapterAfter, sizes.huge, sizes.normalsize)),
        );
      }
      const [indent, numWidth] =
        entry.level === 2
          ? [1.5 * latinEm, 2.3 * latinEm]
          : [3.8 * latinEm, 3.2 * latinEm];
      blocks.push(
        dottedLine(
          indent,
          numWidth,
          entry.number
            ? [sectionNumber(entry.number, entry.appendix ?? false)]
            : [],
          entry.inlines,
          entry.id,
        ),
      );
    }
  });
  return blocks;
};

/** 図目次・表目次の共通部分（\@starttoc{lof}，\@starttoc{lot}）． */
const listOfFloats = (
  title: string,
  id: string,
  entries: LofEntry[],
): Block[] => {
  const blocks: Block[] = [...unnumberedChapter(title, id)];
  entries.forEach((entry, i) => {
    if (i === 0) {
      blocks.push(
        vspace(gapBetween(chapterAfter, sizes.huge, sizes.normalsize)),
      );
    } else if (entry.chapter !== entries[i - 1].chapter) {
      // 章ごとに \addvspace{10pt}
      blocks.push(
        vspace(
          gapBetween(
            sizes.normalsize.lineHeight + tpt(10),
            sizes.normalsize,
            sizes.normalsize,
          ),
        ),
      );
    }
    blocks.push(
      dottedLine(
        1.5 * latinEm,
        2.3 * latinEm,
        [ref(entry.label)],
        entry.inlines,
        entry.label,
      ),
    );
  });
  return blocks;
};

/** 図目次（\listoffigures）． */
export const listOfFigures = (entries: LofEntry[]): Block[] =>
  listOfFloats("図 目 次", "lof", entries);

/** 表目次（\listoftables）． */
export const listOfTables = (entries: LofEntry[]): Block[] =>
  listOfFloats("表 目 次", "lot", entries);
