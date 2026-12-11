/**
 * Audio playback, in the priority order of CLAUDE.md §4:
 *   1. a pre-generated MP3 under /audio (built by tools/make_audio.py)
 *   2. speechSynthesis with lang = 'tr-TR', only ever from a tap
 *
 * Until step 4 of the build order generates the MP3s, every call lands on the
 * fallback. A missing file is remembered so we try the network only once per
 * src per session.
 */

const missing = new Set();

export class Player {
  constructor({ speed = 1, basePath = '' } = {}) {
    this.speed = speed;
    this.basePath = basePath;
    this.current = null;
    this.lastError = null;
  }

  setSpeed(speed) {
    this.speed = speed;
    if (this.current && 'playbackRate' in this.current) {
      this.current.playbackRate = speed;
    }
  }

  stop() {
    if (this.current && typeof this.current.pause === 'function') {
      this.current.pause();
      this.current.currentTime = 0;
    }
    this.current = null;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  /**
   * Play `src` if it exists, otherwise speak `text`.
   * Resolves with 'mp3' | 'tts' | 'none' so callers can show what happened.
   * Must be called from inside a tap handler: iOS blocks both paths otherwise.
   */
  async play(src, text) {
    this.stop();
    if (src && !missing.has(src)) {
      try {
        await this.playFile(this.basePath + src);
        return 'mp3';
      } catch (err) {
        missing.add(src);
        this.lastError = err;
      }
    }
    if (text && this.speak(text)) return 'tts';
    return 'none';
  }

  playFile(url) {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      audio.playbackRate = this.speed;
      audio.preservesPitch = true;
      this.current = audio;
      audio.addEventListener('ended', () => resolve());
      audio.addEventListener('error', () => reject(new Error(`cannot play ${url}`)));
      const started = audio.play();
      if (started && typeof started.catch === 'function') started.catch(reject);
    });
  }

  /**
   * speechSynthesis fallback. CLAUDE.md §4: do NOT depend on getVoices()
   * listing a Turkish voice — on iOS the list is often empty on first call.
   * Setting lang and letting the system choose works even then.
   */
  speak(text) {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
      return false;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'tr-TR';
    utter.rate = this.speed;
    const voices = speechSynthesis.getVoices() || [];
    const turkish = voices.find((v) => (v.lang || '').toLowerCase().startsWith('tr'));
    if (turkish) utter.voice = turkish;
    this.current = null;
    speechSynthesis.speak(utter);
    return true;
  }
}

/** Reset the missing-file memory. Used by the debug panel after a cache update. */
export function forgetMissing() {
  missing.clear();
}

export function hasRealAudio(src) {
  return Boolean(src) && !missing.has(src);
}
