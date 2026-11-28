# minitype-tsukuba-cs-thesis-template

筑波大学大学院 理工情報生命学術院 システム情報工学研究群 情報理工学位プログラムの修士論文を，[minitype](https://typeset.jp) を用いて MDX（Markdown + JSX）で記述するためのテンプレートです．

本テンプレートは，公式に配布されている[作成要項及び記入例](https://www.sie.tsukuba.ac.jp/student/thesis/after2020)，ならびに [LaTeX サンプル](https://www.sie.tsukuba.ac.jp/wp2/wp-content/uploads/1-2_M_tex_2020_jp.zip)に概ね準拠するよう作成されています．

## 使用方法

Node.js（v24）がインストールされた環境で，以下のコマンドを実行して依存関係をインストールします．

```bash
npm install
```

以下のコマンドを実行すると，文書をコンパイルして `thesis.pdf` が出力されます．

```bash
npm run build
```

以下のコマンドを実行すると開発サーバが起動して，http://localhost:5173 にリアルタイムプレビューが表示されます．
開発サーバの起動中は，`src` 配下の `.mdx`，`.bib`，`.ts`，画像等を保存するたびに再組版が行われます．
`thesis.pdf` も最新の状態に更新されます．

```bash
npm run dev
```

## ファイル構成

```
src/
├── info.ts               表紙の情報
├── chapters/             MDX ファイル
│   ├── 01-introduction.mdx   本文（ファイル名順に連結）
│   ├── 02-format.mdx
│   ├── 99a-example.mdx       付録（99a-，99b-，... で始まるファイル．ファイル名順に連結）
│   ├── 99b-data.mdx
│   ├── abstract.mdx          概要
│   └── acknowledgments.mdx   謝辞
├── references.bib        参考文献（BibTeX）
├── assets/               図（PDF，PNG，JPEG，SVG）
└── templates/            テンプレート本体（通常は編集不要）
```

## 執筆方法

### 表紙

`src/info.ts` を編集します．
題目の途中で改行する場合は `\n` を挿入します（LaTeX の `\\` に相当）．

### 見出し

目次には章，節，小節が掲載されます．

| MDX | LaTeX | 備考 |
| --- | --- | --- |
| `# 見出し` | `\chapter`（章） | 「第 1 章」 |
| `## 見出し` | `\section`（節） | 「1.2」 |
| `### 見出し` | `\subsection`（小節） | 「1.2.3」 |
| `#### 見出し` | `\subsubsection`（小小節） | 番号なし |

### 参考文献

`src/references.bib` に BibTeX 形式で記述して，本文から `<Cite />` で引用します．
引用された文献のみが引用順に番号付けされて，巻末の「参考文献」に掲載されます．
`article`，`book`，`inproceedings`，`incollection`，`phdthesis`，`mastersthesis`，`misc` に対応しています．

### 付録

`src/chapters/` に `99a-`，`99b-`，... で始まる MDX ファイルを置くと，参考文献の後に付録として組まれます（LaTeX の `\appendix` に相当）．
本文と同様にファイル名順に連結され，各ファイルの先頭の `#` が付録の章見出しとなります．
章は「付録 A」，節は「A.1」，図表は「図 A.1」のように番号付けされます．

## FAQ

- どのような記法が使えますか？
  - 以下の記法が使えます．詳細については [src/chapters/02-format.mdx](src/chapters/02-format.mdx) を参照してください．
    - テキスト：強調，順序付きリスト，順序なしリスト，説明付きリスト，インラインコード，脚注，参考文献
    - 図表等：図（figure），表（table），コードブロック（lstlisting），インライン数式，ブロック数式，図表の相互参照
- 自由に使えますか？
  - 自由に使えます．
- 不具合が見つかりました．
  - [Issues](https://github.com/inaniwaudon/minitype-tsukuba-cs-thesis-template/issues) かメールアドレス（me(at)yokohama.dev）までご一報願います．
