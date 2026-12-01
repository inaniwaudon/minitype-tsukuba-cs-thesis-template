import { readFileSync } from "node:fs";
import {
  type Block,
  box,
  command,
  formatPages,
  hbox,
  type InlineExtender,
  type InlineOrExtender,
  li1,
  p,
  parseBibtex,
  type Reference,
  type ReferenceRecord,
} from "@minitype/minitype";
import { publications } from "../info.js";
import {
  black,
  gapBetween,
  italicFont,
  labelSep,
  latinEm,
  paragraphStyle,
  sizes,
  tpt,
} from "./style.js";

// 参考文献を src/references.bib から読み込み，引用順に番号を振る（junsrt.bst 相当）．
// BibTeX の解析は minitype の parseBibtex（citation-js）に任せ，整形のみを本モジュールで行う．

/** citation-js が変換しない \LaTeX，\TeX を文字に変換する． */
const decodeLatex = (text: string) =>
  text.replace(/\\((?:La)?TeX)(\{\})?\s*/g, "$1");

/** ひらがな，カタカナ，漢字，全角記号を含むか判定する（pBibTeX の is.kanji.str$ に相当）． */
const isKanji = (text: string) => /[　-ヿ㐀-鿿＀-￯]/.test(text);

/** 著者論文リストで自分の名前に引く下線． */
const authorUnderline = { width: tpt(0.4), color: black, offset: tpt(1.5) };

/**
 * 著者名を列挙する（jplain.bst の format.names に相当）．
 * underlineNames に含まれる名前には下線を引く．
 */
const formatNames = (
  authors: string[],
  underlineNames: string[] = [],
): InlineOrExtender[] => {
  const names = [...authors];
  const kanji = names.some(isKanji);
  const others = names.at(-1) === "others";
  if (others) {
    names.pop();
  }
  const inlines = names.map((name): InlineOrExtender => {
    const decoded = decodeLatex(name);
    return underlineNames.includes(decoded)
      ? command(decoded, { style: { underline: authorUnderline } })
      : decoded;
  });
  const join = (separators: string[]) =>
    inlines.flatMap((inline, i) =>
      i === 0 ? [inline] : [separators[i - 1], inline],
    );
  if (others) {
    return [
      ...join(inlines.map(() => (kanji ? "，" : ", "))),
      kanji ? "ほか" : " et al.",
    ];
  }
  if (inlines.length <= 2 || kanji) {
    return join(inlines.map(() => (kanji ? "，" : " and ")));
  }
  return join(
    inlines.map((_, i) => (i === inlines.length - 2 ? ", and " : ", ")),
  );
};

/** 和文を含まない場合のみイタリック体とする（jplain.bst の emphasize に相当）． */
const emphasize = (text: string): InlineOrExtender[] => {
  if (!text) {
    return [];
  }
  const decoded = decodeLatex(text);
  return isKanji(decoded)
    ? [decoded]
    : [command(decoded, { style: { font: italicFont } })];
};

/** ブロック内の項目．空の項目は除く． */
const items = (...values: (string | undefined | InlineOrExtender[])[]) =>
  values
    .map((value) => (Array.isArray(value) ? value : [value ?? ""]))
    .filter((value) => value.some((inline) => inline !== ""));

/**
 * 文献の項目を整形する．
 * ブロック（著者，題目，出版情報等）をピリオドで，ブロック内の項目をカンマで区切る．
 * 和文の文献（著者名または題目に和文を含む）では，本文と同様に全角の「，」「．」で区切る．
 */
const formatEntry = (
  ref: Reference,
  underlineNames: string[] = [],
): InlineOrExtender[] => {
  const title = decodeLatex(ref.title);
  const kanji = isKanji([...ref.authors, title].join(""));
  const year = ref.year ? String(ref.year) : "";
  const volumeNumber = (value: { volume?: string; number?: string }) => [
    value.volume && `Vol. ${value.volume}`,
    value.number && `No. ${value.number}`,
  ];
  const pages = (value: { pages?: number | [number, number] }) =>
    value.pages !== undefined ? formatPages(value.pages) : "";

  const blocks: InlineOrExtender[][][] = [
    items(formatNames(ref.authors, underlineNames)),
  ];
  switch (ref.type) {
    case "article":
      blocks.push(items(title));
      blocks.push(
        items(emphasize(ref.journal), ...volumeNumber(ref), pages(ref), year),
      );
      break;
    case "book":
      blocks.push(items(emphasize(ref.title)));
      blocks.push(
        items(
          ref.volume && `Vol. ${ref.volume}`,
          ref.publisher,
          ref.address,
          ref.edition && `${ref.edition} edition`,
          year,
        ),
      );
      break;
    case "inproceedings": {
      const booktitle = emphasize(ref.booktitle);
      blocks.push(items(title));
      blocks.push(
        items(
          // 和文の書名には「In」を付けない
          booktitle.length > 0 && !isKanji(ref.booktitle)
            ? ["In ", ...booktitle]
            : booktitle,
          ...volumeNumber(ref),
          pages(ref),
          ref.address,
          ref.publisher,
          year,
        ),
      );
      break;
    }
    case "phdthesis":
    case "masterthesis":
      blocks.push(items(title));
      blocks.push(
        items(
          ref.type === "phdthesis" ? "PhD thesis" : "Master's thesis",
          ref.school,
          year,
        ),
      );
      break;
    case "webpage":
      blocks.push(items(title));
      blocks.push(items(ref.url, year));
      break;
    case "misc":
      blocks.push(items(title));
      blocks.push(items(ref.howpublished, year));
      break;
  }
  blocks.push(items(ref.note && decodeLatex(ref.note)));
  return blocks
    .filter((block) => block.length > 0)
    .flatMap((block, i, all) => {
      const inlines = block.flatMap((item, j) =>
        j === 0 ? item : [kanji ? "，" : ", ", ...item],
      );
      // 末尾にピリオドがなければ追加する（BibTeX の add.period$ に相当）
      const last = inlines.at(-1);
      const period =
        typeof last === "string" && /[.!?．。！？]$/.test(last)
          ? []
          : [kanji ? "．" : "."];
      // 全角のピリオドは後ろにアキを含むため，空白は欧文の文献のみ加える
      const space = i < all.length - 1 && !kanji ? [" "] : [];
      return [...inlines, ...period, ...space];
    });
};

