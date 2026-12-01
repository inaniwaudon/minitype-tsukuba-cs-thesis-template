import {
  type Border,
  type Box,
  box,
  cell,
  double,
  type InlineOrExtender,
  minitype,
  p,
  physical,
  solid,
  type Table,
  type TableStyle,
  type TextStyle,
  table,
} from "@minitype/minitype";
import { fontSizes, leading } from "./styles/font.js";
import {
  black,
  documentStyle,
  lineWidth,
  paragraphStyle,
} from "./styles/index.js";

// 表を生成する．
// 列幅は内容の自然幅で決まるため，組版前に minitype で各セルの幅を計測する．

export type MdTableCell = {
  readonly _type: "mdCell";
  inlines: InlineOrExtender[];
};

export type MdTable = {
  readonly _type: "mdTable";
  rows: MdTableCell[][];
};

/**
 * 列の指定．
 */
export type ColumnSpec = {
  /** セル内の揃え． */
  align: "left" | "center" | "right";
  /** 列の内容の幅（mm）．省略した場合は内容の自然幅とする． */
  width?: number;
};

/**
 * 罫線の本数（0：なし，1：一重線，2：二重線）．
 */
export type RuleCount = 0 | 1 | 2;

const tabcolsep = 2.11;
const doubleRuleSep = 0.7;

/**
 * 行の高さは行送りの倍率 × 行送りとする．
 * 字面が行の中央に来るよう，行間の半分をセルの上のパディングとして与える．
 */
const cellPaddingTop = leading / 2;
const cellLineHeight = fontSizes.base.lineHeight - cellPaddingTop;

const cellTextStyle: Partial<TextStyle> = {
  ...paragraphStyle,
  align: "left",
  firstIndent: 0,
  lineHeight: cellLineHeight,
};

/**
 * 罫線を引かない箇所の罫線．
 */
const noBorder = { color: black, styles: [] } as unknown as Border;

/**
 * 罫線の本数から罫線を返す．
 */
const ruleBorder = (count: RuleCount | undefined) => {
  return count === 2
    ? double(lineWidth, black, doubleRuleSep)
    : count === 1
      ? solid(lineWidth, black)
      : noBorder;
};

/**
 * 罫線の太さ（mm）を返す．
 */
const ruleWidth = (count: RuleCount | undefined) => {
  return count === 2
    ? 2 * lineWidth + doubleRuleSep
    : count === 1
      ? lineWidth
      : 0;
};

/**
 * Markdown の表の行をセルの文字列に分割する．
 */
const splitCells = (line: string) => {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
};

/**
 * 罫線行（全てのセルが `---` または `===` の行）の罫線の本数を返す．罫線行でなければ 0 を返す．
 * セルの内容としての `-` 等と区別するため，記号は 3 文字以上とする．
 * 列の揃えは `Table` 要素の `columns` で指定するため，`:---` 等の揃えの指定はエラーとする．
 */
const ruleLineCount = (line: string): RuleCount => {
  const cells = splitCells(line);
  if (cells.every((cell) => /^:?(?:-+|={3,}):?$/.test(cell))) {
    if (cells.some((cell) => /^:|:$/.test(cell))) {
      throw new Error(
        `表の列の揃えは Table 要素の columns 属性で指定してください：${line.trim()}`,
      );
    }
  }
  return cells.every((cell) => /^-{3,}$/.test(cell))
    ? 1
    : cells.every((cell) => /^={3,}$/.test(cell))
      ? 2
      : 0;
};

/**
 * Markdown の区切り行（2 行目）かどうかを判定する．
 */
const isDelimiterLine = (line: string | undefined) => {
  return (
    line !== undefined && splitCells(line).every((cell) => /^-+$/.test(cell))
  );
};

/**
 * `Table` 要素内の表の行を，remark-gfm で解釈できる表に変換する．
 * 区切り行（2 行目）以外に罫線行がない場合は，通常の Markdown の表としてそのまま返す．
 * それ以外の場合は，罫線行を横罫線を表す行（`\hline`）に置き換え，1 行目の直後に区切り行を挿入する．
 */
