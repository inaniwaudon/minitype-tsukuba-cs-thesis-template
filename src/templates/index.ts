import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type Block,
  type BlockExtender,
  type BlockLabel,
  type BlockTransformer,
  clearpage,
  em,
  footnoteTransformer,
  type Group,
  hbox,
  type LabelCounterFormatContext,
  type MiniTypeOptions,
  minitype,
  newpage,
  resetLabel,
} from "@minitype/minitype";
import { thesis } from "../info.js";
import { bibliography } from "./bibliography.js";
import { floatInfo } from "./components.js";
import {
  abstractFile,
  type Content,
  chapterFiles,
  loadContent,
} from "./content.js";
import { cover } from "./cover.js";
import {
  APPENDIX_HEADING_PREFIX,
  abstractPage,
  appendixLetter,
  chapterSpace,
  MAIN_START,
  nombre,
  sectionNumber,
  unnumberedChapter,
} from "./frontmatter.js";
import { fontSizes } from "./styles/font.js";
import { documentStyle } from "./styles/index.js";
import { resolveTableWidths } from "./table.js";
import { listOfFigures, listOfTables, tableOfContents } from "./toc.js";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
process.chdir(root);

// minitype は指定したフォントの他に既定のフォントを読み込むため，フォントのディレクトリに複製しておく．
const fallbackFont = path.join(root, "fonts/SourceHanSerifJP-Regular.otf");
if (!existsSync(fallbackFont)) {
  await copyFile(
    path.join(
      root,
      "node_modules/@minitype/minitype/fonts/SourceHanSerifJP-Regular.otf",
    ),
    fallbackFont,
  );
}

const options: MiniTypeOptions = {
  fontDir: path.join(root, "fonts"),
  disableDefaultTransformers: true,
  blockTransformers: [
    // 見出し番号
    (({ labels, location: { current } }) => {
      if (
        current.type !== "text" ||
        !/^h[1-3]$/.test(current.textType) ||
        current.unnumbered
      ) {
        return;
      }
      const label = labels.block.id[current.id ?? ""];
      if (!label || !Array.isArray(label.index)) {
        return;
      }
      const index = label.index;
      const appendix = current.id?.startsWith(APPENDIX_HEADING_PREFIX) ?? false;
      switch (current.textType) {
        case "h1":
          // 「第 n 章」（付録では「付録 A」）の後に 1zw を空ける．和欧文間のアキは minitype の既定に任せる
          current.lines[0].unshift(
            ...(appendix
              ? ["付録", appendixLetter(index[0])]
              : ["第", String(index[0]), "章"]),
            hbox(em(1), []),
          );
          break;
        case "h2":
        case "h3": {
          // 番号の後に 1em を空ける
          const depth = current.textType === "h2" ? 2 : 3;
          current.lines[0].unshift(
            sectionNumber(index.slice(0, depth), appendix),
            hbox(em(1), []),
          );
          break;
        }
      }
    }) satisfies BlockTransformer,
    // 脚注番号（番号を 1.8em の幅で右揃え）
    footnoteTransformer({ scale: em(0.7), blockOffset: em(0.35) }),
  ],
  metadata: {
    title: thesis.title.replace(/\n/g, ""),
    author: thesis.author,
  },
};

// ------
// 文書の構築
// ------

type Blocks = (Block | BlockExtender)[];

/**
 * 組版結果から得られる，次の組版で用いる調整情報．
 */
type Adjustment = {
  /** 概要の本文の行数． */
  abstractLines: number;
  /** 上端フロートを，指定したブロックの直前に移動する（ラベル → ブロック ID）． */
  floatMoves: Map<string, string>;
};

/**
 * 章の本文のブロックに ID を振る．フロートの移動先の指定に用いる．
 */
const assignIds = (chapters: Blocks[]) => {
  chapters.forEach((blocks, i) => {
    blocks.forEach((block, j) => {
      const info = floatInfo(block);
      if (info) {
        (block as Block).id ??= floatId(info.label);
      } else if ("type" in block && block.type !== "float") {
        (block as Block).id ??= `block-${i}-${j}`;
      }
    });
  });
};

/**
 * フロートのブロックの ID を返す．
 */
const floatId = (label: string) => {
  return `float-${label}`;
};

/**
 * フロートの移動を適用する．
 */
