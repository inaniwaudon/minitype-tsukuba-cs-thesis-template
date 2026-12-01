import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type Block,
  type BlockExtender,
  box,
  command,
  float,
  type Gap,
  hbox,
  type InlineOrExtender,
  image,
  lstlisting,
  p,
  physical,
  ratio,
  ref,
  solid,
  vertical,
} from "@minitype/minitype";
import { type InlineChildren, InlineMath } from "@minitype/tsx";
import { cite, publicationList } from "./bibliography.js";
import { fontSizes, mathSymbolFont } from "./styles/font.js";
import {
  black,
  captionStyle,
  labelSep,
  leftMargins,
  lineWidth,
  paragraphStyle,
  textWidth,
} from "./styles/index.js";
import {
  type ColumnSpec,
  createTable,
  type MdTable,
  type MdTableCell,
  type RuleCount,
} from "./table.js";

// ------
// 共通
// ------

/**
 * 入れ子の配列を平坦にする（MDX の子要素は任意の深さの配列で渡される）．
 */
export const flatten = (value: unknown): unknown[] => {
  return Array.isArray(value) ? value.flatMap(flatten) : [value];
};

/**
 * オブジェクトが指定した `_type` を持つかどうかを判定する．
 */
const hasType = <T,>(value: unknown, type: string): value is T => {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { _type?: unknown })._type === type
  );
};

/**
 * MDX の子要素をインライン要素の配列に変換する．
 * 子要素を改行して記述した場合は段落ブロックとして渡されるため，その行を連結する．
 */
export const toInlines = (children: unknown): InlineOrExtender[] => {
  if (children === null || children === undefined || children === false) {
    return [];
  }
  if (typeof children === "string") {
    return [children];
  }
  if (Array.isArray(children)) {
    return children.flatMap(toInlines);
  }
  if (typeof children === "object" && "type" in children) {
    if (children.type === "text" && "lines" in children) {
      return (children.lines as InlineOrExtender[][]).flat();
    }
    if (children.type === "br") {
      return [];
    }
  }
  return [children as InlineOrExtender];
};

// ------
// 引用
// ------

/**
 * 文献を引用する．
 * 複数の文献はカンマ区切りで指定する（例：`<Cite id="a,b" />`）．
 */
export const Cite = ({ id }: { id: string }) => {
  return cite(...id.split(",").map((key) => key.trim()));
};

/**
 * 著者論文リストの区分の文献を列挙する．publications.mdx で用いる．
 * 文献は src/references.bib に記述し，キーをカンマ区切りで指定する（例：`<Publications ids="a,b" />`）．
 */
export const Publications = ({ ids }: { ids: string }) => {
  return publicationList(ids.split(",").map((key) => key.trim()));
};

// ------
// 数式
// ------

/**
 * Computer Modern の記号で組む，記号 1 文字からなるインライン数式．
 */
const mathSymbols: Record<string, string> = {
  "\\backslash": "\\",
  "\\setminus": "∖",
  "\\times": "×",
  "\\pm": "±",
  "\\cdot": "⋅",
};

/**
 * MDX の `<code>` 要素を変換する．
 * - インラインコード：`c` コマンド（タイプライタ体）
 * - インライン数式：記号 1 文字からなるものは数式記号フォントで，それ以外は数式として組む
 * - コードブロック・ディスプレイ数式：tsx の既定の `<pre>` の変換に委ねる
 */
export const mdCode = ({
  className,
  children,
  "data-code-type": dataCodeType,
  "data-meta": dataMeta,
}: Record<string, unknown>) => {
  const source =
    typeof children === "string" ? children : String(children ?? "");
  if (typeof className === "string" && className.includes("math-inline")) {
    const symbol = mathSymbols[source.trim()];
    return symbol
      ? command(symbol, { style: { font: mathSymbolFont } })
      : InlineMath({ children: source });
  }
  const lang =
    typeof className === "string" && className.startsWith("language-")
      ? className.slice("language-".length)
      : undefined;
  if (dataCodeType !== "block" && lang === undefined) {
    return command(source, { name: "c" });
  }
  // tsx の既定の `<pre>` が処理するコードブロックのラッパ（MdxCodeWrapper）
  return {
    _type: "mdxCode",
    ...(lang !== undefined && { lang }),
    ...(typeof dataMeta === "string" && { meta: dataMeta }),
    // コードフェンスの内容の末尾には改行が付くため，空行として組まれないように除く
    content: source.replace(/\n$/, ""),
  } as unknown as Block;
};

