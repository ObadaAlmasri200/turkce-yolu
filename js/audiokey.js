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
  m: { id: 'tr-TR-AhmetNeural', letter: 'm', pitch: '+0Hz', rate: '+0%' },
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
export function speechText(text) {
  const t = canonical(text);
  if (!t) return null;
  // Arabic script, or an equals sign: a mapping, not a Turkish sentence.
  if (/[؀-ۿ]/.test(t)) return null;
  if (t.includes('=')) return null;
  // An arrow is a real progression worth hearing, with a pause for the arrow.
  const spoken = t.replace(/\s*(?:→|->|←|<-)\s*/g, ', ').replace(/\s+/g, ' ').trim();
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