const convertRuleLines = (lines: string[]) => {
  const counts = lines.map(ruleLineCount);
  if (
    isDelimiterLine(lines[1]) &&
    counts.every((count, i) => i === 1 || count === 0)
  ) {
    return lines;
  }
  const columnCount = Math.max(
    1,
    ...lines
      .filter((_, i) => counts[i] === 0)
      .map((line) => splitCells(line).length),
  );
  const delimiter = new Array<string>(columnCount).fill("---");
  const hline = ["\\hline", ...new Array<string>(columnCount - 1).fill("")];
  const rows = lines.flatMap((line, i) =>
    new Array<string>(counts[i] === 0 ? 1 : counts[i]).fill(
      counts[i] === 0 ? line : `| ${hline.join(" | ")} |`,
    ),
  );
  rows.splice(1, 0, `| ${delimiter.join(" | ")} |`);
  return rows;
};

/**
 * MDX のソースのうち，`Table` 要素内の表に記述された罫線行を変換する（{@link convertRuleLines}）．
 * remark-gfm では 2 行目が区切り行でなければ表として解釈されないため，MDX の評価前に変換する．
 * コードブロック内は変換しない．
 */
export const preprocessTables = (source: string) => {
  const output: string[] = [];
  let fence: string | null = null;
  let inTable = false;
  let tableLines: string[] = [];
  const flush = () => {
    if (tableLines.length > 0) {
      output.push(...convertRuleLines(tableLines));
      tableLines = [];
    }
  };
  for (const line of source.split("\n")) {
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence !== null) {
      if (fenceMatch?.[1].startsWith(fence)) {
        fence = null;
      }
      output.push(line);
      continue;
    }
    if (inTable && /^\s*\|/.test(line)) {
      tableLines.push(line);
      continue;
    }
    flush();
    if (fenceMatch !== null) {
      fence = fenceMatch[1];
    } else if (/^\s*<Table[\s>]/.test(line)) {
      inTable = true;
    } else if (/^\s*<\/Table>/.test(line)) {
      inTable = false;
    }
    output.push(line);
  }
  flush();
  return output.join("\n");
};

/**
 * 横罫線を表す行（先頭のセルが `\hline` で，他のセルが空の行）かどうかを判定する．
 */
const isHlineRow = (row: MdTableCell[]) => {
  const text = (cell: MdTableCell) =>
    cell.inlines.every((inline) => typeof inline === "string")
      ? cell.inlines.join("").trim()
      : null;
  return (
    row.length > 0 &&
    text(row[0]) === "\\hline" &&
    row.slice(1).every((cell) => text(cell) === "")
  );
};

/**
 * Markdown の表の行から横罫線を表す行を取り除き，各行の上端の罫線の本数を求める．
 * `\hline` の行が 1 つもない場合は，表の上端，見出し行の下，表の下端に罫線を引く．
 * `\hline` の行を連続して記述した場合は二重線とする．
 */
const splitHlines = (md: MdTable) => {
  const rows: MdTableCell[][] = [];
  const rules: RuleCount[] = [0];
  for (const row of md.rows) {
    if (isHlineRow(row)) {
      rules[rows.length] = Math.min(rules[rows.length] + 1, 2) as RuleCount;
    } else {
      rows.push(row);
      rules.push(0);
    }
  }
  if (rows.length === md.rows.length) {
    rules[0] = 1;
    rules[Math.min(1, rows.length)] = 1;
    rules[rows.length] = 1;
  }
  return { rows, rules };
};

/**
 * 組版前に列幅を確定する必要がある表と，それを中央に配置するボックス．
 */
const pendingTables: {
  table: Table;
  wrapper: Box;
  rows: MdTableCell[][];
  columns: ColumnSpec[];
}[] = [];