// ------
// 説明リスト
// ------

type DescTermWrapper = {
  readonly type: "descTermWrapper";
  term: InlineOrExtender[];
};

type DescBodyWrapper = {
  readonly type: "descBodyWrapper";
  body: InlineOrExtender[];
};

/**
 * 説明リストの見出し・本文のラッパかどうかを判定する．
 */
const isDescWrapper = <T,>(value: unknown, type: string): value is T => {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { type?: unknown }).type === type
  );
};

/**
 * 説明リストを生成する．
 * 子要素には標準の `<Dt>`（見出し）と `<Dd>`（本文）を交互に並べる．
 * 見出しを太字（ゴシック体）で行頭に置き，ラベルとの間隔を空けて本文を続ける．
 * 2 行目以降は字下げし，項目内の段落間隔はサンプルと同様に 1pt とする．
 */
export const Description = ({ children }: { children?: unknown }) => {
  const items: { term: InlineOrExtender[]; body: InlineOrExtender[] }[] = [];
  let term: InlineOrExtender[] | null = null;

  for (const value of flatten(children)) {
    if (isDescWrapper<DescTermWrapper>(value, "descTermWrapper")) {
      if (term !== null) {
        throw new Error("Description：Dt の後には Dd を記述してください．");
      }
      term = value.term;
    } else if (isDescWrapper<DescBodyWrapper>(value, "descBodyWrapper")) {
      if (term === null) {
        throw new Error("Description：Dd の前には Dt を記述してください．");
      }
      items.push({ term, body: value.body });
      term = null;
    }
  }

  if (term !== null) {
    throw new Error("Description：Dt の後には Dd を記述してください．");
  }
  return box(
    items.map((item) =>
      p(
        [[command(item.term, { name: "b" }), hbox(labelSep, []), ...item.body]],
        {
          ...paragraphStyle,
          indent: leftMargins[0],
          firstIndent: -leftMargins[0],
        },
      ),
    ),
    {
      gapRole: "description",
      splitable: true,
      trimTrailingLeading: false,
      gaps: [["paragraph", "paragraph", 2]],
    },
  );
};

// ------
// 図表
// ------

/**
 * フロートの配置．t：ページ上端，b：ページ下端，h：その位置．
 */
export type Placement = "t" | "b" | "h";

/**
 * 長さの指定（例：`3cm`，`30mm`，`0.5`（版面幅に対する比率），`50%`）を mm に変換する．
 */
const parseLength = (value: string | number): number => {
  if (typeof value === "number") {
    return value <= 1 ? value * textWidth : value;
  }
  const match = /^\s*([\d.]+)\s*(cm|mm|%)?\s*$/.exec(value);
  if (!match) {
    throw new Error(`Invalid length: ${value}`);
  }
  const amount = Number(match[1]);
  switch (match[2]) {
    case "cm":
      return amount * 10;
    case "mm":
      return amount;
    case "%":
      return (amount / 100) * textWidth;
    default:
      return amount <= 1 ? amount * textWidth : amount;
  }
};

/**
 * src ディレクトリ．図のパスはここからの相対パスで指定する．
 */
const srcDir = fileURLToPath(new URL("../", import.meta.url));

/**
 * 図のパスを解決する（絶対パス以外は src からの相対パスとする）．
 */
const resolveSrc = (src: string) => {
  return path.isAbsolute(src) ? src : path.join(srcDir, src);
};

/**
 * コードブロックの上下の罫線とコードの間の空き（mm）．
 */
const codeRulePadding = 1;

/**
 * ソースコードのキャプションの後に確保するコードの行数．
 */
const codeNeedLines = 3;

/**
 * キャプション（「図 2.1: 図の例」）を生成する．
 */
const captionBlock = (
  kind: "図" | "表" | "ソースコード",
  label: string,
  caption: InlineChildren,
): Block => {
  return {
    type: "text",
    textType: "caption",
    lines: [
      [
        // 「図」と番号の間は和欧文間のアキ（minitype の既定）とする
        kind,
        ref(label),
        ": ",
        ...toInlines(caption),
      ],
    ],
    style:
      kind === "ソースコード"
        ? {
            ...captionStyle,
            // キャプションのみがページ末尾に残らないよう，コードを数行組める空きを確保する
            splitable: false,
            needspace:
              2 + codeRulePadding + codeNeedLines * fontSizes.base.lineHeight,
          }
        : captionStyle,
  } as Block;
};

