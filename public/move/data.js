// Checks and merges the data that public/move/send.html passes on from rangedeck.app.
// Pure functions, no DOM. tests/move.test.mjs keeps the constants in sync with app/.

const TRUSTED_ORIGIN = 'https://rangedeck.app';
// The domain expires then and could go to someone else. If it's renewed, move this date too.
const TRUSTED_UNTIL = Date.parse('2027-01-19T22:11:22Z');
const MAX_TEXT = 8_000_000;
const MAX_NAME = 200;
const MAX_LABELS = 20; // The app stops at 6, but an imported file can have more.
const EXAMPLE = { name: 'Example', color: '#ef4444' };

export const DEFAULT_CATEGORIES = [
  ['open', 'Opens'],
  ['response', 'Responses'],
  ['blind', 'Blinds'],
  ['3bet', '3Bet'],
].map(([id, name]) => ({ id, name }));

export const DEFAULT_RANGE_DEFINITIONS = [
  ['utg', 'UTG', 'open'],
  ['hj', 'HJ', 'open'],
  ['co', 'CO', 'open'],
  ['bu', 'BU', 'open'],
  ['sb-open', 'SB', 'open'],
  ['any-vs-utg', 'Any vs UTG', 'response'],
  ['any-vs-bu', 'Any vs BU', 'response'],
  ['any-vs-co', 'Any vs CO', 'response'],
  ['bb-vs-ep-mp', 'BB vs EP/MP', 'blind'],
  ['bb-vs-bu', 'BB vs BU', 'blind'],
  ['bb-vs-sb', 'BB vs SB', 'blind'],
  ['sb-vs-ep', 'SB vs EP', 'blind'],
  ['sb-vs-mp-lp', 'SB vs MP/LP', 'blind'],
  ['polar-3bet', 'Polar 3Bet', '3bet'],
  ['linear-3bet', 'Linear 3Bet', '3bet'],
].map(([id, name, categoryId]) => ({ id, name, categoryId }));

const RANKS = 'AKQJT98765432';
export const HANDS = new Set(
  [...RANKS].flatMap((high, i) => [
    high + high,
    ...[...RANKS.slice(i + 1)].flatMap((low) => [`${high}${low}s`, `${high}${low}o`]),
  ])
);

export function isTrustedReferrer(referrer, now = Date.now()) {
  try {
    return now < TRUSTED_UNTIL && new URL(referrer).origin === TRUSTED_ORIGIN;
  } catch {
    return false;
  }
}

/** Full URL on this origin. Anything that would leave the site becomes the home page. */
export function safeTarget(to, origin) {
  try {
    const url = new URL(to || '/', origin);
    if (url.origin === origin && !url.pathname.startsWith('/move/')) return url.href;
  } catch {
    // Not a URL.
  }
  return `${origin}/`;
}

export async function decode(data) {
  const binary = atob(data.slice(1).replace(/-/g, '+').replace(/_/g, '/'));
  let bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (data[0] === 'z') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  if (bytes.length > MAX_TEXT) throw new Error('Too much data');
  return JSON.parse(new TextDecoder().decode(bytes));
}

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value) =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_NAME && !(value in {});
const isName = (value) => typeof value === 'string' && value.length <= MAX_NAME;
const uniqueById = (items) => [...new Map(items.map((item) => [item.id, item])).values()];

function cleanRange(range) {
  if (!isObject(range) || !Array.isArray(range.labels) || !isObject(range.hands)) return null;
  const labels = uniqueById(
    range.labels
      .filter((l) => isObject(l) && isId(l.id) && isName(l.name) && /^#[0-9a-f]{3,8}$/i.test(l.color))
      .map(({ id, name, color }) => ({ id, name, color }))
  ).slice(0, MAX_LABELS);
  const labelIds = new Set(labels.map((label) => label.id));
  const hands = Object.fromEntries(
    Object.entries(range.hands).filter(([hand, id]) => HANDS.has(hand) && labelIds.has(id))
  );
  return { labels, hands, ...(isName(range.customName) && { customName: range.customName }) };
}

/** Rebuilds the saved ranges from known fields only. Null when it isn't RangeDeck data. */
export function cleanRanges(raw) {
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    return null;
  }
  const state = saved?.state;
  if (saved?.version !== 0 || !isObject(state) || !isObject(state.ranges)) return null;

  const categories = Array.isArray(state.categories) ? state.categories : DEFAULT_CATEGORIES;
  const definitions = Array.isArray(state.rangeDefinitions)
    ? state.rangeDefinitions
    : DEFAULT_RANGE_DEFINITIONS;
  return {
    ranges: Object.fromEntries(
      Object.entries(state.ranges)
        .map(([id, range]) => [id, isId(id) && cleanRange(range)])
        .filter(([, range]) => range)
    ),
    categories: uniqueById(
      categories
        .filter((c) => isObject(c) && isId(c.id) && isName(c.name))
        .map(({ id, name }) => ({ id, name }))
    ),
    rangeDefinitions: uniqueById(
      definitions
        .filter((d) => isObject(d) && isId(d.id) && isName(d.name) && isId(d.categoryId))
        .map(({ id, name, categoryId }) => ({ id, name, categoryId }))
    ),
  };
}

