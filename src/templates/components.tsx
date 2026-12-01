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
  p,
  physical,
  pt,
  ratio,
  ref,
} from "@minitype/minitype";
import { type InlineChildren, InlineMath } from "@minitype/tsx";
import { cite, publicationList } from "./bibliography.js";
import {
  captionStyle,
  gapBetween,
  labelSep,
  leftMargins,
  mathSymbolFont,
  pageBottom,
  pageTop,
  paragraphStyle,
  sizes,
  textHeight,
  textTop,
  textWidth,
  tpt,
} from "./style.js";
import { createTable, type MdTable, type MdTableCell } from "./table.js";

// ------
// 共通
// ------

/** 入れ子の配列を平坦にする（MDX の子要素は任意の深さの配列で渡される）． */
export const flatten = (value: unknown): unknown[] =>
  Array.isArray(value) ? value.flatMap(flatten) : [value];

/** オブジェクトが指定した `_type` を持つかどうか． */
const hasType = <T,>(value: unknown, type: string): value is T =>
  typeof value === "object" &&
  value !== null &&
  (value as { _type?: unknown })._type === type;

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
 * 文献を引用する（LaTeX の \cite に相当）．
 * 複数の文献はカンマ区切りで指定する（例：`<Cite id="a,b" />`）．
 */
export const Cite = ({ id }: { id: string }) =>
  cite(...id.split(",").map((key) => key.trim()));

/**
 * 著者論文リストの区分の文献．publications.mdx で用いる．
 * 文献は src/references.bib に記述し，キーをカンマ区切りで指定する（例：`<Publications ids="a,b" />`）．
 */
export const Publications = ({ ids }: { ids: string }) =>
  publicationList(ids.split(",").map((key) => key.trim()));

// ------
// 数式
// ------

/** インライン数式のうち，記号 1 文字からなるものを Computer Modern の記号で組む． */
const mathSymbols: Record<string, string> = {
  "\\backslash": "\\",
  "\\setminus": "∖",
  "\\times": "×",
  "\\pm": "±",
  "\\cdot": "⋅",
};

/**
 * MDX の `<code>` 要素の変換．
 * - インラインコード：`c` コマンド（タイプライタ体）
 * - インライン数式：記号 1 文字からなるものは数式記号フォントで，それ以外は数式として組む
 * - コードブロック・ディスプレイ数式：tsx の既定の `<pre>` の変換に委ねる
 */
