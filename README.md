# 筑波大学 情報理工学位プログラム 修士論文テンプレート（minitype）

筑波大学大学院 理工情報生命学術院 システム情報工学研究群 情報理工学位プログラムの修士論文を，[minitype](https://typeset.jp) を用いて MDX（Markdown + JSX）で記述するためのテンプレートです．

組版結果は，研究群が配布している LaTeX のサンプル（`sample-jp-utf8/`：`jreport`，11pt，`sie-jp-utf8.sty`）に準拠するよう設計しています．
版面・フォントサイズ・見出しや図表の配置等をサンプルに合わせています（[再現の方法](#再現の方法)）．行分割は minitype の標準の処理によるため，サンプルとは改行位置が異なる場合があります．

## 使用方法

```bash
# 依存関係のインストール
npm install
# 開発サーバを起動し，ブラウザでリアルタイムプレビューを表示
npm run dev
# 文書をコンパイルして thesis.pdf を出力
npm run build
# 型検査
npm run typecheck
# リント，フォーマット
npm run format
```

開発サーバの起動中は，`src` 配下の `.mdx`，`.bib`，`.ts`，画像等を保存するたびに再組版されます．

## ファイル構成

```
src/
├── info.ts               表紙の情報（題目，著者，学位，学位プログラム，指導教員，年月）
├── chapters/             MDX ファイル
│   ├── abstract.mdx          概要
│   ├── 01-introduction.mdx   本文（abstract.mdx，acknowledgments.mdx 以外のファイルを
│   ├── 02-format.mdx           ファイル名順に連結する．各ファイルの先頭の # が章見出し）
│   ├── 99a-example.mdx       付録（99a-，99b-，... で始まるファイル．
│   ├── 99b-data.mdx            ファイル名順に連結し，参考文献の後に置く）
│   └── acknowledgments.mdx   謝辞
├── references.bib        参考文献（BibTeX）
├── assets/               図（PDF，PNG，JPEG，SVG）
└── templates/            テンプレート本体（通常は編集不要）
    ├── index.ts          エントリポイント（文書の構築，複数回の組版による配置の調整）
    ├── style.ts          寸法・フォント・スタイル（jreport 11pt の値）
    ├── frontmatter.ts    表紙・概要・ノンブル
    ├── toc.ts            目次・図目次
    ├── content.ts        MDX の評価，見出しの採番，目次項目の収集
    ├── components.tsx    MDX で使えるコンポーネント
    ├── table.ts          表（tabular 相当．列幅を内容から決定）
    └── bibliography.ts   参考文献（引用順に番号付け，jplain/junsrt 相当の書式）
fonts/                    フォント（ライセンスは同ディレクトリのテキストを参照）
sample-jp-utf8/           参照元の LaTeX サンプル
```

## 執筆方法

### 表紙

`src/info.ts` を編集します．
題目の途中で改行する場合は `\n` を挿入します（LaTeX の `\\` に相当）．

### 見出し

| MDX           | LaTeX                      | 備考                                      |
| ------------- | -------------------------- | ----------------------------------------- |
| `# 見出し`    | `\chapter`（章）           | 「第 1 章」．各章は新しいページから始まる |
| `## 見出し`   | `\section`（節）           | 「1.2」                                   |
| `### 見出し`  | `\subsection`（小節）      | 「1.2.3」                                 |
| `#### 見出し` | `\subsubsection`（小小節） | 番号なし                                  |

目次には章，節，小節が掲載されます．

### 付録

`src/chapters/` に `99a-`，`99b-`，... で始まる MDX ファイルを置くと，参考文献の後に付録として組まれます（LaTeX の `\appendix` に相当）．
本文と同様にファイル名順に連結され，各ファイルの先頭の `#` が付録の章見出しとなります．
章は「付録 A」，節は「A.1」，図表は「図 A.1」のように番号付けされます．

### 本文で使える記法

- Markdown の段落，強調（`**太字**`，`*イタリック*`），箇条書き（番号なし・番号付き，3 段階まで），コードブロック，脚注（`[^1]`），数式（`$...$`，`$$...$$`）
- インラインコード（`` `\maketitle` ``）はタイプライタ体で組まれます
- URL はそのまま記述するとリンクになります

| コンポーネント                                                                                                             | 内容                                             |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `<Cite id="key" />`，`<Cite id="a,b" />`                                                                                   | 文献の引用（`\cite`）．番号は本文中での初出順    |
| `<Ref label="..." />`                                                                                                      | 図表番号の参照（`\ref`）                         |
| `<FigureFloat src="assets/x.pdf" width="3cm" caption="..." label="..." placement="t" />`（`src` は `src/` からの相対パス） | 図（`figure` + `\includegraphics` + `\caption`） |
| `<TableFloat caption="..." label="..." placement="t">`（Markdown の表）`</TableFloat>`                                     | 表（`table` + `\caption` + `tabular`）           |
| `<Description><Dt>見出し</Dt><Dd>本文</Dd></Description>`                                                                  | 説明リスト（`description` + `\item[...]`）       |

- `width` には `3cm`，`30mm`，`0.5`（版面幅に対する比率），`50%` 等を指定できます．
- `placement` は `t`（ページ上端），`b`（ページ下端），`h`（その位置）から選びます．
  LaTeX と同様に，章の最初のページには上端の図表を置かず次のページに送ります．また，図と表はそれぞれ種類ごとに出現順を保ちます．
- 表の列の揃えは Markdown の記法（`:---:`，`---:` 等）で指定します．罫線は `| c | r |` と `\hline`（上端・見出し行の下・下端）の体裁です．

### 参考文献

`src/references.bib` に BibTeX 形式で記述し，本文から `<Cite />` で引用します．
引用された文献のみが，引用順に番号付けされて「参考文献」に掲載されます．
`article`，`book`，`inproceedings`，`incollection`，`phdthesis`，`mastersthesis`，`misc` に対応しています．
