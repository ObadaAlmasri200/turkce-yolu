/**
 * A DOM small enough to run the renderers, and no smaller.
 *
 * The app deliberately uses a thin slice of the DOM (createElement, classList,
 * addEventListener, a few input properties), so a stub is enough to test the
 * exercise renderer without pulling jsdom into a project that has no build
 * step and no dependencies.
 */

class ClassList {
  constructor(node) { this.node = node; this.set = new Set(); }
  add(...names) { for (const n of names) if (n) this.set.add(n); this.sync(); }
  remove(...names) { for (const n of names) this.set.delete(n); this.sync(); }
  contains(name) { return this.set.has(name); }
  toggle(name, force) {
    const on = force === undefined ? !this.set.has(name) : force;
    if (on) this.set.add(name); else this.set.delete(name);
    this.sync();
    return on;
  }
  sync() { this.node._className = [...this.set].join(' '); }
  get value() { return this.node._className; }
}

class StubNode {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.childNodes = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.listeners = new Map();
    this.style = {};
    this._className = '';
    this.classList = new ClassList(this);
    this.disabled = false;
    this.value = '';
    this.selectionStart = 0;
    this.selectionEnd = 0;
    this.files = null;
    this.checked = false;
  }

  get className() { return this._className; }
  set className(value) {
    this._className = String(value);
    this.classList.set = new Set(this._className.split(/\s+/).filter(Boolean));
  }

  get children() { return this.childNodes.filter((n) => n instanceof StubNode); }

  appendChild(node) {
    node.parentNode = this;
    this.childNodes.push(node);
    return node;
  }

  removeChild(node) {
    const i = this.childNodes.indexOf(node);
    if (i >= 0) this.childNodes.splice(i, 1);
    node.parentNode = null;
    return node;
  }

  remove() { if (this.parentNode) this.parentNode.removeChild(this); }

  get firstChild() { return this.childNodes[0] || null; }

  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  removeAttribute(name) { this.attributes.delete(name); }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  dispatchEvent(event) {
    for (const fn of this.listeners.get(event.type) || []) fn.call(this, event);
    return true;
  }
  click() {
    if (this.disabled) return;
    this.dispatchEvent({ type: 'click', target: this, preventDefault() {} });
  }
  focus() {}
  setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }

  get textContent() {
    if (this.nodeValue !== undefined) return this.nodeValue;
    return this.childNodes.map((n) => n.textContent).join('');
  }
  set textContent(value) {
    this.childNodes = [];
    this.appendChild(new StubText(value));
  }
  set innerHTML(value) {
    this.childNodes = [];
    this.appendChild(new StubText(String(value).replace(/<[^>]*>/g, '')));
  }

  matchesSelector(selector) {
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    return this.tagName === selector.toUpperCase();
  }

  querySelectorAll(selector) {
    const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
    const out = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (parts.some((p) => child.matchesSelector(p))) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

class StubText extends StubNode {
  constructor(value) { super('#text'); this.nodeValue = String(value); }
  get textContent() { return this.nodeValue; }
}

let saved = null;

export function installDom() {
  saved = {
    document: globalThis.document,
    Node: globalThis.Node,
    Event: globalThis.Event,
  };
  globalThis.Node = StubNode;
  if (!globalThis.window) globalThis.window = { scrollTo() {} };
  globalThis.Event = class { constructor(type) { this.type = type; } };
  globalThis.document = {
    createElement: (tag) => new StubNode(tag),
    createTextNode: (value) => new StubText(value),
    body: new StubNode('body'),
  };
}

export function uninstallDom() {
  if (!saved) return;
  globalThis.document = saved.document;
  globalThis.Node = saved.Node;
  globalThis.Event = saved.Event;
  saved = null;
}

export function textOf(node) { return node.textContent; }

export function allButtons(node) {
  return node.querySelectorAll('BUTTON').map((b) => b.textContent);
}

export function findButton(node, label) {
  return node.querySelectorAll('BUTTON').find((b) => b.textContent.trim() === label) || null;
}
