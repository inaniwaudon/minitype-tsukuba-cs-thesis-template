// 本文中の数値・単位を siunitx 相当の表記（minitype の Num，Si コンポーネント）に変換する．

const NUMBER = String.raw`[+-]?\d+(?:\.\d+)?`;
const EXPONENT = String.raw`[eE][+-]?\d+`;
const UNIT_FACTOR = String.raw`[A-Za-zµμΩÅ°]+(?:\^-?\d+)?`;
const UNIT = `${UNIT_FACTOR}(?:[./]${UNIT_FACTOR})*`;

/**
 * 数値（指数部を含む）と，その直後に半角スペースを挟んで続く単位にマッチする正規表現．
 * URL やファイル名，識別子の一部の数字にマッチしないよう，前後に英数字等が続く場合は除外する．
 */
const QUANTITY = new RegExp(
  String.raw`(?<![\w.\/:%#+-])(${NUMBER})(${EXPONENT})?(?: (${UNIT}))?(?![\w^])`,
  "g",
);

/**
 * 変換しない箇所（インラインコード，インライン数式，JSX のタグ・式，リンク先，URL，コメント）にマッチする正規表現．
 */
const PROTECTED =
  /(`+)[\s\S]*?\1|\$[^$]*\$|<!--.*?-->|<\/?[A-Za-z][^>]*>|\{[^}]*\}|\]\([^)]*\)|https?:\/\/\S+/g;

/**
 * SI 接頭辞（キロ，ミリ等）と 2 進接頭辞（キビ等）．
 */
const PREFIXES =
  "Q R Y Z E P T G M k h da d c m µ μ u n p f a z y r q Ki Mi Gi Ti Pi";

/**
 * 接頭辞を付けられる単位（SI 基本単位，SI 組立単位，SI 併用単位等）．
 * kg は g に接頭辞 k を付けたものとして扱う．
 */
const PREFIXABLE_UNITS = [
  "m g s A K mol cd",
  "Hz N Pa J W C V F Ω S Wb T H lm lx Bq Gy Sv kat rad sr",
  "L l t eV Wh Ah bar cal B bit bps px",
].join(" ");

/**
 * 接頭辞を付けない単位．
 */
const PLAIN_UNITS = "min h d °C dB pt dpi fps atm";

const alternatives = (symbols: string) => symbols.split(" ").join("|");

const UNIT_SYMBOL = new RegExp(
  `^(?:(?:${alternatives(PREFIXES)})?(?:${alternatives(PREFIXABLE_UNITS)})|${alternatives(PLAIN_UNITS)})$`,
);

/**
 * 単位として扱うかどうかを判定する．
 * 英単語と区別するため，各因子（`.` または `/` で区切られた部分から指数を除いたもの）が
 * 既知の単位記号（接頭辞を含む）であるものに限る．
 */
const isUnit = (unit: string | undefined): unit is string => {
  if (unit === undefined) {
    return false;
  }
  return unit
    .split(/[./]/)
    .every((factor) => UNIT_SYMBOL.test(factor.replace(/\^-?\d+$/, "")));
};

/**
 * テキスト中の数値・単位を変換する．
 * - 指数表記の数値（`3.0e8` 等）は `<Num>` に変換する（3.0 × 10⁸）．
 * - 数値の後に半角スペースを挟んで単位（`mm`，`m/s^2`，`kg.m^2` 等）が続く場合は `<Si>` に変換する．
 */
const convertText = (text: string) => {
  return text.replace(
    QUANTITY,
    (match, number: string, exponent: string | undefined, unit?: string) => {
      const value = `${number}${exponent ?? ""}`;
      if (isUnit(unit)) {
        return `<Si value="${value}" unit="${unit}" />`;
      }
      if (exponent === undefined) {
        return match;
      }
      return `<Num value="${value}" />${unit === undefined ? "" : ` ${unit}`}`;
    },
  );
};

/**
 * 1 行のうち，変換しない箇所を除いて {@link convertText} を適用する．
 * 行末まで閉じられていない JSX のタグがある場合は，`inTag` を真として返す．
 */
const convertLine = (line: string, inTag: boolean) => {
  let rest = line;
  let output = "";
  if (inTag) {
    const end = rest.indexOf(">");
    if (end === -1) {
      return { line, inTag: true };
    }
    output = rest.slice(0, end + 1);
    rest = rest.slice(end + 1);
  }
  let index = 0;
  for (const match of rest.matchAll(PROTECTED)) {
    output += convertText(rest.slice(index, match.index)) + match[0];
    index = match.index + match[0].length;
  }
  const tail = rest.slice(index);
  // 複数行にわたるタグ（属性を改行して記述した場合）の開始
  const open = /<\/?[A-Za-z][^>]*$/.exec(tail);
  if (open !== null) {
    return {
      line: output + convertText(tail.slice(0, open.index)) + open[0],
      inTag: true,
    };
  }
  return { line: output + convertText(tail), inTag: false };
};

/**
 * MDX のソースの本文中の数値・単位を変換する（{@link convertText}）．
 * フロントマター，コードブロック，数式ブロック，import・export 文は変換しない．
 */
export const preprocessUnits = (source: string) => {
  const lines = source.split("\n");
  let fence: string | null = null;
  let frontmatter = lines[0]?.trim() === "---";
  let mathBlock = false;
  let inTag = false;
  return lines
    .map((line, i) => {
      if (frontmatter) {
        if (i > 0 && line.trim() === "---") {
          frontmatter = false;
        }
        return line;
      }
      const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
      if (fence !== null) {
        if (fenceMatch?.[1].startsWith(fence)) {
          fence = null;
        }
        return line;
      }
      if (fenceMatch !== null) {
        fence = fenceMatch[1];
        return line;
      }
      if (line.trim() === "$$") {
        mathBlock = !mathBlock;
        return line;
      }
      if (mathBlock || (!inTag && /^(?:import|export)\s/.test(line))) {
        return line;
      }
      const result = convertLine(line, inTag);
      inTag = result.inTag;
      return result.line;
    })
    .join("\n");
};
