import { type CompositeFont, em, pt } from "@minitype/minitype";

const latinScale = em(1 / 0.96);
const monoScale = em(0.95);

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

const font = (defaultFont: string, latinFont: string): CompositeFont => {
  return {
    default: { font: defaultFont },
    latin: { font: latinFont, scale: latinScale },
    chars: {
      ...asciiChars(latinFont),
      ...latinSymbols(latinFont),
    },
  };
};

export const minchoFont: CompositeFont = font(
  "HaranoAjiMincho-Regular",
  "texgyretermes-regular",
);

export const gothicFont: CompositeFont = font(
  "HaranoAjiGothic-Medium",
  "texgyretermes-bold",
);

export const italicFont: CompositeFont = font(
  "HaranoAjiMincho-Regular",
  "texgyretermes-italic",
);

export const ttFont: CompositeFont = {
  default: { font: "HaranoAjiMincho-Regular" },
  latin: { font: "NotoSansMono-Regular", scale: monoScale },
  chars: asciiChars("NotoSansMono-Regular", monoScale),
};

export const mathSymbolFont: CompositeFont = {
  default: { font: "latinmodern-math", scale: latinScale },
};

const fontSize = (size: number, baselineskip: number) => {
  return {
    size: pt(size),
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