/**
 * 図表のブロックの情報．目次の生成やフロートの配置の調整に用いる．
 */
export type FloatMeta = {
  kind: "figure" | "table" | "code";
  label: string;
  caption: InlineOrExtender[];
  placement: Placement;
};

const floatRegistry = new WeakMap<object, FloatMeta>();

/**
 * ブロックが図表（Figure，Table，Code 要素）であれば，その情報を返す．
 */
export const floatInfo = (block: unknown) => {
  return typeof block === "object" && block !== null
    ? floatRegistry.get(block)
    : undefined;
};

/**
 * フロートのボックスのスタイルを返す．
 * 一部の値は sample-jp-utf8 の組版結果からの実測値である．
 */
const floatBoxStyle = (meta: FloatMeta) => {
  const captionFirst = meta.kind !== "figure";
  return {
    // 本文中（h）のソースコードは改ページを許す
    splitable: meta.kind === "code" && meta.placement === "h",
    trimTrailingLeading: false,
    gapRole: `${meta.kind}-${meta.placement}`,
    // 上端：表・コードはキャプションの前に 10pt の空きを入れる
    padding: physical(captionFirst ? 3.51 : 0, 0, 0, 0),
    gaps: [
      // 図の下端からキャプションの上端まで（実測値）
      ["image", "caption", 6.76],
      // キャプションの行から表の罫線まで
      ["caption", "table", -0.18],
      ["caption", "lstlisting", 2],
    ] as Gap[],
  };
};

/**
 * ブロックをフロート（placement が h の場合はボックス）で包む．
 */
const wrapFloat = (
  blocks: (Block | BlockExtender)[],
  meta: FloatMeta,
): Block => {
  const content = box(blocks, floatBoxStyle(meta));
  const block =
    meta.placement === "h"
      ? content
      : float(meta.placement === "t" ? "top" : "bottom", [content]);
  floatRegistry.set(block, meta);
  return block;
};

/**
 * 図を生成する．
 * 画像は中央に配置し，キャプションを下に置く．
 */
export const Figure = ({
  src,
  width = 1,
  caption,
  label,
  place = "h",
}: {
  src: string;
  width?: string | number;
  caption: InlineChildren;
  label: string;
  place?: Placement;
}) => {
  const widthMm = parseLength(width);
  return wrapFloat(
    [
      image(resolveSrc(src), {
        width: ratio(widthMm / textWidth),
        align: "center",
      }),
      captionBlock("図", label, caption),
    ].map((block, i) => (i === 0 ? { ...block, label } : block)),
    { kind: "figure", label, caption: toInlines(caption), placement: place },
  );
};

/**
 * 列の指定（例：`|l|c|lp{3cm}|`）を解析する．
 * - `l`，`c`，`r`：左揃え，中央揃え，右揃え（列幅は内容の自然幅）
 * - `lp{幅}`，`cp{幅}`，`rp{幅}`：列の内容の幅を指定した左揃え，中央揃え，右揃えの列．幅は図の幅と同様に指定する
 * - `|`，`||`：縦罫線（一重線，二重線）
 */
const parseColumns = (spec: string, label: string) => {
  const columns: ColumnSpec[] = [];
  const verticalRules: RuleCount[] = [0];
  const pattern = /\s*(?:(\|+)|([lcr])(?:p\{([^}]*)\})?)/y;
  let index = 0;
  while (index < spec.trimEnd().length) {
    pattern.lastIndex = index;
    const match = pattern.exec(spec);
    if (!match) {
      throw new Error(`Table（${label}）の columns の指定が不正です：${spec}`);
    }
    index = pattern.lastIndex;
    if (match[1]) {
      const count = verticalRules.length - 1;
      verticalRules[count] = Math.min(
        verticalRules[count] + match[1].length,
        2,
      ) as RuleCount;
      continue;
    }
    columns.push({
      align: ({ l: "left", c: "center", r: "right" } as const)[
        match[2] as "l" | "c" | "r"
      ],
      ...(match[3] !== undefined && { width: parseLength(match[3]) }),
    });
    verticalRules.push(0);
  }
  return { columns, verticalRules };
};

