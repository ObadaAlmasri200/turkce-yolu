/**
 * Audio playback, in the priority order of CLAUDE.md §4:
 *   1. a pre-generated MP3 under /audio, built by tools/make_audio.py with
 *      Microsoft's Turkish neural voices (Emel and Ahmet)
 *   2. speechSynthesis with lang = 'tr-TR', only ever from a tap, and only
 *      when the device actually has a Turkish voice
 *
 * The second path is a last resort, not a feature. A device with no Turkish
 * voice reads Turkish with an English one, which teaches the wrong sounds, so
 * this refuses rather than doing that.
 *
 * The 0.75× setting plays a separately generated `.slow.mp3` rather than
 * slowing the normal file down: real slow speech keeps the consonants crisp,
 * where playbackRate smears exactly the detail a learner is listening for.
 */

import { slowVariant } from './audiokey.js';
import { T } from './strings.js';
import { recordProblem } from './errors.js';

const missing = new Set();

/** 'mp3' | 'slow-mp3' | 'tts' | 'no-turkish-voice' | 'none' */
export class Player {
  constructor({ speed = 1, basePath = '' } = {}) {
    this.speed = speed;
    this.basePath = basePath;
    this.current = null;
    this.lastResult = null;
    this.lastError = null;
  }

  setSpeed(speed) {
    this.speed = speed;
    if (this.current && 'playbackRate' in this.current) {
      this.current.playbackRate = this.rateFor(this.currentIsSlow);
    }
  }

  rateFor(isSlowFile) {
    // A slow file is already slow; do not slow it twice.
    return isSlowFile ? 1 : this.speed;
  }

  stop() {
    if (this.current && typeof this.current.pause === 'function') {
      this.current.pause();
      this.current.currentTime = 0;
    }
    this.current = null;
    this.currentIsSlow = false;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  /**
   * Play `src` if it exists, otherwise speak `text`. Must be called from
   * inside a tap handler: iOS blocks both paths otherwise.
   */
  async play(src, text) {
    this.stop();
    const result = await this.attempt(src, text);
    this.lastResult = result;
    return result;
  }

  async attempt(src, text) {
    if (src) {
      // At 0.75× reach for the separately generated slow recording first.
      if (this.speed < 1) {
        const slow = slowVariant(src);
        if (slow !== src && !missing.has(slow)) {
          try {
            await this.playFile(this.basePath + slow, true);
            return 'slow-mp3';
          } catch (err) {
            missing.add(slow);
            this.lastError = err;
            recordProblem('audio', `slow recording would not play`, slow);
          }
        }
      }
      if (!missing.has(src)) {
        try {
          await this.playFile(this.basePath + src, false);
          return 'mp3';
        } catch (err) {
          missing.add(src);
          this.lastError = err;
          recordProblem('audio', `recording would not play`, src);
        }
      }
    }
    if (!text) return 'none';
    return this.speak(text);
  }

  playFile(url, isSlow) {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      audio.preservesPitch = true;
      audio.mozPreservesPitch = true;
      audio.webkitPreservesPitch = true;
      audio.playbackRate = this.rateFor(isSlow);
      this.current = audio;
      this.currentIsSlow = isSlow;
      audio.addEventListener('ended', () => resolve());
      audio.addEventListener('error', () => reject(new Error(`cannot play ${url}`)));
      const started = audio.play();
      if (started && typeof started.catch === 'function') started.catch(reject);
    });
  }

  /**
   * The fallback. Returns 'no-turkish-voice' instead of speaking when the
   * device is known to have no Turkish voice, so the UI can say so rather than
   * reading "günaydın" in an American accent.
   */
  speak(text) {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
      return 'none';
    }
    const turkish = turkishVoice();
    // §4: do NOT depend on getVoices() listing a Turkish voice — on iOS the
    // list is often empty on the first call. An EMPTY list tells us nothing,
    // so try anyway; a list with no Turkish entry tells us there is none.
    if (turkish === null) return 'no-turkish-voice';

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'tr-TR';
    utter.rate = this.speed * 0.95;
    if (turkish) utter.voice = turkish;
    this.current = null;
    speechSynthesis.speak(utter);
    return 'tts';
  }
}

/**
 * A Turkish voice, `undefined` when the list is not populated yet (so it is
 * worth trying), or `null` when the device has voices but none Turkish.
 */
export function turkishVoice() {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices() || [];
  if (!voices.length) return undefined;
  return voices.find((v) => (v.lang || '').toLowerCase().startsWith('tr')) || null;
}

/** For Settings: what will actually happen when there is no MP3. */
export function fallbackStatus() {
  const v = turkishVoice();
  if (v === null) return { ok: false, label: T.audio.noTurkishVoice };
  if (v === undefined) return { ok: true, label: T.audio.voiceListPending };
  return { ok: true, label: T.audio.deviceVoice(v.name) };
}

/** Reset the missing-file memory. Used by the debug panel after a cache update. */
export function forgetMissing() {
  missing.clear();
}

export function knownMissing() {
  return [...missing];
}
