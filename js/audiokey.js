/**
 * Deterministic file names for generated speech.
 *
 * Vocabulary entries carry their own readable `audio` path in the content
 * JSON. Everything else that is spoken — example sentences, dialogue lines,
 * grammar examples, shadowing lines — has no path written by hand, so the app
 * and tools/make_audio.py derive the same name from the text itself.
 *
 * Keep this file and the identical helpers at the top of tools/make_audio.py
 * in step: if they disagree, the app asks for files the generator never wrote
 * and every line silently falls back to the device voice.
 */

/**
 * Microsoft ships exactly two Turkish neural voices, but plenty of real
 * conversations are between two men — the baker, the man on the bus, the çay
 * ocağı. "m2" is Ahmet pitched down and slowed slightly, which reads as an
 * older, heavier man, so those dialogues sound like two people instead of one
 * person answering himself.
 */
export const VOICES = {
  f: { id: 'tr-TR-EmelNeural', letter: 'f', pitch: '+0Hz', rate: '+0%' },
  // Changed 2026-12-26: Ahmet read the male half of the dialogues like a
  // machine. Andrew is an English-locale multilingual voice rather than a
  // Turkish one — §4's warning about English voices applies, and Obada chose
  // it anyway after hearing eight candidates. The filename uses the slot
  // ('m'), not the voice id, so swapping back costs only a regeneration.
  m: { id: 'en-US-AndrewMultilingualNeural', letter: 'm', pitch: '+0Hz', rate: '+0%' },
  m2: { id: 'tr-TR-AhmetNeural', letter: 'm2', pitch: '-14Hz', rate: '-5%' },
};

const TR_MAP = {
  ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', I: 'i', İ: 'i', i: 'i',
  ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u', â: 'a', Â: 'a', î: 'i', û: 'u',
};

/** ASCII slug, Turkish letters folded the way a Turk would read them. */
export function slugify(text, maxWords = 6) {
  const folded = Array.from(String(text))
    .map((ch) => (TR_MAP[ch] !== undefined ? TR_MAP[ch] : ch))
    .join('')
    .toLowerCase();
  const words = folded
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, maxWords);
  return words.join('-').slice(0, 40).replace(/-+$/, '') || 'x';
}

/**
 * FNV-1a over the UTF-8 bytes. Not a security hash — it just has to be short,
 * stable, and trivially reimplementable in Python.
 */
export function fnv1a(text) {
  const bytes = new TextEncoder().encode(text);
  let h = 0x811c9dc5;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The exact text that is hashed — whitespace collapsed, nothing else. */
export function canonical(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

/**
 * Some lines in the content are notation, not speech: the alphabet table's
 * "c = ج", or a suffix demonstration's "ev → evde". Reading those aloud gives
 * nonsense, so this turns an arrow into a pause and refuses the rest.
 *
 * Returns the text to synthesise, or null if the line should have no audio at
 * all — in which case lineAudio() returns null too, and the player simply does
 * not draw a speaker button.
 */
/**
 * Turkish letter names, for the alphabet lesson. A lone consonant letter is
 * read as its name by a teacher - "ğ" is "yumuşak ge", not a grunt - while the
 * vowels are simply their own sound, so they are left alone.
 */
export const LETTER_NAMES = {
  b: 'be', c: 'ce', ç: 'çe', d: 'de', f: 'fe', g: 'ge', ğ: 'yumuşak ge',
  h: 'he', j: 'je', k: 'ke', l: 'le', m: 'me', n: 'ne', p: 'pe', r: 're',
  s: 'se', ş: 'şe', t: 'te', v: 've', y: 'ye', z: 'ze',
};

/**
 * Syllable hyphens are a reading aid, not a pronunciation. "Şu-ra-da" is
 * written that way so he sees the syllables; said that way it would be three
 * clipped fragments instead of a word, so they are joined up before speech.
 *
 * A hyphen joining two capitalised words is a different thing - "Türk-Arap" is
 * two words, and joining them would invent one - so that becomes a space.
 */
function unhyphenate(t) {
  return t
    .replace(/(\p{Lu}\p{L}*)-(?=\p{Lu})/gu, '$1 ')
    .replace(/(\p{L})-(?=\p{L})/gu, '$1');
}

export function speechText(text) {
  const t = canonical(text);
  if (!t) return null;
  // Arabic script, or an equals sign: a mapping, not a Turkish sentence.
  if (/[؀-ۿ]/.test(t)) return null;
  if (t.includes('=')) return null;
  // An arrow is a real progression worth hearing, with a pause for the arrow.
  const letter = LETTER_NAMES[t.toLocaleLowerCase('tr-TR')];
  if (letter) return letter;
  const spoken = unhyphenate(t)
    .replace(/\s*(?:→|->|←|<-)\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  // Something must remain that a voice can actually say.
  if (!/[a-zçğıöşüâîûA-ZÇĞİÖŞÜ]/.test(spoken)) return null;
  return spoken;
}

/**
 * Path for one spoken line.
 *   lineAudio('Hava güzel.')            -> audio/line/f-xxxxxxxx-hava-guzel.mp3
 *   lineAudio('Buyurun.', 'm')          -> audio/line/m-xxxxxxxx-buyurun.mp3
 *   lineAudio('Hava güzel.', 'f', true) -> audio/line/f-xxxxxxxx-hava-guzel.slow.mp3
 */
export function lineAudio(text, voice = 'f', slow = false) {
  const t = canonical(text);
  if (!t || speechText(t) === null) return null;
  const v = VOICES[voice] ? voice : 'f';
  const name = `${v}-${fnv1a(`${v}|${t}`)}-${slugify(t)}`;
  return `audio/line/${name}${slow ? '.slow' : ''}.mp3`;
}

/** The slow twin of any generated path, vocabulary files included. */
export function slowVariant(path) {
  if (!path || !path.endsWith('.mp3') || path.endsWith('.slow.mp3')) return path;
  return `${path.slice(0, -4)}.slow.mp3`;
}

/**
 * An exchange written on one line - "— Hoş geldiniz! — Hoş bulduk." - is two
 * people speaking, and one voice reading both halves is the thing that makes a
 * lesson sound like a machine. This splits it into turns so the generator can
 * give each half its own voice and leave a real gap between them.
 *
 * `voices` comes from the content when the order matters (who speaks first is
 * a meaning question, not a formatting one); otherwise the turns alternate.
 */
export function exchangeTurns(text, voices = null) {
  const t = canonical(text);
  if (!t) return [];
  const parts = t.split(/\s*(?:—|–)\s*/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) {
    const spoken = speechText(t);
    return spoken === null ? [] : [{ text: spoken, voice: (voices && voices[0]) || 'f' }];
  }
  const order = voices && voices.length ? voices : ['f', 'm'];
  return parts
    .map((part, i) => ({ text: speechText(part), voice: order[i % order.length] }))
    .filter((turn) => turn.text !== null);
}

/** Does this line need more than one voice? */
export function isExchange(text) {
  return exchangeTurns(text).length > 1;
}