/** What's already here is never cleaned or trimmed, only read. */
function readCurrent(raw) {
  const { state, version } = JSON.parse(raw);
  if (version !== 0 || !isObject(state?.ranges)) throw new Error('Unknown data at the new address');
  return {
    ranges: state.ranges,
    categories: state.categories ?? DEFAULT_CATEGORIES,
    rangeDefinitions: state.rangeDefinitions ?? DEFAULT_RANGE_DEFINITIONS,
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (items, id) => items.find((item) => item.id === id);

function isUntouchedRange(range) {
  if (!range) return true;
  const [label, ...others] = range.labels;
  return (
    !range.customName &&
    Object.keys(range.hands).length === 0 &&
    others.length === 0 &&
    (!label || (label.name === EXAMPLE.name && label.color === EXAMPLE.color))
  );
}

/** The app saves its starting state on the first visit, so "has data" isn't "has work". */
export function isUntouched(state) {
  return (
    same(state.categories, DEFAULT_CATEGORIES) &&
    same(state.rangeDefinitions, DEFAULT_RANGE_DEFINITIONS) &&
    Object.values(state.ranges).every(isUntouchedRange)
  );
}

/**
 * Adds the old ranges to what's already here. Nothing here is removed or replaced, except a
 * range nobody touched. If both sides changed the same range, the old one comes in as a second
 * card with the same name.
 */
export function mergeRanges(current, incoming, tag) {
  const ranges = { ...current.ranges };
  const categories = [...current.categories];
  const rangeDefinitions = [...current.rangeDefinitions];

  for (const definition of incoming.rangeDefinitions) {
    const { id } = definition;
    const range = incoming.ranges[id];
    const original = byId(DEFAULT_RANGE_DEFINITIONS, id);
    const existing = byId(rangeDefinitions, id);

    if (!existing) {
      if (isUntouchedRange(range) && same(definition, original)) continue;
      rangeDefinitions.push(definition);
      if (range) ranges[id] = range;
      continue;
    }

    // A move made on the old address counts, unless the range was also moved here.
    const movedHere = existing.categoryId !== original?.categoryId;
    const categoryId = movedHere ? existing.categoryId : definition.categoryId;
    const index = rangeDefinitions.indexOf(existing);

    if (isUntouchedRange(range) || isUntouchedRange(ranges[id]) || same(ranges[id], range)) {
      if (!isUntouchedRange(range)) ranges[id] = range;
      rangeDefinitions[index] = { ...existing, categoryId };
    } else {
      const copyId = `${id}_${tag}`;
      if (byId(rangeDefinitions, copyId)) continue;
      rangeDefinitions.splice(index + 1, 0, { ...definition, id: copyId, categoryId });
      ranges[copyId] = range;
    }
  }

  for (const category of incoming.categories) {
    if (byId(categories, category.id)) continue;
    const isUsed = rangeDefinitions.some((definition) => definition.categoryId === category.id);
    if (isUsed || !byId(DEFAULT_CATEGORIES, category.id)) categories.push(category);
  }
  return { ranges, categories, rangeDefinitions };
}

/** Same fields and limits as the settings modal. Null when there's nothing valid to keep. */
export function cleanSettings(cookie) {
  try {
    const { gridFontSize, cardSize } = JSON.parse(decodeURIComponent(cookie)).state;
    const fontOk = Number.isInteger(gridFontSize) && (gridFontSize === 0 || (gridFontSize >= 10 && gridFontSize <= 16));
    if (!fontOk || ![280, 340, 400, 480].includes(cardSize)) return null;
    return JSON.stringify({ state: { gridFontSize, cardSize }, version: 0 });
  } catch {
    return null;
  }
}

function fingerprint(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(36);
}

/**
 * Decides what to write here. `here` is what this origin already has: `ranges` (raw string or
 * null), `moved` (fingerprint of the last data brought over) and `hasSettings`.
 */
export function planMove(payload, here) {
  const plan = {};
  if (!isObject(payload)) return plan;
  if (!here.hasSettings && typeof payload.settings === 'string') {
    const settings = cleanSettings(payload.settings);
    if (settings) plan.settings = settings;
  }
  if (typeof payload.ranges !== 'string') return plan;

  // Already brought over: don't bring back something the person has since deleted here.
  const tag = fingerprint(payload.ranges);
  if (here.moved === tag) return plan;

  const incoming = cleanRanges(payload.ranges);
  if (!incoming || isUntouched(incoming)) return plan;

  let result = incoming;
  if (here.ranges) {
    const current = readCurrent(here.ranges);
    if (!isUntouched(current)) result = mergeRanges(current, incoming, tag);
  }
  plan.ranges = JSON.stringify({ state: result, version: 0 });
  plan.moved = tag;
  return plan;
}
