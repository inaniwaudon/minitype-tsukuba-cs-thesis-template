import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  type Block,
  type BlockExtender,
  type InlineOrExtender,
  newpage,
} from "@minitype/minitype";
import {
  Command,
  evaluateMdxString,
  Fn,
  type InlineChildren,
} from "@minitype/tsx";
import { resetCitations } from "./bibliography.js";
import * as components from "./components.js";
import { APPENDIX_HEADING_PREFIX, MAIN_START } from "./frontmatter.js";
import { preprocessTables, resetTables } from "./table.js";
import type { LofEntry, TocEntry } from "./toc.js";
import { preprocessUnits } from "./units.js";

const srcDir = new URL("../", import.meta.url);

/**
 * MDX ファイルで使用できるコンポーネント．
 */
const mdxComponents = {
  Cite: components.Cite,
  Code: components.Code,
  Description: components.Description,
  Figure: components.Figure,
  Publications: components.Publications,
  Table: components.Table,
  ...components.mdTableComponents,
  // 区切り線（---- 等）は改ページとする
  hr: newpage,
  // URL は本文と同じ書体で組む．
  // remark-gfm の脚注参照は脚注番号に変換し，脚注からの戻りリンクは除去する．
  a: ({
    href,
    id,
    children,
    "data-footnote-ref": footnoteRef,
    "data-footnote-backref": footnoteBackref,
  }: {
    href?: string;
    id?: string;
    children?: InlineChildren;
    "data-footnote-ref"?: unknown;
    "data-footnote-backref"?: unknown;
  }) => {
    if (footnoteBackref !== undefined) {
      return null;
    }
    if (footnoteRef !== undefined && id?.startsWith("user-content-fnref-")) {
      return Fn({ label: id.slice("user-content-fnref-".length) });
    }
    return Command({
      link: { type: "url", url: href ?? "" },
      children: children ?? href,
    });
  },
};

type Blocks = (Block | BlockExtender)[];
type MdxOptions = NonNullable<Parameters<typeof evaluateMdxString>[1]>;

/**
 * MDX ファイルを評価し，ブロックの配列を返す．
 */
const evaluate = async (path: string) => {
  const source = await readFile(path, "utf-8");
  const { blocks } = await evaluateMdxString(
    preprocessUnits(preprocessTables(source)),
    {
      baseUrl: pathToFileURL(path),
      // 独自のラッパ（表のセル等）を返すコンポーネントを含むため，型を変換して渡す
      components: {
        ...mdxComponents,
        code: components.mdCode,
      } as unknown as MdxOptions["components"],
      // Figure 等の src は，MDX ファイルからではなく src からの相対パスとして解決する
      resolveAsset: (src) => fileURLToPath(new URL(src, srcDir)),
    },
  );
  return components.flatten(blocks).filter(Boolean) as Blocks;
};

export type Content = {
  abstract: Blocks;
  /** 章ごとのブロック． */
  chapters: Blocks[];
  acknowledgments: Blocks;
  /** 著者論文リスト．publications.mdx がない場合は空． */
  publications: Blocks;
  /** 付録の章ごとのブロック． */
  appendices: Blocks[];
  /** 本文の目次のエントリ． */
  toc: TocEntry[];
  /** 付録の目次のエントリ． */
  appendixToc: TocEntry[];
  /** 図目次のエントリ． */
  lof: LofEntry[];
  /** 表目次のエントリ． */
  lot: LofEntry[];
};

/**
 * ブロックが見出し（h1–h4）かどうかを判定する．
 */
const isHeading = (
  block: unknown,
): block is Block & { type: "text"; textType: string } => {
  return (
    typeof block === "object" &&
    block !== null &&
    (block as Block).type === "text" &&
    /^h[1-4]$/.test((block as { textType: string }).textType)
  );
};

/**
 * 概要・謝辞・著者論文リストとして扱う src/chapters 内のファイル名．
 */
const ABSTRACT_FILE = "abstract.mdx";
const ACKNOWLEDGMENTS_FILE = "acknowledgments.mdx";
const PUBLICATIONS_FILE = "publications.mdx";
/**
 * 付録として扱う src/chapters 内のファイル名（99a-xxx.mdx，99b-xxx.mdx，...）．
 */
const APPENDIX_FILE = /^99[a-z]-/;

const chapterDir = new URL("chapters/", srcDir);

/**
 * 本文・付録の章の MDX ファイルのパスを，ファイル名順に返す．
 */