// ------
// 引用
// ------

const bibPath = new URL("../references.bib", import.meta.url);

type Store = { entries: ReferenceRecord; cited: string[] };

declare global {
  // vite-plugin の開発サーバでは，MDX から参照される本モジュールと index.ts から参照される
  // 本モジュールが別々に評価されることがあるため，状態を globalThis で共有する．
  var __thesisBibliography: Store | undefined;
}

globalThis.__thesisBibliography ??= { entries: {}, cited: [] };
const store = globalThis.__thesisBibliography;

/** 文献データベースを読み込み直し，引用済みの文献をリセットする．MDX の評価前に呼び出す． */
export const resetCitations = () => {
  store.entries = parseBibtex(readFileSync(bibPath, "utf8"));
  store.cited = [];
};

const bibId = (key: string) => `bib-${key}`;

/**
 * 文献を引用する（LaTeX の \cite に相当）．
 * 番号は本文中での初出順に振られる．複数のキーを指定した場合は [1, 2] の形式で表記する．
 */
export const cite = (...keys: string[]): InlineExtender => {
  const numbers = keys.map((key) => {
    if (!(key in store.entries)) {
      console.warn(`Citation not found: ${key}`);
      return undefined;
    }
    if (!store.cited.includes(key)) {
      store.cited.push(key);
    }
    return store.cited.indexOf(key) + 1;
  });
  return {
    type: "inlineExtender",
    function: () => [
      "[",
      ...numbers.flatMap((number, i) => [
        ...(i > 0 ? [", "] : []),
        number === undefined
          ? "?"
          : {
              type: "command" as const,
              body: [String(number)],
              link: {
                type: "destination" as const,
                destination: bibId(keys[i]),
              },
            },
      ]),
      "]",
    ],
  };
};

/** Times の文字幅（em）． */
const BRACKET_WIDTH = 0.333;
const DIGIT_WIDTH = 0.5;

/**
 * 参考文献リスト（LaTeX の thebibliography 環境に相当）を生成する．
 * 番号は \labelwidth の幅で右揃えとし，\labelsep（0.5em）を空けて本文を続ける．
 */
export const bibliography = (): Block[] => {
  const digits = String(Math.max(store.cited.length, 1)).length;
  const labelWidth = (2 * BRACKET_WIDTH + digits * DIGIT_WIDTH) * latinEm;
  const items = store.cited.map((key, i) => ({
    ...p(
      [
        [
          hbox(labelWidth, [`[${i + 1}]`], { align: "right" }),
          hbox(labelSep, []),
          ...formatEntry(store.entries[key]),
        ],
      ],
      {
        ...paragraphStyle,
        // 番号は 1 行目の左端（\leftmargin の外側）に置く
        firstIndent: -(labelWidth + labelSep),
        indent: labelWidth + labelSep,
      },
    ),
    id: bibId(key),
  }));
  return [
    box(items, {
      splitable: true,
      trimTrailingLeading: false,
      // 項目の間に \itemsep（4.5pt）+ \parsep（4.5pt）を空ける
      gaps: [
        [
          "paragraph",
          "paragraph",
          gapBetween(
            sizes.normalsize.lineHeight + tpt(9),
            sizes.normalsize,
            sizes.normalsize,
          ),
        ],
      ],
    }),
  ];
};

/**
 * 著者論文リストの区分（学術論文誌，国際会議等）の文献を，番号なしの箇条書きで列挙する．
 * src/info.ts の publications.authorNames に含まれる著者名には下線を引く．
 * MDX の箇条書きと同じく，li1 の項目を gapRole="list" のボックスにまとめる．
 */
export const publicationList = (keys: string[]): Block =>
  box(
    keys
      .filter((key) => {
        if (!(key in store.entries)) {
          console.warn(`Publication not found: ${key}`);
          return false;
        }
        return true;
      })
      .map((key) =>
        li1([formatEntry(store.entries[key], publications.authorNames)]),
      ),
    { gapRole: "list", splitable: true },
  );
