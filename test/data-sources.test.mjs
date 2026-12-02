// Every value block in benefits-data.json must carry an official source and a verification status.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data } from './helpers.mjs';

const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)*(gv\.at|bka\.gv\.at|bmf\.gv\.at|bundeskanzleramt\.gv\.at|oegk\.at|gesundheitskasse\.at|sozialversicherung\.at|arbeiterkammer\.at|wien\.gv\.at|steiermark\.at|burgenland\.at|ktn\.gv\.at|noe\.gv\.at|salzburg\.gv\.at|tirol\.gv\.at|vorarlberg\.at|graz\.at|stadt-salzburg\.at|statistik\.at)\//;
const STATUS = new Set(['verifiziert 2026', 'teilweise verifiziert 2026', '2026 nicht verifiziert']);

function blocks(obj, path = '') {
    const out = [];
    for (const [k, v] of Object.entries(obj)) {
        if (k.startsWith('_')) continue;
        if (path === '' && k === 'laenderStatus') continue; // Belegstand-Metadaten, eigener Test in laender.test.mjs
        if (v && typeof v === 'object' && !Array.isArray(v)) {
            const hasNumbers = Object.entries(v).some(([kk, vv]) => !kk.startsWith('_') && (typeof vv === 'number' || Array.isArray(vv)));
            if (hasNumbers) out.push([path + k, v]);
            out.push(...blocks(v, path + k + '.'));
        }
    }
    return out;
}

test('Rechenstand 2026', () => {
    assert.equal(data.year, 2026);
    assert.equal(data._meta.year, 2026);
});

test('Jeder Werteblock hat _source (offiziell) und _status', () => {
    const list = blocks(data);
    assert.ok(list.length > 15);
    for (const [path, block] of list) {
        // nested blocks (e.g. appropriateSize, tables.from3) inherit the nearest ancestor's source
        const keys = path.split('.');
        const ancestors = keys.slice(0, -1).map((_, i) => keys.slice(0, i + 1).reduce((o, k) => o[k], data)).reverse();
        const src = block._source ?? ancestors.find(a => a._source)?._source;
        const status = block._status ?? ancestors.find(a => a._status)?._status;
        assert.match(src || '', OFFICIAL, `${path}: _source fehlt oder nicht offiziell`);
        assert.ok(STATUS.has(status), `${path}: _status "${status}" ungültig`);
    }
});

test('Skalare Werte haben eigene Quelle und Status', () => {
    for (const [k, v] of Object.entries(data)) {
        if (k.startsWith('_') || typeof v !== 'number' || k === 'year') continue;
        assert.match(data[`_${k}Source`] || '', OFFICIAL, `${k}: _${k}Source fehlt`);
        assert.ok(STATUS.has(data[`_${k}Status`]), `${k}: _${k}Status fehlt`);
    }
});

test('Keine 2027-Werte versehentlich übernommen', () => {
    const json = JSON.stringify(data);
    for (const v2027 of ['13846', '22491', '626,', '7579', '508,', '2675']) {
        assert.ok(!json.includes(`: ${v2027}`) && !json.includes(`:${v2027}`), `Verdacht auf 2027-Wert ${v2027}`);
    }
});
