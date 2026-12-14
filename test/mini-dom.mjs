// Minimaler DOM-Ersatz für Verhaltenstests von js/land-nav.js (ohne jsdom).
// Kann nur, was das Skript braucht: Attribute, hidden, einfache Selektoren
// (#id, .klasse, [attr], [attr="wert"], Nachfahren-Kombinator), Events,
// closest(), scrollIntoView-Aufzeichnung, location/history/matchMedia/localStorage.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class EventTargetShim {
    constructor() { this.listeners = {}; }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    dispatchEvent(event) {
        const ev = typeof event === 'string' ? { type: event } : event;
        for (const fn of this.listeners[ev.type] || []) fn.call(this, ev);
        return true;
    }
}

export class El extends EventTargetShim {
    constructor(tag, attrs = {}, children = []) {
        super();
        this.tagName = tag.toUpperCase();
        this.attrs = new Map();
        this.children = [];
        this.parentNode = null;
        this.textContent = '';
        this.scrolls = []; // Aufrufe von scrollIntoView
        this.value = '';
        for (const [k, v] of Object.entries(attrs)) this.setAttribute(k, v === true ? '' : String(v));
        for (const c of children) this.append(c);
    }
    append(child) { child.parentNode = this; this.children.push(child); return child; }
    getAttribute(n) { return this.attrs.has(n) ? this.attrs.get(n) : null; }
    setAttribute(n, v) { this.attrs.set(n, String(v)); }
    removeAttribute(n) { this.attrs.delete(n); }
    hasAttribute(n) { return this.attrs.has(n); }
    get id() { return this.getAttribute('id') || ''; }
    get hidden() { return this.hasAttribute('hidden'); }
    set hidden(v) { if (v) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); }
    get classList() { return (this.getAttribute('class') || '').split(/\s+/).filter(Boolean); }
    scrollIntoView(arg) { this.scrolls.push(arg); }
    *descendants() { for (const c of this.children) { yield c; yield* c.descendants(); } }
    matches(selector) { return matchesSelector(this, selector); }
    closest(selector) {
        for (let el = this; el instanceof El; el = el.parentNode) if (el.matches(selector)) return el;
        return null;
    }
    querySelectorAll(selector) { return [...this.descendants()].filter(el => el.matches(selector)); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

/** "#a .b[c=\"d\"]" → [[{id:'a'}], [{cls:'b'}, {attr:'c', val:'d'}]] */
function parseSelector(selector) {
    return selector.trim().split(/\s+/).map(compound => {
        const parts = [];
        const re = /#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|^([a-z]+)/gi;
        let m, used = 0;
        while ((m = re.exec(compound))) {
            used += m[0].length;
            if (m[1]) parts.push({ id: m[1] });
            else if (m[2]) parts.push({ cls: m[2] });
            else if (m[3]) parts.push({ attr: m[3], val: m[4] });
            else parts.push({ tag: m[5].toUpperCase() });
        }
        if (used !== compound.length) throw new Error(`mini-dom: Selektor nicht unterstützt: ${selector}`);
        return parts;
    });
}

function matchesCompound(el, parts) {
    return parts.every(p =>
        p.id !== undefined ? el.id === p.id
            : p.cls !== undefined ? el.classList.includes(p.cls)
                : p.tag !== undefined ? el.tagName === p.tag
                    : p.val === undefined ? el.hasAttribute(p.attr) : el.getAttribute(p.attr) === p.val);
}

function matchesSelector(el, selector) {
    const chain = parseSelector(selector);
    if (!matchesCompound(el, chain[chain.length - 1])) return false;
    let i = chain.length - 2;
    for (let a = el.parentNode; a instanceof El && i >= 0; a = a.parentNode) {
        if (matchesCompound(a, chain[i])) i--;
    }
    return i < 0;
}

export const h = (tag, attrs, ...children) => new El(tag, attrs || {}, children);

/** Führt `scriptPath` mit `body` als Dokument aus; liefert window/document/Aufzeichnungen. */
export function runScript(scriptPath, body, { hash = '', pathname = '/berechnungen.html', search = '' } = {}) {
    const root = new El('html', {}, [body]);
    const storageCalls = [];
    const replaceCalls = [];
    const document = new EventTargetShim();
    Object.assign(document, {
        documentElement: root,
        body,
        getElementById: id => [...root.descendants()].find(el => id && el.id === id) || null,
        querySelector: s => root.querySelector(s),
        querySelectorAll: s => root.querySelectorAll(s)
    });
    const location = { hash, pathname, search };
    const window = new EventTargetShim();
    Object.assign(window, {
        document,
        location,
        history: {
            state: null,
            replaceState(state, _title, url) {
                replaceCalls.push(url);
                const i = url.indexOf('#');
                location.hash = i >= 0 ? url.slice(i) : '';
            }
        },
        matchMedia: q => ({ media: q, matches: false }),
        localStorage: new Proxy({}, {
            get(_t, prop) {
                storageCalls.push(String(prop));
                return () => { throw new Error('localStorage darf nicht benutzt werden'); };
            }
        })
    });
    window.window = window;
    const ctx = vm.createContext(window);
    vm.runInContext(readFileSync(scriptPath, 'utf8'), ctx, { filename: scriptPath });

    return {
        window,
        document,
        storageCalls,
        replaceCalls,
        $: id => document.getElementById(id),
        /** Wählt im Select einen Wert, wie es der Nutzer tut */
        choose(value) {
            const select = document.getElementById('landNavSelect');
            select.value = value;
            select.dispatchEvent({ type: 'change' });
        },
        /** Simuliert einen Klick auf einen Anker-Link (Hash ändert sich, Browser feuert hashchange) */
        navigate(newHash) {
            location.hash = newHash;
            window.dispatchEvent({ type: 'hashchange' });
        }
    };
}
