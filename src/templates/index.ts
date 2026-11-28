import { existsSync } from "node:fs";
import { copyFile } from "node:fs/promises";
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
  type InlineOrExtender,
  kern,
  type MiniTypeOptions,
  minitype,
  newpage,
  resetLabel,
} from "@minitype/minitype";
import { thesis } from "../info.js";
import { bibliography } from "./bibliography.js";
import { floatInfo } from "./components.js";
import { type Content, loadContent } from "./content.js";
import {
  APPENDIX_HEADING_PREFIX,
  abstractPage,
  appendixLetter,
  chapterSpace,
  cover,
  MAIN_START,
  nombre,
  sectionNumber,
  unnumberedChapter,
} from "./frontmatter.js";
import {
  documentStyle,
  isAscii,
  latinSize,
  sizes,
  tpt,
  xkanjiskip,
} from "./style.js";
import { resolveTableWidths } from "./table.js";
import { listOfFigures, tableOfContents } from "./toc.js";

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

/**
 * 見出し番号の後に，指定した幅のアキを kern で挿入する．
 * kern の単位は直後の文字の大きさであるため，見出しの先頭の文字が欧文の場合は欧文の大きさで換算する．
 */
const insertSpaceAfter = (
  line: InlineOrExtender[],
  index: number,
  width: number,
  size: number,
) => {
  const next = line[index];
  const latin = typeof next === "string" && isAscii(next);
  line.splice(index, 0, kern(width / (latin ? latinSize(size) : size)));
};

const options: MiniTypeOptions = {
  fontDir: path.join(root, "fonts"),
  disableDefaultTransformers: true,
  blockTransformers: [
    // 見出し番号（jreport.cls の \@makechapterhead，\@seccntformat に相当）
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
        case "h1": {
          // 「第 n 章」（付録では「付録 A」）の後に 1zw を空ける．和欧文間は文字の大きさによらず \xkanjiskip を空ける
          const zw = sizes.huge.size;
          const number = appendix
            ? [
                "付録",
                kern(xkanjiskip / latinSize(zw)),
                appendixLetter(index[0]),
              ]
            : [
                "第",
                kern(xkanjiskip / latinSize(zw)),
                String(index[0]),
                kern(xkanjiskip / zw),
                "章",
              ];
          current.lines[0].unshift(...number);
          insertSpaceAfter(current.lines[0], number.length, zw, zw);
          break;
        }
        case "h2":
          // 番号の後に \quad（1em）を空ける
          current.lines[0].unshift(sectionNumber(index.slice(0, 2), appendix));
          insertSpaceAfter(current.lines[0], 1, tpt(14.4), sizes.Large.size);
          break;
        case "h3":
          current.lines[0].unshift(sectionNumber(index.slice(0, 3), appendix));
          insertSpaceAfter(current.lines[0], 1, tpt(12), sizes.large.size);
          break;
      }
    }) satisfies BlockTransformer,
    // 脚注番号（\@makefntext：番号を 1.8em の幅で右揃え）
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

/** 組版結果から得られる，次の組版で用いる調整情報． */
type Adjustment = {
  /** 概要の本文の行数． */
  abstractLines: number;
  /** 上端フロートを，指定したブロックの直前に移動する（ラベル → ブロック ID）． */
  floatMoves: Map<string, string>;
};

/** 章の本文のブロックに ID を振る．フロートの移動先の指定に用いる． */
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

const floatId = (label: string) => `float-${label}`;

/** フロートの移動を適用する． */
const applyFloatMoves = (chapters: Blocks[], moves: Map<string, string>) =>
  chapters.map((blocks) => {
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
        const index = moved.findIndex((b) => (b as Block).id === target);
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
        .find((b) => moved.includes(b));
      moved.splice(previous ? moved.indexOf(previous) + 1 : 0, 0, block);
    }
    return moved;
  });

const build = async (adjustment: Adjustment) => {
  const content: Content = await loadContent();
  // 本文と付録の章をまとめて扱い，ブロックの ID が重複しないようにする
  const allChapters = [...content.chapters, ...content.appendices];
  assignIds(allChapters);
  const moved = applyFloatMoves(allChapters, adjustment.floatMoves);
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
        ...abstractPage(content.abstract, adjustment.abstractLines),
        clearpage(),
      ],
    },
    // 目次・図目次（i, ii, ...）
    {
      body: [
        nombre("roman", "toc"),
        ...tableOfContents(toc),
        clearpage(),
        ...listOfFigures(content.lof),
        clearpage(),
      ],
    },
    // 本文（1, 2, ...）
    {
      labelOptions: { counterResetAt: 1 },
      body: [
        nombre("arabic", MAIN_START),
        ...chapters.flatMap(chapterBody),
        ...acknowledgments,
        clearpage(),
        ...references,
      ],
    },
  ];
  // 付録（\appendix．章の番号を 1 から振り直し，「付録 A」「A.1」「図 A.1」とする）
  if (appendices.length > 0) {
    groups.at(-1)?.body.push(clearpage());
    groups.push({
      labelOptions: {
        counterResetAt: 1,
        formatCounter: ({ index, headingIndex }) =>
          `${appendixLetter(headingIndex[0])}.${index}`,
      },
      body: [
        nombre("arabic", MAIN_START),
        resetLabel(),
        ...appendices.flatMap(chapterBody),
      ],
    });
  }

  await resolveTableWidths(options);
  return { output: minitype(groups, documentStyle, options), chapters: moved };
};

/**
 * 組版結果を調べ，LaTeX と異なる配置となった箇所の調整情報を返す．
 * - 概要の行数（上下中央に配置するため）
 * - 章の最初のページに置かれた上端フロート（jreport.cls では章の最初のページには上端フロートを置かない）
 */
const inspect = (
  layout: BlockLabel[],
  chapters: Blocks[],
  previous: Adjustment,
): Adjustment => {
  const byId = new Map(layout.map((label) => [label.id, label]));
  const abstractBody = byId.get("abstract-body");
  const abstractLines = abstractBody?.height
    ? Math.round(abstractBody.height / sizes.normalsize.lineHeight)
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
    // minitype はすべてのフロートの順序を保つが，LaTeX では種類（図・表）ごとに順序を保つため，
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
      const next = blocks.slice(i + 1).find((b) => {
        const id = (b as Block).id;
        const p = id ? pageOf(id) : null;
        return p !== null && p > page;
      });
      floatMoves.set(info.label, (next as Block | undefined)?.id ?? "end");
    });
  }
  return { abstractLines, floatMoves };
};

const sameAdjustment = (a: Adjustment, b: Adjustment) =>
  a.abstractLines === b.abstractLines &&
  a.floatMoves.size === b.floatMoves.size &&
  [...a.floatMoves].every(([key, value]) => b.floatMoves.get(key) === value);

/** 調整情報が変化しなくなるまで組版を繰り返す． */
const typeset = async () => {
  let adjustment: Adjustment = { abstractLines: 6, floatMoves: new Map() };
  for (let pass = 0; ; pass++) {
    const { output, chapters } = await build(adjustment);
    const next = inspect(await output.getLayout(), chapters, adjustment);
    if (sameAdjustment(next, adjustment) || pass >= 4) {
      return output;
    }
    adjustment = next;
  }
};

const output = await typeset();
// 開発サーバでは，@minitype/vite-plugin が save() を置き換えてプレビューに送信する
await output.save(path.join(root, "thesis.pdf"));
