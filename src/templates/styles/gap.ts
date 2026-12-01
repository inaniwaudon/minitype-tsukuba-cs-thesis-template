import type { Gap } from "@minitype/minitype";
import { fontSizes, leading } from "./font.js";

const sectionBefore = 1.5 * fontSizes.base.lineHeight;
const sectionAfter = 0.5 * fontSizes.base.lineHeight;

/** 章見出しの後のギャップ． */
export const chapterAfter = 3 * fontSizes.base.lineHeight;

const headingGaps = (type: "h2" | "h3" | "h4"): Gap[] => [
  ["fallback", type, sectionBefore],
  [type, "fallback", sectionAfter],
  ["h1", type, chapterAfter],
];

// リストの前後と項目間のギャップ
const listGaps: Gap[] = (() => {
  const types = [
    ["li1", "ol1"],
    ["li2", "ol2"],
    ["li3", "ol3"],
  ];
  const gaps: Gap[] = [];
  const outerSep = [3.16, 1.58, 0.88];

  types.forEach((level, i) => {
    for (const a of level) {
      for (const b of level) {
        gaps.push([a, b, outerSep[i]]);
      }
      // 入れ子のリストの開始（内側の \topsep）と終了
      for (const b of types[i + 1] ?? []) {
        gaps.push([a, b, outerSep[i + 1]]);
        gaps.push([b, a, outerSep[i]]);
      }
    }
  });
  return gaps;
})();

/** 同じ位置（上端・下端）に置かれたフロートの間のギャップ． */
const floatGaps: Gap[] = ["t", "b"].flatMap((placement) =>
  ["figure", "table"].flatMap((a) =>
    ["figure", "table"].map(
      (b): Gap => [`${a}-${placement}`, `${b}-${placement}`, 4.22],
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
  ...["figure-b", "table-b"].map((b): Gap => ["fallback", b, 5.62 - leading]),
  ...floatGaps,

  // 本文中の図表（前後に \intextsep 12pt）
  ...["figure-h", "table-h"].map((b): Gap => ["fallback", b, 4.22 - leading]),
  ["figure-h", "fallback", 4.22],
  ["table-h", "fallback", 4.22 + leading],

  // 説明リスト
  ["fallback", "description", envBefore],
  ["description", "fallback", envAfter],

  // リスト
  ["fallback", "list", envBefore],
  ["list", "fallback", envAfter + leading],
  ["list", "list", envAfter],

  // コードブロック
  ["fallback", "code", envBefore],
  ["code", "fallback", envAfter + leading],
  ...listGaps,
];
