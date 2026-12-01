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

// リストの項目間のギャップ（入れ子の深さによらず一定）
const listItems = ["li1", "li2", "li3", "ol1", "ol2", "ol3"];
const listGaps: Gap[] = listItems.flatMap((before) =>
  listItems.map((after): Gap => [before, after, 2]),
);

/**
 * 同じ位置（上端・下端）に置かれたフロートの間のギャップ．
 */
const floatGaps: Gap[] = ["t", "b"].flatMap((placement) =>
  ["figure", "table"].flatMap((before) =>
    ["figure", "table"].map(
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

  // フロートと本文の間（\textfloatsep 20pt minus 4pt）
  ["table-t", "fallback", 7.0 + leading],
  ["figure-t", "fallback", 7.0],
  ...["figure-b", "table-b"].map(
    (type): Gap => ["fallback", type, 5.62 - leading],
  ),
  ...floatGaps,

  // 本文中の図表（前後に \intextsep 12pt）
  ...["figure-h", "table-h"].map(
    (type): Gap => ["fallback", type, 4.22 - leading],
  ),
  ["figure-h", "fallback", 4.22],
  ["table-h", "fallback", 4.22 + leading],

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