/**
 * 表を生成する．
 * 子要素には Markdown の表を記述する．キャプションは表の上に置く．
 * 列の揃え・幅と縦罫線は，`columns` に LaTeX の tabular 環境と同様の形式で指定する（{@link parseColumns}）．
 * 横罫線は，表の上端，見出し行の下，表の下端に引く．
 * 罫線行（`---` または `===` のみの行）を記述した場合は，その位置にのみ横罫線を引く．
 * 表の幅は列幅の合計とする．
 */
export const Table = ({
  caption,
  label,
  place = "h",
  columns,
  children,
}: {
  caption: InlineChildren;
  label: string;
  place?: Placement;
  columns?: string;
  children?: unknown;
}) => {
  const tables = flatten(children).filter((value) =>
    hasType<MdTable>(value, "mdTable"),
  );
  if (tables.length !== 1) {
    throw new Error(`Table（${label}）には表を 1 つ記述してください．`);
  }
  return wrapFloat(
    [
      captionBlock("表", label, caption),
      createTable(tables[0], label, {
        ...(columns !== undefined && parseColumns(columns, label)),
      }),
    ],
    { kind: "table", label, caption: toInlines(caption), placement: place },
  );
};

/**
 * 行番号とコードの間の空き（mm）．
 */
const lineNumberSep = 8;

/**
 * 行番号の数字 1 桁の幅（mm）．Noto Sans Mono の字幅（0.6 em）に ttFont の拡大率（0.95）を掛けた値．
 */
const lineNumberDigitWidth = 0.6 * 0.95 * fontSizes.base.size;

/**
 * キャプション付きのコードブロックを生成する．
 * 子要素にはコードブロック（```）を 1 つ記述する．キャプションは上に置き，コードブロックの上下に罫線を引いて行番号を付ける．
 */
export const Code = ({
  caption,
  label,
  place = "h",
  children,
}: {
  caption: InlineChildren;
  label: string;
  place?: Placement;
  children?: unknown;
}) => {
  const codes = flatten(children).filter(
    (value): value is Block =>
      typeof value === "object" &&
      value !== null &&
      (value as Block).type === "code",
  );
  if (codes.length !== 1) {
    throw new Error(
      `Code（${label}）にはコードブロックを 1 つ記述してください．`,
    );
  }
  const { lines, lang } = codes[0] as Extract<Block, { type: "code" }>;
  const code = lstlisting(lines, {
    lang,
    label,
    style: {
      // コードブロックの上下に罫線を引く
      border: vertical(solid(lineWidth, black)),
      lineNumberPadding: physical(
        codeRulePadding,
        lineNumberSep,
        codeRulePadding,
        0,
      ),
      codePadding: physical(codeRulePadding, 0),
      // 既定の列幅は字幅を小さく見積もっており，2 桁以上の行番号が折り返されるため明示する
      lineNumberColumnWidth:
        lineNumberSep +
        String(lines.length).length * lineNumberDigitWidth +
        0.1,
    },
  });
  return wrapFloat([captionBlock("ソースコード", label, caption), code], {
    kind: "code",
    label,
    caption: toInlines(caption),
    placement: place,
  });
};

// ------
// Markdown の表
// ------

type MdRow = { readonly _type: "mdRow"; cells: MdTableCell[] };

/**
 * Markdown の表のセルを生成する．
 */
const mdCell = ({ children }: { children?: unknown }): MdTableCell => {
  return {
    _type: "mdCell",
    inlines: toInlines(children),
  };
};

/**
 * 子要素をそのまま返す．
 */
const passThrough = ({ children }: { children?: unknown }) => {
  return flatten(children);
};

export const mdTableComponents = {
  table: ({ children }: { children?: unknown }): MdTable => ({
    _type: "mdTable",
    rows: flatten(children)
      .filter((value) => hasType<MdRow>(value, "mdRow"))
      .map((row) => row.cells),
  }),
  thead: passThrough,
  tbody: passThrough,
  tr: ({ children }: { children?: unknown }): MdRow => ({
    _type: "mdRow",
    cells: flatten(children).filter((value) =>
      hasType<MdTableCell>(value, "mdCell"),
    ),
  }),
  td: mdCell,
  th: mdCell,
};