const applyFloatMoves = (chapters: Blocks[], moves: Map<string, string>) => {
  return chapters.map((blocks) => {
    const isMoved = (block: Block | BlockExtender) => {
      const info = floatInfo(block);
      return info !== undefined && moves.has(info.label);
    };
    const moved = blocks.filter((block) => !isMoved(block));
    // 移動先が別の移動するフロートの場合があるため，挿入できなくなるまで繰り返す
    let pending = blocks.filter(isMoved);
    let progressed = true;
    while (pending.length > 0 && progressed) {
      progressed = false;
      pending = pending.filter((block) => {
        const target = moves.get(floatInfo(block)?.label ?? "");
        if (target === "end") {
          moved.push(block);
          progressed = true;
          return false;
        }
        const index = moved.findIndex(
          (candidate) => (candidate as Block).id === target,
        );
        if (index < 0) {
          return true;
        }
        moved.splice(index, 0, block);
        progressed = true;
        return false;
      });
    }
    // 移動先が見つからないフロートは，元の位置（直前のブロックの後）に戻す
    for (const block of pending) {
      const original = blocks.indexOf(block);
      const previous = blocks
        .slice(0, original)
        .reverse()
        .find((candidate) => moved.includes(candidate));
      moved.splice(previous ? moved.indexOf(previous) + 1 : 0, 0, block);
    }
    return moved;
  });
};

/**
 * 章ごとに，コードブロックの連番（1 始まり）に対応するソースコード（Code 要素）の番号を求める．
 * minitype はキャプションのないコードブロックも連番に数えるため，Code 要素のみを数えた番号に振り直す．
 */
const codeNumbers = (chapters: Blocks[]) => {
  const result: number[][] = [];
  for (const block of chapters.flat()) {
    if (
      "type" in block &&
      block.type === "text" &&
      block.textType === "h1" &&
      !block.unnumbered
    ) {
      result.push([]);
      continue;
    }
    const numbers = result.at(-1);
    if (!numbers) {
      continue;
    }
    const isCode = floatInfo(block)?.kind === "code";
    if (isCode || ("type" in block && block.type === "code")) {
      numbers.push((numbers.at(-1) ?? 0) + (isCode ? 1 : 0));
    }
  }
  return result;
};

/**
 * 図表等の番号を「章番号.連番」の形式で返す（章番号は `chapterNumber` で整形する）．
 */
const formatCounter = (
  chapters: Blocks[],
  chapterNumber: (index: number) => string,
) => {
  const numbers = codeNumbers(chapters);
  return ({ type, index, headingIndex }: LabelCounterFormatContext) => {
    const value =
      type === "code"
        ? (numbers[headingIndex[0] - 1]?.[index - 1] ?? index)
        : index;
    return headingIndex[0] === 0
      ? String(value)
      : `${chapterNumber(headingIndex[0])}.${value}`;
  };
};

/**
 * 調整情報をもとに文書を構築する．
 */
const build = async (adjustment: Adjustment) => {
  const content: Content = await loadContent();
  // 本文と付録の章をまとめて扱い，ブロックの ID が重複しないようにする
  const allChapters = [...content.chapters, ...content.appendices];
  assignIds(allChapters);
  const pruned = pruneAdjustment(adjustment, allChapters);
  const moved = applyFloatMoves(allChapters, pruned.floatMoves);
  const chapters = moved.slice(0, content.chapters.length);
  const appendices = moved.slice(content.chapters.length);
  const chapterBody = (blocks: Blocks) => [
    chapterSpace(),
    ...blocks,
    clearpage(),
  ];

  const acknowledgments = [
    ...unnumberedChapter("謝辞", "acknowledgments"),
    ...content.acknowledgments,
  ];
  // 著者論文リスト（publications.mdx がある場合のみ）
  const publications =
    content.publications.length > 0
      ? [
          ...unnumberedChapter("著者論文リスト", "publications"),
          ...content.publications,
          clearpage(),
        ]
      : [];
  // 参考文献は本文の評価後（引用の確定後）に生成する
  const references = [
    ...unnumberedChapter("参考文献", "references"),
    ...bibliography(),
  ];

  const toc = [
    ...content.toc,
    {
      level: 1 as const,
      id: "acknowledgments",
      inlines: ["謝辞"],
    },
    ...(content.publications.length > 0
      ? [{ level: 1 as const, id: "publications", inlines: ["著者論文リスト"] }]
      : []),
    {
      level: 1 as const,
      id: "references",
      inlines: ["参考文献"],
    },
    ...content.appendixToc,
  ];

  const groups: Group[] = [
    // 表紙・概要（ページ番号なし）
    {
      body: [
        cover(),
        newpage(),
        ...abstractPage(content.abstract, pruned.abstractLines),
        clearpage(),
      ],
    },

    // 目次・図目次・表目次（i, ii, ...）
    {
      body: [
        nombre("roman", "toc"),
        ...tableOfContents(toc),
        clearpage(),
        ...listOfFigures(content.lof),
        clearpage(),
        ...listOfTables(content.lot),
        clearpage(),
      ],
    },

    // 本文（1, 2, ...）
    {
      labelOptions: {
        counterResetAt: 1,
        formatCounter: formatCounter(chapters, String),
      },
      body: [
        nombre("arabic", MAIN_START),
        ...chapters.flatMap(chapterBody),
        ...acknowledgments,
        clearpage(),
        ...publications,
        ...references,
      ],
    },
  ];

  // 付録（「付録 A」「A.1」「図 A.1」とする）
  if (appendices.length > 0) {
    groups.at(-1)?.body.push(clearpage());
    groups.push({
      labelOptions: {
        counterResetAt: 1,
        formatCounter: formatCounter(appendices, appendixLetter),
      },
      body: [
        nombre("arabic", MAIN_START),
        resetLabel(),
        ...appendices.flatMap(chapterBody),
      ],
    });
  }

  await resolveTableWidths(options);
  return {
    output: minitype(groups, documentStyle, options),
    chapters: moved,
    adjustment: pruned,
  };
};