export const chapterFiles = () => {
  const files = readdirSync(chapterDir)
    .filter(
      (name) =>
        name.endsWith(".mdx") &&
        name !== ABSTRACT_FILE &&
        name !== ACKNOWLEDGMENTS_FILE &&
        name !== PUBLICATIONS_FILE,
    )
    .sort()
    .map((name) => fileURLToPath(new URL(name, chapterDir)));
  const isAppendix = (file: string) => APPENDIX_FILE.test(basename(file));
  return {
    chapters: files.filter((file) => !isAppendix(file)),
    appendices: files.filter(isAppendix),
  };
};

/**
 * 概要の MDX ファイルのパスを返す．
 */
export const abstractFile = () => {
  return fileURLToPath(new URL(ABSTRACT_FILE, chapterDir));
};

/**
 * MDX ファイルを評価する．
 * src/chapters 内の abstract.mdx を概要，acknowledgments.mdx を謝辞，publications.mdx を著者論文リストとし，
 * それ以外の MDX ファイルをファイル名順に連結したものを本文とする（各ファイルの先頭の見出し（#）が章見出しとなる）．
 * ただし，99a-，99b-，... で始まる MDX ファイルは，同様にファイル名順に連結して付録とする．
 */
export const loadContent = async (): Promise<Content> => {
  // 開発サーバでの再組版時に，前回の評価で登録された状態が残らないようにする．
  resetCitations();
  resetTables();
  const load = (file: string) =>
    evaluate(fileURLToPath(new URL(file, chapterDir)));
  const optional = (file: string) =>
    existsSync(new URL(file, chapterDir)) ? load(file) : Promise.resolve([]);

  const abstract = await optional(ABSTRACT_FILE);

  const files = chapterFiles();

  const chapters: Blocks[] = [];
  for (const file of files.chapters) {
    chapters.push(await evaluate(file));
  }

  const acknowledgments = await optional(ACKNOWLEDGMENTS_FILE);
  const publications = await optional(PUBLICATIONS_FILE);
  // 著者論文リストの見出し（学術論文誌，国際会議等）には番号を振らず，目次にも載せない
  for (const block of publications) {
    if (isHeading(block)) {
      (block as { unnumbered?: boolean }).unnumbered = true;
    }
  }

  // 付録は参考文献の後に置くため，引用番号が本文・謝辞の後に振られるよう最後に評価する
  const appendices: Blocks[] = [];
  for (const file of files.appendices) {
    appendices.push(await evaluate(file));
  }

  // 見出しに ID を振り，目次のエントリを作成する．
  // 番号は章・節・小節に振る．
  // 付録では章の番号を 1 から振り直す．
  const lof: LofEntry[] = [];
  const lot: LofEntry[] = [];
  // 図目次・表目次で章の区切りを判定するための，本文と付録を通した章の連番
  let chapterSequence = 0;

  const collect = (blocks: Blocks, toc: TocEntry[], appendix: boolean) => {
    const counter = [0, 0, 0];
    for (const block of blocks) {
      if (isHeading(block)) {
        const level = Number(block.textType.slice(1));
        const text = block as unknown as {
          lines: InlineOrExtender[][];
          id?: string;
        };

        if (level <= 3) {
          counter[level - 1]++;
          counter.fill(0, level);
        }

        if (level === 1) {
          chapterSequence++;
        }

        const number = level <= 3 ? counter.slice(0, level) : undefined;
        // 本文の最初の章見出しは，本文のページ番号の基準とする
        text.id ??= appendix
          ? `${APPENDIX_HEADING_PREFIX}${counter.join("-")}-${toc.length}`
          : toc.length === 0
            ? MAIN_START
            : `heading-${counter.join("-")}-${toc.length}`;

        if (level <= 3) {
          toc.push({
            level: level as 1 | 2 | 3,
            id: text.id,
            number,
            appendix,
            inlines: text.lines.flat(),
          });
        }
      }

      const info = components.floatInfo(block);
      if (info && info.kind !== "code") {
        (info.kind === "figure" ? lof : lot).push({
          label: info.label,
          chapter: chapterSequence,
          inlines: info.caption,
        });
      }
    }
  };
  const toc: TocEntry[] = [];
  const appendixToc: TocEntry[] = [];
  collect(chapters.flat(), toc, false);
  collect(appendices.flat(), appendixToc, true);

  return {
    abstract,
    chapters,
    acknowledgments,
    publications,
    appendices,
    toc,
    appendixToc,
    lof,
    lot,
  };
};
