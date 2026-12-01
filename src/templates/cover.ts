import {
  type Block,
  em,
  type Flow,
  fbr,
  hbox,
  type InlineOrExtender,
  p,
  pt,
  vspace,
} from "@minitype/minitype";
import { thesis } from "../info.js";
import { centered } from "./frontmatter.js";
import { fontSizes } from "./styles/font.js";
import { horizontalPadding, textWidth } from "./styles/index.js";

/**
 * 表紙の各行の位置（実測値）．
 * header はページの上端から 1 行目の上端まで，それ以外は前の行の下端から次の行の上端までの空き．
 */
const coverSpaces = {
  /** 見出しの 1 行目． */
  header: 51.4,
  /** 見出しの行の間（5mm の空きを含む）． */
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
 * \n で区切られた文字列を，強制改行を挟んだインラインの列に変換する．
 */
const withLineBreaks = (text: string): InlineOrExtender[] => {
  return text
    .split("\n")
    .flatMap((line, i) => (i === 0 ? [line] : [fbr(), line]));
};

/**
 * 表紙を生成する．版面の幅で中央揃えとする．
 */
export const cover = (): Flow => {
  const { xl, xxl, xxxl } = fontSizes;
  // 題目は行送り 1.5em で組む
  const titleMetrics = { size: xxxl.size, lineHeight: pt(1.5 * 20.74) };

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

  // 見出しは 1 つの段落とし，行送りに行間の空きを含める
  line(
    0,
    { size: xl.size, lineHeight: xl.lineHeight + coverSpaces.headerGap },
    withLineBreaks(thesis.header),
  );
  // 見出しの最終行の行送りに含まれる空きを差し引く
  line(
    coverSpaces.title - coverSpaces.headerGap,
    titleMetrics,
    withLineBreaks(thesis.title),
  );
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
