# minitype-tsukuba-cs-thesis-template

筑波大学大学院 理工情報生命学術院 システム情報工学研究群の修士論文を，[minitype](https://typeset.jp) を用いて MDX（Markdown + JSX）で記述するためのテンプレートです．

本テンプレートは，公式に配布されている[作成要領及び記載例](https://www.sie.tsukuba.ac.jp/wp2/wp-content/uploads/All_M_sample_aft2020_jp.pdf)，ならびに [LaTeX サンプル](https://www.sie.tsukuba.ac.jp/wp2/wp-content/uploads/1-2_M_tex_2020_jp.zip)に概ね準拠するよう作成されています．

[組版サンプル（thesis.pdf）](thesis.pdf)

## 使用方法

### コーディングエージェントを使っている人向け

Claude Code や Codex 等のコーディングエージェントに対して，以下のように指示をしてください．

```
https://github.com/inaniwaudon/minitype-tsukuba-cs-thesis-template のテンプレートをローカルに落としてきて，使えるようにしてください．

また，提出する以下の修論の内容に合わせて，情報を編集してください．
- 題目：（論文題目）
- 著者名：（著者名）
- 英語著者名：（Author name）
- 指導教員名：（指導教員名）

使い方も合わせて教えてください．
```

### 手動でセットアップする人向け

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
コンパイルされた PDF 文書である [thesis.pdf](thesis.pdf) もあわせて参照してください．

## FAQ

- どのような記法が使えますか？
  - 以下の記法が使えます．詳細については [src/chapters/02-format.mdx](src/chapters/02-format.mdx) を参照してください．
    - テキスト：強調，インラインコード，脚注，参考文献
    - リスト：順序なし／順序付き／説明付きリスト
    - 図表等：図，表，コードブロック，インライン数式，ブロック数式，図表の相互参照
    - レイアウト：垂直方向のスペース，改ページ

- 図表や概要の配置の行数がおかしい
  - これらの組版の調整結果は `node_modules/.cache/minitype-thesis/` にキャッシュされ，次回の組版に引き継がれます．以下のコマンドでキャッシュを削除してから，再度コンパイルしてください．
    ```bash
    rm -rf node_modules/.cache/minitype-thesis
    ```

- テンプレートは自由に使えますか？
  - 自由に使用いただけます．他大学／学部／学科／研究群用に改変および再配布していただいても構いません．

- 不具合が見つかった
  - [Issues](https://github.com/inaniwaudon/minitype-tsukuba-cs-thesis-template/issues) か me(at)yokohama.dev までご一報願います．知り合いであれば声を掛けていただいても大丈夫です．
