import type { Gap } from "@minitype/minitype";
import { fontSizes, leading } from "./font.js";

const sectionBefore = 1.5 * fontSizes.base.lineHeight;
const sectionAfter = 0.5 * fontSizes.base.lineHeight;

const envBefore = 6;
const envAfter = 6;

const listGap = 2;

const footnoteBefore = 4;

/**
 * 章見出しの後のギャップ．
 */
export const chapterAfter = 3 * fontSizes.base.lineHeight;

/**
 * 節・小節等の見出しの前後のギャップを返す．
 */
const headingGaps = (type: "h2" | "h3" | "h4"): Gap[] => {
  return [
    ["fallback", type, sectionBefore],
    [type, "fallback", sectionAfter],
    ["h1", type, chapterAfter],
  ];
};

const listItems = ["li1", "li2", "li3", "ol1", "ol2", "ol3"];
const listGaps: Gap[] = listItems.flatMap((before) =>
  listItems.map((after): Gap => [before, after, listGap]),
);

const floatKinds = ["figure", "table", "code"];

/**
 * フロートの後のギャップを返す．
 * 図はキャプションの行で終わり，その行の行間が残るため，行間を加えない．
 * 表・ソースコードは罫線で終わるため，本文の行と見かけの空きを揃えるよう行間を加える．
 */
const floatAfter = (kind: string) => {
  return kind === "figure" ? envAfter : envAfter + leading;
};

/**
 * フロート間のギャップ．
 * b のフロートが次ページの上端に送られ，t のフロートと隣接する場合があるため，配置の組み合わせをすべて定義する．
 */
const floatPlacements = ["t", "b"];
const floatGaps: Gap[] = floatPlacements.flatMap((beforePlacement) =>
  floatPlacements.flatMap((afterPlacement) =>
    floatKinds.flatMap((before) =>
      floatKinds.map(
        (after): Gap => [
          `${before}-${beforePlacement}`,
          `${after}-${afterPlacement}`,
          floatAfter(before),
        ],
      ),
    ),
  ),
);

export const gaps: Gap[] = [
  // 見出し
  ["h1", "fallback", chapterAfter],
  ...headingGaps("h2"),
  ...headingGaps("h3"),
  ...headingGaps("h4"),
  ["h2", "h3", sectionBefore],
  ["h3", "h4", sectionBefore],

  // フロートと本文の間
  ["figure-t", "fallback", floatAfter("figure")],
  ["table-t", "fallback", floatAfter("table")],
  ["code-t", "fallback", floatAfter("code")],
  // 次ページの上端に送られた b のフロートと本文の間
  ["figure-b", "fallback", floatAfter("figure")],
  ["table-b", "fallback", floatAfter("table")],
  ["code-b", "fallback", floatAfter("code")],
  ["fallback", "figure-b", envBefore],
  ["fallback", "table-b", envBefore],
  ["fallback", "code-b", envBefore],
  ...floatGaps,

  // 本文中の図表，コードブロック
  ["fallback", "figure-h", envBefore],
  ["fallback", "table-h", envBefore],
  ["fallback", "code-h", envBefore],
  ["fallback", "code", envBefore],
  ["figure-h", "fallback", floatAfter("figure")],
  ["table-h", "fallback", floatAfter("table")],
  ["code-h", "fallback", floatAfter("code")],
  ["code", "fallback", envAfter],

  // ブロック数式
  ["fallback", "math", envBefore],
  ["math", "fallback", envAfter + leading],

  // 説明リスト
  ["fallback", "description", envBefore],
  ["description", "fallback", envAfter],

  ["fallback", "footnote", footnoteBefore],

  // リスト
  ["fallback", "list", envBefore],
  ["list", "fallback", envAfter + leading],
  ["list", "list", envAfter],
  ...listGaps,
];
