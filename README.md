# minitype-tsukuba-cs-thesis-template

筑波大学大学院 理工情報生命学術院 システム情報工学研究群 情報理工学位プログラムの修士論文を，[minitype](https://typeset.jp) を用いて MDX（Markdown + JSX）で記述するためのテンプレートです．

本テンプレートは，公式に配布されている[作成要項及び記入例](https://www.sie.tsukuba.ac.jp/student/thesis/after2020)，ならびに [LaTeX サンプル](https://www.sie.tsukuba.ac.jp/wp2/wp-content/uploads/1-2_M_tex_2020_jp.zip)に概ね準拠するよう作成されています．

## 使用方法

git clone して，clone したディレクトリを開きます．

```bash
git clone git@github.com:inaniwaudon/minitype-tsukuba-cs-thesis-template.git
cd minitype-tsukuba-cs-thesis-template
```

Node.js（v24）がインストールされた環境で，以下のコマンドを実行して依存関係をインストールします．

```bash
npm i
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

あるいは，Claude Code や Codex 等のコーディングエージェントに，以下のように指示をしても良いかもしれません．

```txt
https://github.com/inaniwaudon/minitype-tsukuba-cs-thesis-template のテンプレートをローカルに落としてきて，使えるようにしてください．

また，提出する以下の修論の内容に合わせて，情報を編集してください．
- 題目：＜修論の題目＞
- 著者名：＜名前＞
- 指導教員名：＜指導教員名＞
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
│   ├── acknowledgments.mdx   謝辞
│   └── publications.mdx      著者論文リスト
├── references.bib        参考文献（BibTeX）
├── assets/               図（PDF，PNG，JPEG，SVG）
└── templates/            テンプレート本体（通常は編集不要）
```

## 執筆方法

表紙，見出し，図表，参考文献，著者論文リスト，付録等の記述方法は，サンプルの第 2 章「形式」（[src/chapters/02-format.mdx](src/chapters/02-format.mdx)）および付録 A（[src/chapters/99a-example.mdx](src/chapters/99a-example.mdx)）に記載されています．
コンパイルされた PDF 文書である `thesis.pdf` もあわせて参照してください．

## FAQ

- どのような記法が使えますか？
  - 以下の記法が使えます．詳細については [src/chapters/02-format.mdx](src/chapters/02-format.mdx) を参照してください．
    - テキスト：強調，順序付きリスト，順序なしリスト，説明付きリスト，インラインコード，脚注，参考文献
    - 図表等：図（figure），表（table），コードブロック（lstlisting），インライン数式，ブロック数式，図表の相互参照
- 自由に使えますか？
  - 自由に使用いただけます．他大学／学部／学科／研究科用に改変および再配布していただいても構いません．
- 不具合が見つかりました
  - [Issues](https://github.com/inaniwaudon/minitype-tsukuba-cs-thesis-template/issues) か me(at)yokohama.dev までご一報願います．知り合いであれば声を掛けていただいても大丈夫です．