/**
 * 登録された表をリセットする．
 * 開発サーバでの再組版時に，前回の評価で登録された表が残らないようにする．
 */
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
    columns = [],
    verticalRules = [],
  }: {
    /** 列の指定．省略した列は左揃え・内容の自然幅とする． */
    columns?: ColumnSpec[];
    /** 列の左端（最後の要素は表の右端）の縦罫線の本数．省略した箇所には引かない． */
    verticalRules?: RuleCount[];
  } = {},
): Box => {
  const { rows, rules } = splitHlines(md);
  if (rows.length === 0) {
    throw new Error(`表（${label}）に行がありません．`);
  }
  const columnCount = Math.max(...rows.map((row) => row.length));
  if (columns.length > columnCount) {
    throw new Error(
      `表（${label}）の列の指定（${columns.length} 列）が表の列数（${columnCount} 列）を超えています．`,
    );
  }
  const alignOf = (column: number) => columns[column]?.align ?? "left";
  const style: Partial<TableStyle> = {
    align: "center",
    columnWidths: Array.from({ length: columnCount }, () => 10),
    // 横罫線は罫線の太さだけ行の間隔を広げるため，罫線に接する行のパディングに罫線の太さの半分を加える
    cellPadding: (row) =>
      physical(
        cellPaddingTop + ruleWidth(rules[row]) / 2,
        tabcolsep,
        ruleWidth(rules[row + 1]) / 2,
        tabcolsep,
      ),
    verticalBorders: (column) => ruleBorder(verticalRules[column]),
    horizontalBorders: (row) => ruleBorder(rules[row]),
    textStyle: (_, column) => ({
      ...cellTextStyle,
      align: alignOf(column),
    }),
    splitable: false,
  };
  const tableBlock: Table = {
    ...table(
      rows.map((row) =>
        row.map((mdCell, j) =>
          // セルの末尾の行送りが削られないよう，ボックスで包む
          // 表自体が分割されないため，セルは分割可能として minitype の配置の試行（入れ子ごとに倍増）を省く
          cell(
            box(
              [p([mdCell.inlines], { ...cellTextStyle, align: alignOf(j) })],
              { trimTrailingLeading: false, splitable: true },
            ),
          ),
        ),
      ),
      style,
    ),
    label,
  };
  // 列幅を固定した表は版面の中央に配置されないため，ボックスで中央に寄せる
  // 分割の可否は外側のフロートのボックスで決まるため，分割可能として配置の試行を省く
  const wrapper = box([tableBlock], {
    align: "center",
    inlineSize: 10,
    gapRole: "table",
    splitable: true,
  });
  pendingTables.push({ table: tableBlock, wrapper, rows, columns });
  return wrapper;
};

/**
 * 計測用の文書で 1 行あたりに割り当てる高さ（mm）．
 */
const MEASURE_PITCH = 10;

/**
 * 登録された表の各セルの自然幅を計測し，列幅（自然幅の最大値 + 列の左右の余白）を設定する．
 * 幅を指定した列は，指定した幅に列の左右の余白を加えた幅とする．
 */
export const resolveTableWidths = async (
  options: Parameters<typeof minitype>[2],
) => {
  const cells = pendingTables.flatMap(({ rows }) => rows.flat());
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
  for (const { table, wrapper, rows, columns } of pendingTables) {
    const columnCount = Math.max(...rows.map((row) => row.length));
    const columnWidths = new Array<number>(columnCount).fill(0);
    for (const row of rows) {
      row.forEach((_, column) => {
        columnWidths[column] = Math.max(columnWidths[column], widths[offset]);
        offset++;
      });
    }
    // 浮動小数点の誤差でセル内が折り返さないよう，わずかな余裕を加える
    const widthsWithSep = columnWidths.map(
      (value, i) => (columns[i]?.width ?? value) + 2 * tabcolsep + 1e-6,
    );
    table.style = { ...table.style, columnWidths: widthsWithSep };
    wrapper.style = {
      ...wrapper.style,
      inlineSize: widthsWithSep.reduce((sum, width) => sum + width, 0),
    };
  }
};
