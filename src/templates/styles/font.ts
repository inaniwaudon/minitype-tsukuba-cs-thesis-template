import { type CompositeFont, em } from "@minitype/minitype";
import { tpt } from "./utils.js";

/**
 * pLaTeX の jis.tfm では，和文の全角幅（1zw）が指定サイズの 0.962216 倍となる．
 * minitype のフォントサイズは和文の全角幅を指すため，欧文はその逆数倍に拡大する．
 */
const JFM_SCALE = 0.962216;
const latinScale = em(1 / JFM_SCALE);

/** ASCII の空白・記号類は既定では欧文クラスに含まれないため，個別に欧文フォントを割り当てる． */
const asciiChars = (font: string, scale = latinScale) =>
  Object.fromEntries(
    Array.from({ length: 0x7f - 0x20 }, (_, i) => [
      String.fromCharCode(0x20 + i),
      { font, scale },
    ]),
  );

/** 欧文の記号のうち，ASCII 以外のもの（引用符，ダッシュ，チルダアクセント等）． */
const latinSymbols = (font: string) =>
  Object.fromEntries(
    ["“", "”", "‘", "’", "–", "—", "˜", " "].map((char) => [
      char,
      { font, scale: latinScale },
    ]),
  );

/** 本文（明朝＋Times）． */
export const minchoFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyretermes-regular", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-regular"),
    ...latinSymbols("texgyretermes-regular"),
  },
};

/** 太字（\bfseries：ゴシック＋Times Bold）． */
export const gothicFont: CompositeFont = {
  default: { font: "HaranoAjiGothic-Medium" },
  latin: { font: "texgyretermes-bold", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-bold"),
    ...latinSymbols("texgyretermes-bold"),
  },
};

/** イタリック体（\em，\it）．和文は明朝のまま組む． */
export const italicFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyretermes-italic", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-italic"),
    ...latinSymbols("texgyretermes-italic"),
  },
};

/**
 * 等幅（インラインコード，コードブロック：Noto Sans Mono）．
 * Noto Sans Mono は Times よりも x ハイトが大きいため，やや縮小して本文となじませる．
 */
const monoScale = em(0.95);
export const ttFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "NotoSansMono-Regular", scale: monoScale },
  chars: asciiChars("NotoSansMono-Regular", monoScale),
};

/** 数式記号（逆斜線等）． */
export const mathSymbolFont: CompositeFont = {
  default: { font: "latinmodern-math", scale: latinScale },
};

/**
 * LaTeX のフォントサイズ（\@setfontsize の第 1 引数，第 2 引数）．
 * size は minitype に指定する和文の全角幅（mm），lineHeight は行送り（mm）．
 */
const fontSize = (size: number, baselineskip: number) => ({
  size: tpt(size * JFM_SCALE),
  lineHeight: tpt(baselineskip),
});

/** jsize11.clo に定義されたフォントサイズ． */
export const sizes = {
  normalsize: fontSize(11, 15.5),
  large: fontSize(12, 17),
  Large: fontSize(14.4, 21),
  LARGE: fontSize(17.28, 25),
  huge: fontSize(20.74, 28),
};

/**
 * 本文の行間（行送りから字面の高さを除いた部分）．
 * minitype では行の上端が字面の上端となり，行間は字面の下に置かれる．
 */
export const leading = sizes.normalsize.lineHeight - sizes.normalsize.size;
