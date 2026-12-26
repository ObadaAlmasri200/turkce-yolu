/**
 * Tiny DOM helpers. No framework, no build step — just enough to keep the
 * screen modules readable.
 */

import { TR_KEYS } from './turkish.js';
import { T } from './strings.js';

/** el('div', { class: 'card' }, 'text', otherNode) */
export function el(tag, props = null, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'disabled' || key === 'checked') {
        if (value) node.setAttribute(key, '');
      } else node.setAttribute(key, value);
    }
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(node, child);
    else if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

/**
 * A row of Turkish-character buttons that insert at the caret of `input`.
 * CLAUDE.md §4: iPhone keyboards do not offer ç ğ ı İ ö ş ü without switching
 * layouts, so every text input gets these.
 */
export function trKeyRow(input) {
  const row = el('div', { class: 'trkeys', role: 'group', 'aria-label': T.common.trKeysLabel });
  for (const ch of TR_KEYS) {
    row.appendChild(
      el(
        'button',
        {
          type: 'button',
          class: 'trkey',
          tabindex: '-1',
          // Keeps the soft keyboard from closing between taps.
          onmousedown: (e) => e.preventDefault(),
          onclick: () => insertAtCaret(input, ch),
        },
        ch,
      ),
    );
  }
  return row;
}

export function insertAtCaret(input, text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + text + input.value.slice(end);
  const caret = start + text.length;
  input.setSelectionRange(caret, caret);
  input.focus();
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/** A text input sized so iOS does not zoom (font-size >= 16px lives in CSS). */
export function answerField({ placeholder = T.exercise.yourAnswer, onEnter } = {}) {
  const input = el('input', {
    type: 'text',
    class: 'answer',
    placeholder,
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
  });
  if (onEnter) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onEnter();
      }
    });
  }
  const wrap = el('div', { class: 'field' }, trKeyRow(input), input);
  wrap.input = input;
  return wrap;
}

export function button(label, props = {}) {
  return el('button', { type: 'button', class: 'btn', ...props }, label);
}

export function pct(n) {
  return `${Math.round(n * 100)}%`;
}

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Shuffle a copy, so option order is not a giveaway across repeats. */
export function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function scrollTop() {
  // Guarded: this runs on every item change, and a missing window (the Node
  // tests, an odd embedding) should not stop the lesson drawing. The old
  // `'instant' in window` test was always false - 'instant' is a value of
  // behavior, not a property of window - so it always chose 'auto'. Asking for
  // 'instant' directly is what was meant: no animation between exercises.
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return;
  try { window.scrollTo({ top: 0, behavior: 'instant' }); }
  catch { window.scrollTo(0, 0); }
}

/**
 * Split a grammar explanation into runs of prose and runs of aligned table.
 *
 * The content writes its little tables as indented, space-aligned lines:
 *
 *     bu    this    - here, within reach
 *     su    that    - just there, where you are pointing
 *
 * Those two kinds of text want opposite things. Prose wants to wrap to the
 * screen. A table wants to keep its columns and scroll sideways instead,
 * because wrapping destroys the alignment that carries the meaning. They were
 * sharing one <pre> in a proportional font, so on a 375px phone the columns
 * never lined up and long rows broke mid-phrase ("just there, where you are /
 * pointing"). Splitting them here lets each get the element it needs, and it
 * fixes the units already written without touching their content.
 *
 * A line belongs to a table when it starts with two or more spaces followed by
 * something. Blank lines end whichever run is open; the margins put the gap
 * back, so nothing is lost.
 *
 * @param {string} text
 * @returns {{kind: 'prose'|'table', text: string}[]}
 */
export function explainParts(text) {
  const lines = String(text ?? '').split('\n');

  // Indented, yes - but a table is recognised by its COLUMNS, not its indent.
  // Day 1 indents two long sentences about the i/dotless-i pair; forcing those
  // into a non-wrapping monospace box would make the reader scroll 109
  // characters to finish a sentence. A real table row has a gap of two or more
  // spaces INSIDE it, holding the columns apart.
  const indented = (l) => /^ {2,}\S/.test(l);
  const hasColumns = (l) => /\S {2,}\S/.test(l);

  const runs = [];
  let open = null;
  for (const line of lines) {
    if (line.trim() === '') { if (open) open.lines.push(line); continue; }
    const cls = indented(line) ? 'indented' : 'flat';
    if (!open || open.cls !== cls) { open = { cls, lines: [] }; runs.push(open); }
    open.lines.push(line);
  }

  const parts = [];
  for (const run of runs) {
    // Drop blank lines at either end: the CSS margin supplies the spacing.
    const body = run.lines.slice();
    while (body.length && body[0].trim() === '') body.shift();
    while (body.length && body[body.length - 1].trim() === '') body.pop();
    if (!body.length) continue;

    const isTable = run.cls === 'indented' && body.some(hasColumns);
    const kind = isTable ? 'table' : 'prose';
    const prev = parts[parts.length - 1];
    // Indented prose is still prose: fold it back into the paragraph before it
    // so it wraps and reads exactly as it did.
    if (prev && prev.kind === 'prose' && kind === 'prose') {
      prev.text += '\n\n' + body.join('\n');
    } else {
      parts.push({ kind, text: body.join('\n') });
    }
  }
  return parts;
}