export const Code = ({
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
  // tsx の既定の `<pre>` が処理するコードブロックのラッパー（MdxCodeWrapper）
  return {
    _type: "mdxCode",
    ...(lang !== undefined && { lang }),
    ...(typeof dataMeta === "string" && { meta: dataMeta }),
    content: source,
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

const isDescWrapper = <T,>(value: unknown, type: string): value is T =>
  typeof value === "object" &&
  value !== null &&
  (value as { type?: unknown }).type === type;

/**
 * 説明リスト（LaTeX の description 環境に相当）．
 * 子要素には標準の `<Dt>`（見出し）と `<Dd>`（本文）を交互に並べる．
 * jreport と同様に，見出しを太字（ゴシック体）で行頭に置き，\labelsep を空けて本文を続ける．
 * 2 行目以降は \leftmargin だけ字下げし，項目内の \parskip はサンプルと同様に 1pt とする．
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
      // 本文の段落と同様に，最終行の行送りを含める
      trimTrailingLeading: false,
      gaps: [
        // \itemsep（4.5pt）+ \parskip（1pt）
        [
          "paragraph",
          "paragraph",
          gapBetween(
            sizes.normalsize.lineHeight + tpt(5.5),
            sizes.normalsize,
            sizes.normalsize,
          ),
        ],
      ],
    },
  );
};

// ------
// 図表
// ------

/** フロートの配置．t：ページ上端，b：ページ下端，h：その位置． */
export type Placement = "t" | "b" | "h";

/** 長さの指定（例：`3cm`，`30mm`，`0.5`（版面幅に対する比率），`50%`）を mm に変換する． */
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

/** src ディレクトリ．図のパスはここからの相対パスで指定する． */
const srcDir = fileURLToPath(new URL("../", import.meta.url));

/** 図のパスを解決する（絶対パス以外は src からの相対パスとする）． */
const resolveSrc = (src: string) =>
  path.isAbsolute(src) ? src : path.join(srcDir, src);

/** キャプション（「図 2.1: 図の例」）．LaTeX の \@makecaption に相当する． */
const captionBlock = (
  kind: "図" | "表",
  label: string,
  caption: InlineChildren,
): Block =>
  ({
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
    style: captionStyle,
  }) as Block;

/** 図表のブロックの情報．目次の生成やフロートの配置の調整に用いる． */
export type FloatMeta = {
  kind: "figure" | "table";
  label: string;
  caption: InlineOrExtender[];
  placement: Placement;
};

const floatRegistry = new WeakMap<object, FloatMeta>();

/** ブロックが図表（FigureFloat，TableFloat）であれば，その情報を返す． */
export const floatInfo = (block: unknown) =>
  typeof block === "object" && block !== null
    ? floatRegistry.get(block)
    : undefined;

/**
 * フロートのボックス．LaTeX のフロートの寸法（\abovecaptionskip 10pt 等）を再現する．
 * 一部の値は sample-jp-utf8 の組版結果からの実測値である．
 */
const floatBoxStyle = (meta: FloatMeta) => {
  const captionFirst = meta.kind === "table";
  return {
    splitable: false,
    trimTrailingLeading: false,
    gapRole: `${meta.kind}-${meta.placement}`,
    // 上端：表はキャプションの前に \abovecaptionskip，図は版面の上端（minitype の版面の上端との差）
    padding: physical(
      captionFirst ? tpt(10) : meta.placement === "t" ? textTop - pageTop : 0,
      0,
      // 下端フロートは，版面の下端（\textheight）に揃える
      meta.placement === "b"
        ? captionFirst
          ? pageBottom - textTop - textHeight
          : pt(4.69)
        : 0,
      0,
    ),
    gaps: [
      // 図の下端からキャプションのベースラインまで（\abovecaptionskip を含む）
      ["image", "caption", pt(19.15)],
      // キャプションの行から表の罫線まで
      ["caption", "table", pt(-0.5)],
    ] as Gap[],
  };
};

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
 * 図（LaTeX の figure 環境＋\includegraphics＋\caption に相当）．
 * 画像は中央に配置し，キャプションを下に置く．
 */
export const FigureFloat = ({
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
 * 表（LaTeX の table 環境＋\caption＋tabular に相当）．
 * 子要素には Markdown の表を記述する．キャプションは表の上に置く．
 * 縦罫線は既定では引かず，`verticalRules` を指定した場合のみ引く．
 * 表の幅は既定では内容の自然幅とし，`width` を指定した場合はその幅に列幅を調整する．
 */
export const TableFloat = ({
  caption,
  label,
  place = "h",
  verticalRules = false,
  width,
  children,
}: {
  caption: InlineChildren;
  label: string;
  place?: Placement;
  verticalRules?: boolean;
  width?: string | number;
  children?: unknown;
}) => {
  const tables = flatten(children).filter((value) =>
    hasType<MdTable>(value, "mdTable"),
  );
  if (tables.length !== 1) {
    throw new Error(`TableFloat（${label}）には表を 1 つ記述してください．`);
  }
  return wrapFloat(
    [
      captionBlock("表", label, caption),
      createTable(tables[0], label, {
        verticalRules,
        width: width === undefined ? undefined : parseLength(width),
      }),
    ],
    { kind: "table", label, caption: toInlines(caption), placement: place },
  );
};

// ------
// Markdown の表
// ------

type CellProps = {
  children?: unknown;
  align?: string;
  style?: { textAlign?: string };
};

const alignOf = ({ align, style }: CellProps): MdTableCell["align"] => {
  const value = align ?? style?.textAlign;
  return value === "right" ? "right" : value === "center" ? "center" : "left";
};

type MdRow = { readonly _type: "mdRow"; cells: MdTableCell[] };

const mdCell = (props: CellProps): MdTableCell => ({
  _type: "mdCell",
  inlines: toInlines(props.children),
  align: alignOf(props),
});

const passThrough = ({ children }: { children?: unknown }) => flatten(children);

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