/**
 * 組版結果を調べ，配置の調整が必要な箇所の情報を返す．
 * - 概要の行数（上下中央に配置するため）
 * - 章の最初のページに置かれた上端フロート（章の最初のページには上端フロートを置かない）
 */
const inspect = (
  layout: BlockLabel[],
  chapters: Blocks[],
  previous: Adjustment,
): Adjustment => {
  const byId = new Map(layout.map((label) => [label.id, label]));
  const abstractBody = byId.get("abstract-body");
  const abstractLines = abstractBody?.height
    ? Math.round(abstractBody.height / fontSizes.base.lineHeight)
    : previous.abstractLines;

  const pageOf = (id: string) => byId.get(id)?.pageIndex ?? null;
  const pageOfLabel = (label: string) =>
    layout.find((entry) => entry.label === label)?.pageIndex ?? null;

  const floatMoves = new Map(previous.floatMoves);
  for (const blocks of chapters) {
    const headingId = blocks.find(
      (block) =>
        "type" in block && block.type === "text" && block.textType === "h1",
    ) as Block | undefined;
    const chapterPage = headingId?.id ? pageOf(headingId.id) : null;

    // 直前の本文のブロックより後のページに送られたフロート（種類ごと）．
    // minitype はすべてのフロートの順序を保つが，順序は種類（図・表）ごとに保てばよいため，
    // 送られたフロートより後にある別の種類のフロートは，送られたフロートの前に移動する．
    const deferred = new Map<string, string>();
    let lastBodyPage: number | null = null;
    for (const block of blocks) {
      const info = floatInfo(block);
      if (!info) {
        const id = (block as Block).id;
        lastBodyPage = (id ? pageOf(id) : null) ?? lastBodyPage;
        continue;
      }
      const page = pageOfLabel(info.label);
      // 本文中の図表（h）はフロートではないため対象外とする
      if (info.placement === "h") {
        lastBodyPage = page ?? lastBodyPage;
        continue;
      }
      const blocker = [...deferred].find(([kind]) => kind !== info.kind);
      if (blocker && !floatMoves.has(info.label)) {
        floatMoves.set(info.label, floatId(blocker[1]));
      }
      if (page !== null && lastBodyPage !== null && page > lastBodyPage) {
        if (!deferred.has(info.kind)) {
          deferred.set(info.kind, info.label);
        }
      }
    }

    blocks.forEach((block, i) => {
      const info = floatInfo(block);
      if (info?.placement !== "t") {
        return;
      }
      const page = pageOfLabel(info.label);
      if (page === null || page !== chapterPage || floatMoves.has(info.label)) {
        return;
      }
      // 次のページ以降から始まる最初のブロックの直前に移動する
      const next = blocks.slice(i + 1).find((candidate) => {
        const id = (candidate as Block).id;
        const candidatePage = id ? pageOf(id) : null;
        return candidatePage !== null && candidatePage > page;
      });
      floatMoves.set(info.label, (next as Block | undefined)?.id ?? "end");
    });
  }
  return { abstractLines, floatMoves };
};

/**
 * 2 つの調整情報が等しいかどうかを判定する．
 */
const sameAdjustment = (current: Adjustment, next: Adjustment) => {
  return (
    current.abstractLines === next.abstractLines &&
    current.floatMoves.size === next.floatMoves.size &&
    [...current.floatMoves].every(
      ([key, value]) => next.floatMoves.get(key) === value,
    )
  );
};

/**
 * 調整情報から，現在の文書に存在しないフロート・ブロックを参照する移動を取り除く．
 * 移動先は，フロートと同じ章のブロックに限る．
 */
const pruneAdjustment = (
  adjustment: Adjustment,
  chapters: Blocks[],
): Adjustment => {
  const valid = (label: string, target: string) =>
    chapters.some(
      (blocks) =>
        blocks.some((block) => floatInfo(block)?.label === label) &&
        (target === "end" ||
          blocks.some((block) => (block as Block).id === target)),
    );
  const floatMoves = new Map(
    [...adjustment.floatMoves].filter(([label, target]) =>
      valid(label, target),
    ),
  );
  return { ...adjustment, floatMoves };
};

