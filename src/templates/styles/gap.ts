import type { Gap } from "@minitype/minitype";
import { fontSizes, leading } from "./font.js";

const sectionBefore = 1.5 * fontSizes.base.lineHeight;
const sectionAfter = 0.5 * fontSizes.base.lineHeight;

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
  listItems.map((after): Gap => [before, after, 2]),
);

const floatKinds = ["figure", "table", "code"];

const floatGaps: Gap[] = ["t", "b"].flatMap((placement) =>
  floatKinds.flatMap((before) =>
    floatKinds.map(
      (after): Gap => [`${before}-${placement}`, `${after}-${placement}`, 4],
    ),
  ),
);

const envBefore = 4;
const envAfter = 4;

export const gaps: Gap[] = [
  // 見出し
  ["h1", "fallback", chapterAfter],
  ...headingGaps("h2"),
  ...headingGaps("h3"),
  ...headingGaps("h4"),
  ["h2", "h3", sectionBefore],
  ["h3", "h4", sectionBefore],

  // フロートと本文の間
  ["table-t", "fallback", 7.0 + leading],
  ["code-t", "fallback", 7.0],
  ["figure-t", "fallback", 7.0],
  ...["figure-b", "table-b", "code-b"].map(
    (type): Gap => ["fallback", type, 5.62 - leading],
  ),
  ...floatGaps,

  // 本文中の図表
  ...["figure-h", "table-h", "code-h"].map(
    (type): Gap => ["fallback", type, 4 - leading],
  ),
  ["figure-h", "fallback", 4],
  ["table-h", "fallback", 4 + leading],
  ["code-h", "fallback", 4],

  // 説明リスト
  ["fallback", "description", envBefore],
  ["description", "fallback", envAfter],

  ["fallback", "footnote", 4],

  // リスト
  ["fallback", "list", envBefore],
  ["list", "fallback", envAfter + leading],
  ["list", "list", envAfter],
  ...listGaps,

  // コードブロック
  ["fallback", "code", envBefore],
  ["code", "fallback", envAfter + leading],
];
