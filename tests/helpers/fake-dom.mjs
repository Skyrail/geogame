// A tiny stand-in for `document`, enough for the UI builders that only create and fill elements.
export class FakeEl {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.className = '';
    this.hidden = false;
    this.style = {};
    this.classList = { add: (c) => this._cls(c, true), remove: (c) => this._cls(c, false), toggle: (c, on) => this._cls(c, on) };
    this.onclick = null;
    this.listeners = {};
    this.focused = 0;
    this._text = '';
  }
  _cls(c, on) {
    const set = new Set(this.className.split(/\s+/).filter(Boolean));
    if (on) set.add(c); else set.delete(c);
    this.className = [...set].join(' ');
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  emit(type, event = {}) { for (const fn of this.listeners[type] ?? []) fn({ target: this, stopPropagation() {}, preventDefault() {}, ...event }); }
  focus() { this.focused++; }
  append(...nodes) { for (const n of nodes) this.children.push(n); }
  replaceChildren(...nodes) { this.children = [...nodes]; this._text = ''; }
  querySelectorAll() { return []; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  find(pred, out = []) {
    for (const c of this.children) if (typeof c !== 'string') { if (pred(c)) out.push(c); c.find(pred, out); }
    return out;
  }
}

// `ids` are the element ids the code under test asks for with getElementById.
export function fakeDoc(ids = []) {
  const els = Object.fromEntries(ids.map((id) => [id, new FakeEl()]));
  const listeners = {};
  return {
    els,
    body: new FakeEl('body'),
    createElement: (tag) => new FakeEl(tag),
    addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
    emit: (type, event = {}) => { for (const fn of listeners[type] ?? []) fn({ stopPropagation() {}, preventDefault() {}, ...event }); },
    getElementById: (id) => els[id] ?? null,
  };
}
