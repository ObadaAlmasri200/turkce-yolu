/**
 * errors.js — the problem recorder.
 *
 * There is no backend and no analytics (CLAUDE.md §1), which is the right
 * call, but it also means that when something goes wrong on the phone there is
 * nothing to look at: no console, no crash report, nothing but "it did not
 * play". This keeps the last few problems the app noticed, on the device,
 * where Settings → Problem report can show them. Nothing is ever sent
 * anywhere; sharing the report is a thing Obada does by hand, from the iOS
 * share sheet, if he wants to.
 *
 * What it records:
 *   script   an uncaught error or an unhandled promise rejection
 *   audio    a recording that would not load or play
 *   content  a lesson file that would not load
 *   save     progress that could not be written (the one that matters most)
 *   sw       the service worker failing to install or update
 *
 * Repeats are counted rather than listed, so one broken file on a bad
 * connection cannot push everything else out of a 50-row log.
 */

const MAX_ENTRIES = 50;
const STORE_KEY = 'problems';

let store = null;
let entries = [];
let appVersion = '';
const listeners = new Set();
let writeChain = Promise.resolve();

/**
 * String() can itself throw — an object with a throwing toString, a revoked
 * proxy. This is called from catch blocks in paths that are already failing,
 * so it has to survive anything handed to it.
 */
function safeText(value) {
  if (value instanceof Error) {
    try { return `${value.name}: ${value.message}`; } catch { return 'Error'; }
  }
  try { return String(value); } catch { return '(unprintable)'; }
}

/** Short, readable, and the same for two occurrences of the same fault. */
function signature(kind, message) {
  return `${kind}::${message.slice(0, 120)}`;
}

function notify() {
  for (const fn of listeners) {
    try { fn(entries); } catch { /* a listener must not break the recorder */ }
  }
}

function persist() {
  if (!store) return;
  // Serialised behind a chain: a burst of failures must not race itself.
  writeChain = writeChain.then(() => store.set(STORE_KEY, entries)).catch(() => {
    // If the log itself cannot be written there is nowhere left to complain to.
  });
}

/**
 * Record a problem. Safe to call from anywhere, including a catch block in a
 * path that is already failing: it never throws and never awaits.
 */
export function recordProblem(kind, message, detail = null) {
  try {
    const text = safeText(message);
    const sig = signature(kind, text);
    const at = new Date().toISOString();
    const existing = entries.find((e) => e.sig === sig);
    if (existing) {
      existing.count += 1;
      existing.last = at;
      if (detail) existing.detail = safeText(detail).slice(0, 300);
    } else {
      entries.unshift({
        sig,
        kind,
        message: text.slice(0, 300),
        detail: detail ? safeText(detail).slice(0, 300) : null,
        first: at,
        last: at,
        count: 1,
        version: appVersion,
      });
      if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;
    }
    persist();
    notify();
  } catch {
    // The recorder is the last thing standing in a failing path. If it cannot
    // record, it stays quiet rather than throwing on top of the real fault.
  }
}

/** The recorded problems, newest first. */
export function problems() {
  return entries.map((e) => ({ ...e }));
}

export function onProblems(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function clearProblems() {
  entries = [];
  persist();
  notify();
  await writeChain;
}

/**
 * The report as plain text, for the share sheet. Deliberately boring: dates,
 * counts and messages. It carries no lesson content and nothing personal
 * beyond which day the app was on.
 */
export function problemReportText(state = null) {
  const lines = [
    `Türkçe Yolu problem report`,
    `Written ${new Date().toISOString()}`,
    `App ${appVersion || 'unknown'}`,
  ];
  if (state) {
    lines.push(`Day ${state.currentDay} · ${(state.completedDays || []).length} lessons done`);
  }
  if (typeof navigator !== 'undefined') {
    lines.push(`Device ${navigator.userAgent}`);
    lines.push(`Standalone ${typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches}`);
  }
  lines.push('');
  if (!entries.length) {
    lines.push('No problems recorded.');
  } else {
    for (const e of entries) {
      lines.push(`[${e.kind}] ×${e.count}  ${e.first.slice(0, 16).replace('T', ' ')}`);
      lines.push(`  ${e.message}`);
      if (e.detail) lines.push(`  ${e.detail}`);
    }
  }
  return lines.join('\n');
}

/**
 * Start recording. Called once at boot, after the store is open so earlier
 * problems can be read back; the global handlers are attached either way.
 */
export async function startRecording({ store: s, version = '' } = {}) {
  store = s || null;
  appVersion = version;
  if (store) {
    try {
      const saved = await store.get(STORE_KEY);
      if (Array.isArray(saved)) entries = saved.slice(0, MAX_ENTRIES);
    } catch {
      // A log we cannot read is not worth failing the boot over.
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('error', (ev) => {
      // A failed <img>/<audio> load also fires this, with no message.
      if (ev.message) recordProblem('script', ev.message, `${ev.filename || '?'}:${ev.lineno || 0}`);
    });
    window.addEventListener('unhandledrejection', (ev) => {
      const r = ev.reason;
      recordProblem('script', r instanceof Error ? r : `Unhandled rejection: ${r}`,
        r && r.stack ? String(r.stack).split('\n')[1] : null);
    });
  }
  notify();
  return entries;
}

/** Test seam: forget everything, including the store binding. */
export function resetRecorderForTests() {
  entries = [];
  store = null;
  appVersion = '';
  listeners.clear();
  writeChain = Promise.resolve();
}
