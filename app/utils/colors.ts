export type ColorMode = 'light' | 'dark';

/** Text over a painted hand, in both modes. Every softened color is light enough for it. */
export const INK = '#22261f';

/** New labels pick from these first. They stay apart by lightness as well as by hue. */
export const PALETTE = [
  { name: 'Rose', value: '#d98d8b' },
  { name: 'Mist', value: '#a3bfd6' },
  { name: 'Straw', value: '#efd994' },
  { name: 'Lilac', value: '#a890d4' },
  { name: 'Mint', value: '#9be0d4' },
  { name: 'Sand', value: '#d3c0b1' },
];

/** The colors of the first version. */
export const MORE_COLORS = [
  { name: 'Red', value: '#ef4444' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Lime', value: '#84cc16' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Teal', value: '#14b8a6' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Sky', value: '#0ea5e9' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Violet', value: '#8b5cf6' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Fuchsia', value: '#d946ef' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Bright rose', value: '#f43f5e' },
  { name: 'Slate', value: '#64748b' },
];

const BAND = {
  light: { darkest: 0.7, lightest: 0.88, chroma: 0.1 },
  dark: { darkest: 0.66, lightest: 0.82, chroma: 0.09 },
};
const FALLBACK = '#cccccc';

type Triple = [number, number, number];

function toLinear(hex: string): Triple {
  let digits = /^#([0-9a-f]{3,8})$/i.exec(hex)?.[1] ?? FALLBACK.slice(1);
  if (digits.length < 6) digits = [...digits].map(digit => digit + digit).join('');
  const channel = (start: number) => {
    const value = parseInt(digits.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [channel(0), channel(2), channel(4)];
}

function toHex(linear: Triple): string {
  const channels = linear.map(value => {
    const v = Math.max(0, value);
    const encoded = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, encoded) * 255).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

// Oklab, https://bottosson.github.io/posts/oklab/
function toOklab([r, g, b]: Triple): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, a, b]: Triple): Triple {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function contrast(first: string, second: string): number {
  const [dark, light] = [first, second]
    .map(toLinear)
    .map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b)
    .sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The color a label is drawn with: same hue, less chroma, lightness inside a band. Only for
 * drawing. What's saved is always the color the person picked.
 */
export function soften(hex: string, mode: ColorMode): string {
  const { darkest, lightest, chroma } = BAND[mode];
  const [L, a, b] = toOklab(toLinear(hex));
  const scale = Math.min(1, chroma / (Math.hypot(a, b) || 1));
  const lightness = Math.min(lightest, Math.max(darkest, mode === 'dark' ? L - 0.04 : L));
  return toHex(fromOklab([lightness, a * scale, b * scale]));
}

/** The first color of the palette that doesn't look like one already in use. Red and Rose are close once drawn. */
export function freshColor(used: string[], mode: ColorMode): string {
  const drawn = (hex: string) => toOklab(toLinear(soften(hex, mode)));
  const looksLike = (first: string, second: string) => {
    const [a, b] = [drawn(first), drawn(second)];
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05;
  };
  const free = PALETTE.find(({ value }) => !used.some(color => looksLike(color, value)));
  return (free ?? PALETTE[0]).value;
}
