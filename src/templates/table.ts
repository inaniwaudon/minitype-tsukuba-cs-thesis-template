import {
  type Border,
  type Box,
  box,
  type InlineOrExtender,
  minitype,
  p,
  physical,
  solid,
  type Table,
  type TableStyle,
  type TextStyle,
} from "@minitype/minitype";
import {
  ascent,
  black,
  documentStyle,
  paragraphStyle,
  sizes,
  tpt,
} from "./style.js";

// LaTeX の tabular 環境（c r ... または | c | r | ... | と \hline）を再現する．
// tabular の列幅は内容の自然幅で決まるため，組版前に minitype で各セルの幅を計測する．

export type MdTableCell = {
  readonly _type: "mdCell";
  inlines: InlineOrExtender[];
  align: "left" | "center" | "right";
};

export type MdTable = {
  readonly _type: "mdTable";
  rows: MdTableCell[][];
};

/** \tabcolsep． */
const tabcolsep = tpt(6);
/** \arrayrulewidth． */
const ruleWidth = tpt(0.4);

/**
 * 行の高さは \arraystretch × \baselineskip（strut の高さ 0.7，深さ 0.3）．
 * セルの行の上端から strut の上端までの距離をパディングとして与える．
 */
const strutHeight = 0.7 * sizes.normalsize.lineHeight;
const strutDepth = 0.3 * sizes.normalsize.lineHeight;
const cellLineHeight = ascent(sizes.normalsize.size) + strutDepth;
const cellPaddingTop = strutHeight - ascent(sizes.normalsize.size);

const cellTextStyle: Partial<TextStyle> = {
  ...paragraphStyle,
  align: "left",
  firstIndent: 0,
  lineHeight: cellLineHeight,
};

/** 罫線を引かない箇所の罫線． */
const noBorder = { color: black, styles: [] } as unknown as Border;

/** 表の上端，見出し行の下，表の下端に \hline を引く． */
const hasRule = (row: number, count = Number.POSITIVE_INFINITY) =>
  row === 0 || row === 1 || row === count;

/** 組版前に列幅を確定する必要がある表と，それを中央に配置するボックス． */
const pendingTables: {
  table: Table;
  wrapper: Box;
  md: MdTable;
  /** 表全体の幅（mm）．省略した場合は内容の自然幅とする． */
  width?: number;
}[] = [];

/** 開発サーバでの再組版時に，前回の評価で登録された表が残らないようにする． */
export const resetTables = () => {
  pendingTables.length = 0;
};

/**
 * Markdown の表から minitype の表を生成する．
 * 列幅は {@link resolveTableWidths} で確定する．
 */
export const createTable = (
  md: MdTable,
  label: string,
  {
    verticalRules = false,
    width,
  }: { verticalRules?: boolean; width?: number } = {},
): Box => {
  const columnCount = Math.max(...md.rows.map((row) => row.length));
  const style: Partial<TableStyle> = {
    align: "center",
    columnWidths: Array.from({ length: columnCount }, () => 10),
    // \hline は罫線の太さだけ行の間隔を広げるため，罫線に接する行のパディングに罫線の太さの半分を加える
    cellPadding: (row) =>
      physical(
        cellPaddingTop + (hasRule(row) ? ruleWidth / 2 : 0),
        tabcolsep,
        hasRule(row + 1, md.rows.length) ? ruleWidth / 2 : 0,
        tabcolsep,
      ),
    // 縦罫線は既定では引かず，verticalRules を指定した場合のみ列の間と左右の端に引く
    verticalBorders: verticalRules ? solid(ruleWidth, black) : noBorder,
    horizontalBorders: (row, count) =>
      hasRule(row, count) ? solid(ruleWidth, black) : noBorder,
    textStyle: (row, column) => ({
      ...cellTextStyle,
      align: md.rows[row]?.[column]?.align ?? "left",
    }),
    splitable: false,
  };
  const table: Table = {
    type: "table",
    label,
    rows: md.rows.map((row) =>
      row.map((cell) => ({
        type: "tableCell",
        // セルの末尾の行送りが削られないよう，ボックスで包む
        block: box(
          [p([cell.inlines], { ...cellTextStyle, align: cell.align })],
          {
            trimTrailingLeading: false,
          },
        ),
      })),
    ),
    style,
  };
  // 列幅を固定した表は版面の中央に配置されないため，ボックスで中央に寄せる
  const wrapper: Box = {
    type: "box",
    blocks: [table],
    style: { align: "center", inlineSize: 10, gapRole: "table" },
  };
  pendingTables.push({ table, wrapper, md, width });
  return wrapper;
};

/** 計測用の文書で 1 行あたりに割り当てる高さ（mm）． */
const MEASURE_PITCH = 10;

/**
 * 自然幅の列幅を，表全体の幅が `width` になるように調整する．
 * 広げる場合は余りを各列に等分し（LaTeX の tabular* と \extracolsep{\fill} に相当），
 * 狭める場合は各列の内容の幅を自然幅に比例して縮める（セル内の文字列は折り返される）．
 */
const fitColumnWidths = (natural: number[], width: number) => {
  const total = natural.reduce((sum, value) => sum + value, 0);
  if (width >= total) {
    const extra = (width - total) / natural.length;
    return natural.map((value) => value + extra);
  }
  const content = natural.map((value) => value - 2 * tabcolsep);
  const contentTotal = content.reduce((sum, value) => sum + value, 0);
  const available = Math.max(0, width - 2 * tabcolsep * natural.length);
  return content.map(
    (value) => (value * available) / contentTotal + 2 * tabcolsep,
  );
};

/**
 * 登録された表の各セルの自然幅を計測し，列幅（自然幅の最大値 + 2\tabcolsep）を設定する．
 * 表の幅が指定されている場合は，{@link fitColumnWidths} で列幅を調整する．
 */
export const resolveTableWidths = async (
  options: Parameters<typeof minitype>[2],
) => {
  const cells = pendingTables.flatMap(({ md }) => md.rows.flat());
  if (cells.length === 0) {
    return;
  }
  const output = minitype(
    [
      {
        body: cells.map((cell) =>
          p([cell.inlines], {
            ...cellTextStyle,
            align: "left",
            lineHeight: MEASURE_PITCH,
          }),
        ),
      },
    ],
    {
      ...documentStyle,
      size: { width: 1000, height: (cells.length + 2) * MEASURE_PITCH },
      padding: physical(0),
    },
    options,
  );
  const widths = new Array<number>(cells.length).fill(0);
  for (const drawable of (await output.getDrawables()).flat()) {
    if (drawable.type !== "line") {
      continue;
    }
    const index = Math.round(drawable.y / MEASURE_PITCH);
    const end = Math.max(
      0,
      ...drawable.chars.map((char) => char.inlinePosition + char.advance),
    );
    widths[index] = Math.max(widths[index], end);
  }
  let offset = 0;
  for (const { table, wrapper, md, width } of pendingTables) {
    const columnCount = Math.max(...md.rows.map((row) => row.length));
    const columnWidths = new Array<number>(columnCount).fill(0);
    for (const row of md.rows) {
      row.forEach((_, column) => {
        columnWidths[column] = Math.max(columnWidths[column], widths[offset]);
        offset++;
      });
    }
    const natural = columnWidths.map((value) => value + 2 * tabcolsep);
    const widthsWithSep =
      width === undefined ? natural : fitColumnWidths(natural, width);
    table.style = { ...table.style, columnWidths: widthsWithSep };
    wrapper.style = {
      ...wrapper.style,
      inlineSize: widthsWithSep.reduce((sum, width) => sum + width, 0),
    };
  }
};