// ------
// 調整情報のキャッシュ
// ------

// 収束した調整情報をキャッシュし，次回の組版の初期値とする．
// 入力の差分を検知し，変更のない章の調整情報のみを引き継ぐ．

const cachePath = path.join(
  root,
  "node_modules/.cache/minitype-thesis/adjustment.json",
);

type Cache = {
  /** すべての章に影響する入力のハッシュ． */
  shared: string;
  abstract: { hash: string; lines: number };
  /** 章のファイル名 → 章の内容のハッシュと，章内のフロートの移動． */
  chapters: Record<string, { hash: string; floatMoves: [string, string][] }>;
};

/**
 * 入力のハッシュ．
 */
type Inputs = {
  shared: string;
  abstract: string;
  /** 本文・付録の章（`build` の章と同じ順）． */
  chapters: { file: string; hash: string }[];
};

/**
 * ファイルの内容のハッシュを返す．存在しないファイルは無視する．
 */
const hashFiles = async (files: string[]) => {
  const hash = createHash("sha256");
  for (const file of files.filter((file) => existsSync(file))) {
    hash.update(path.relative(root, file));
    hash.update(await readFile(file));
  }
  return hash.digest("hex");
};

/**
 * すべての章に影響する入力（テンプレート・論文情報・参考文献・画像）のファイルを返す．
 */
const sharedFiles = async () => {
  const files = [
    path.join(root, "src/info.ts"),
    path.join(root, "src/references.bib"),
  ];
  for (const dir of ["src/templates", "src/assets"]) {
    const entries = await readdir(path.join(root, dir), {
      recursive: true,
      withFileTypes: true,
    }).catch(() => []);
    files.push(
      ...entries
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(entry.parentPath, entry.name)),
    );
  }
  return files.sort();
};

/**
 * 入力のハッシュを求める．
 */
const hashInputs = async (): Promise<Inputs> => {
  const { chapters, appendices } = chapterFiles();
  return {
    shared: await hashFiles(await sharedFiles()),
    abstract: await hashFiles([abstractFile()]),
    chapters: await Promise.all(
      [...chapters, ...appendices].map(async (file) => ({
        file: path.basename(file),
        hash: await hashFiles([file]),
      })),
    ),
  };
};

/**
 * キャッシュから，入力に変更のない部分の調整情報を読み込む．
 */
const loadAdjustment = async (inputs: Inputs): Promise<Adjustment> => {
  const adjustment: Adjustment = { abstractLines: 6, floatMoves: new Map() };
  let cache: Cache;
  try {
    cache = JSON.parse(await readFile(cachePath, "utf-8"));
  } catch {
    return adjustment;
  }
  if (cache.shared !== inputs.shared) {
    return adjustment;
  }
  if (cache.abstract?.hash === inputs.abstract) {
    adjustment.abstractLines = cache.abstract.lines;
  }
  for (const { file, hash } of inputs.chapters) {
    const chapter = cache.chapters?.[file];
    if (chapter?.hash === hash) {
      for (const [label, target] of chapter.floatMoves) {
        adjustment.floatMoves.set(label, target);
      }
    }
  }
  return adjustment;
};

/**
 * 調整情報を章ごとにキャッシュに保存する．
 */
const saveAdjustment = async (
  inputs: Inputs,
  adjustment: Adjustment,
  chapters: Blocks[],
) => {
  const cache: Cache = {
    shared: inputs.shared,
    abstract: { hash: inputs.abstract, lines: adjustment.abstractLines },
    chapters: {},
  };
  inputs.chapters.forEach(({ file, hash }, i) => {
    const labels = new Set(
      (chapters[i] ?? []).map((block) => floatInfo(block)?.label),
    );
    cache.chapters[file] = {
      hash,
      floatMoves: [...adjustment.floatMoves].filter(([label]) =>
        labels.has(label),
      ),
    };
  });
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, JSON.stringify(cache));
};

/**
 * 調整情報が変化しなくなるまで組版を繰り返す．
 */
const typeset = async () => {
  const inputs = await hashInputs();
  let adjustment = await loadAdjustment(inputs);
  for (let pass = 0; ; pass++) {
    const built = await build(adjustment);
    const next = inspect(
      await built.output.getLayout(),
      built.chapters,
      built.adjustment,
    );
    if (sameAdjustment(next, built.adjustment) || pass >= 4) {
      await saveAdjustment(inputs, next, built.chapters);
      return built.output;
    }
    adjustment = next;
  }
};

const output = await typeset();
await output.save(path.join(root, "thesis.pdf"));
