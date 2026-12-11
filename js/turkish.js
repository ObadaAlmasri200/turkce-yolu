// turkish.js — Turkish-aware text handling.
//
// The I/ı and İ/i pairs break with ordinary lowercasing (CLAUDE.md §4), so all
// answer comparison goes through trLower(). Nothing here touches the DOM, so
// it is unit-testable under Node.

/**
 * Turkish lowercase. The explicit İ→i and I→ı mapping runs first so the result
 * is correct even where an engine's tr-TR locale data is incomplete.
 */
export function trLower(s) {
  return String(s)
    .replace(/\u0130/g, 'i')   // İ -> i
    .replace(/I/g, '\u0131')   // I -> ı
    .toLocaleLowerCase('tr-TR');
}

/** Turkish uppercase, with the matching i→İ and ı→I mapping. */
export function trUpper(s) {
  return String(s)
    .replace(/i/g, '\u0130')
    .replace(/\u0131/g, 'I')
    .toLocaleUpperCase('tr-TR');
}

/**
 * Normalise an answer for comparison: trim, collapse inner whitespace, drop
 * surrounding quotes and trailing sentence punctuation, then Turkish-lowercase.
 * Internal apostrophes are kept (Kadıköy'e) but the various Unicode apostrophes
 * are folded to one.
 */
export function normalize(s) {
  return trLower(
    String(s)
      .replace(/[\u2018\u2019\u02bc\u00b4`]/g, "'")
      .replace(/[“”«»]/g, '"')
      .trim()
      .replace(/^["']+|["']+$/g, '')
      .replace(/[.!?;:,]+$/g, '')
      .replace(/\s+/g, ' ')
  );
}

/** Levenshtein edit distance. */
export function levenshtein(a, b) {
  a = String(a); b = String(b);
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const cur = new Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = cur.slice();
  }
  return prev[b.length];
}

const MIN_TYPO_LEN = 5; // CLAUDE.md §4: typo tolerance on words of 5+ letters

/**
 * Compare a typed answer with the expected one.
 *
 * Returns { ok, almost, expected, given }:
 *   ok=true,  almost=false  exact match after normalising
 *   ok=true,  almost=true   accepted, but flag "almost — check spelling"
 *   ok=false, almost=false  wrong
 *
 * Tolerance: at most ONE word may differ, that word must be at least 5 letters
 * long, and it must be within edit distance 1. A whole-string fallback covers
 * answers whose word count differs only by a missing space.
 */
export function checkAnswer(given, expected) {
  const g = normalize(given);
  const e = normalize(expected);
  const base = { expected: e, given: g };

  if (!g) return { ok: false, almost: false, ...base };
  if (g === e) return { ok: true, almost: false, ...base };

  const gw = g.split(' ');
  const ew = e.split(' ');

  if (gw.length === ew.length) {
    let tolerated = 0;
    for (let i = 0; i < ew.length; i++) {
      if (gw[i] === ew[i]) continue;
      const long = ew[i].length >= MIN_TYPO_LEN;
      if (long && levenshtein(gw[i], ew[i]) <= 1) { tolerated++; continue; }
      return { ok: false, almost: false, ...base };
    }
    if (tolerated === 1) return { ok: true, almost: true, ...base };
    return { ok: false, almost: false, ...base };
  }

  // Different word counts: allow one edit across the whole string when the
  // expected answer is long enough to make a typo plausible.
  if (e.replace(/\s/g, '').length >= MIN_TYPO_LEN && levenshtein(g, e) <= 1) {
    return { ok: true, almost: true, ...base };
  }
  return { ok: false, almost: false, ...base };
}

/** Accept any one of several correct answers; reports the best outcome. */
export function checkAnyAnswer(given, expectedList) {
  let best = null;
  for (const exp of expectedList) {
    const r = checkAnswer(given, exp);
    if (r.ok && !r.almost) return r;
    if (r.ok && (!best || !best.ok)) best = r;
    if (!best) best = r;
  }
  return best;
}

/** The characters iOS keyboards make awkward (CLAUDE.md §4). */
export const TR_KEYS = ['ç', 'ğ', 'ı', 'İ', 'ö', 'ş', 'ü'];
