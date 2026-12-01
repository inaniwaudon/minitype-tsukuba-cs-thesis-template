import { type CompositeFont, em, pt } from "@minitype/minitype";

/**
 * pLaTeX の jis.tfm では，和文の全角幅（1zw）が指定サイズの 0.962216 倍となる．
 * minitype のフォントサイズは和文の全角幅を指すため，欧文はその逆数倍に拡大する．
 */
const JFM_SCALE = 0.96;
const latinScale = em(1 / JFM_SCALE);

/**
 * ASCII の空白・記号類に欧文フォントを割り当てる．
 * これらは既定では欧文クラスに含まれないため，個別に割り当てる．
 */
const asciiChars = (font: string, scale = latinScale) => {
  return Object.fromEntries(
    Array.from({ length: 0x7f - 0x20 }, (_, i) => [
      String.fromCharCode(0x20 + i),
      { font, scale },
    ]),
  );
};

/**
 * 欧文の記号のうち，ASCII 以外のもの（引用符，ダッシュ，チルダアクセント等）に欧文フォントを割り当てる．
 */
const latinSymbols = (font: string) => {
  return Object.fromEntries(
    ["“", "”", "‘", "’", "–", "—", "˜", " "].map((char) => [
      char,
      { font, scale: latinScale },
    ]),
  );
};

export const minchoFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyretermes-regular", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-regular"),
    ...latinSymbols("texgyretermes-regular"),
  },
};

export const gothicFont: CompositeFont = {
  default: { font: "HaranoAjiGothic-Medium" },
  latin: { font: "texgyretermes-bold", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-bold"),
    ...latinSymbols("texgyretermes-bold"),
  },
};

export const italicFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "texgyretermes-italic", scale: latinScale },
  chars: {
    ...asciiChars("texgyretermes-italic"),
    ...latinSymbols("texgyretermes-italic"),
  },
};

const monoScale = em(0.95);

export const ttFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "NotoSansMono-Regular", scale: monoScale },
  chars: asciiChars("NotoSansMono-Regular", monoScale),
};

export const mathSymbolFont: CompositeFont = {
  default: { font: "latinmodern-math", scale: latinScale },
};

/**
 * LaTeX のフォントサイズ（\@setfontsize の第 1 引数，第 2 引数）を minitype の寸法に変換する．
 * size は minitype に指定する和文の全角幅（mm），lineHeight は行送り（mm）．
 */
const fontSize = (size: number, baselineskip: number) => {
  return {
    size: pt(size * JFM_SCALE),
    lineHeight: pt(baselineskip),
  };
};

export const fontSizes = {
  base: fontSize(11, 15.5),
  large: fontSize(12, 17),
  xl: fontSize(14.4, 21),
  xxl: fontSize(17.3, 25),
  xxxl: fontSize(20.7, 28),
};

/**
 * 本文の行間（行送りから字面の高さを除いた部分）．
 */
export const leading = fontSizes.base.lineHeight - fontSizes.base.size;
