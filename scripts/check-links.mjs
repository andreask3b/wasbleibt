#!/usr/bin/env node
/**
 * Full link check (internal + external). NOT part of CI (network = flaky).
 *
 * Sources of URLs: href/src/og:image in all *.html pages, `_source*` fields in
 * js/data/benefits-data.json, and "Source:" URLs in js/*.js comments.
 *
 * Usage:
 *   node scripts/check-links.mjs                      # print summary
 *   node scripts/check-links.mjs --report docs/link-check-YYYY-MM-DD.md
 *
 * External URLs are fetched with GET, redirects followed, browser-like UA.
 * The final URL and the page <title> are recorded so that "200 but wrong page"
 * cases (moved content) can be spotted by a human.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, htmlPages, extractRefs, isExternal, checkInternal } from './lib/html-refs.mjs';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const args = process.argv.slice(2);
const reportPath = args.includes('--report') ? args[args.indexOf('--report') + 1] : null;

function collectExternal() {
    const map = new Map(); // url -> Set(where)
    const add = (url, where) => {
        url = url.replace(/[).,;]+$/, '');
        if (!map.has(url)) map.set(url, new Set());
        map.get(url).add(where);
    };
    for (const page of htmlPages()) {
        const html = readFileSync(join(ROOT, page), 'utf8');
        for (const ref of extractRefs(html)) if (isExternal(ref.value)) add(ref.value, page);
    }
    const walk = (obj, path) => {
        if (obj && typeof obj === 'object') {
            for (const [k, v] of Object.entries(obj)) {
                if (typeof v === 'string' && /^_source/i.test(k) && /^https?:/.test(v)) add(v, `benefits-data.json:${path}${k}`);
                else if (typeof v === 'string' && /Source$/.test(k) && /^https?:/.test(v)) add(v, `benefits-data.json:${path}${k}`);
                else walk(v, `${path}${k}.`);
            }
        }
    };
    walk(JSON.parse(readFileSync(join(ROOT, 'js/data/benefits-data.json'), 'utf8')), '');
    for (const f of readdirSync(join(ROOT, 'js')).filter(f => f.endsWith('.js'))) {
        const src = readFileSync(join(ROOT, 'js', f), 'utf8');
        for (const m of src.matchAll(/https?:\/\/[^\s'"`)<>]+/g)) add(m[0], `js/${f}`);
    }
    return map;
}

const OWN = 'https://was-bleibt.at/';

async function check(url) {
    // Own domain: verify against the local file (site may not be deployed from this branch yet)
    if (url.startsWith(OWN)) {
        const { existsSync } = await import('node:fs');
        const path = url.slice(OWN.length).split(/[?#]/)[0] || 'index.html';
        const ok = existsSync(join(ROOT, path));
        return { status: ok ? 'lokal' : 'fehlt', ok, finalUrl: '', title: 'eigene Domain – gegen lokale Datei geprüft' };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
        const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': UA, 'Accept-Language': 'de-AT,de;q=0.9' } });
        let title = '';
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('html')) {
            const body = await res.text();
            title = (body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 90);
        } else {
            await res.arrayBuffer().catch(() => {});
            title = ct.split(';')[0];
        }
        return { status: res.status, ok: res.ok, finalUrl: res.url, title };
    } catch (e) {
        return { status: 0, ok: false, finalUrl: '', title: '', error: e.name === 'AbortError' ? 'Timeout' : String(e.cause?.code || e.message) };
    } finally {
        clearTimeout(timer);
    }
}

async function main() {
    const internal = checkInternal();
    const urls = collectExternal();
    const results = [];
    const list = [...urls.keys()].sort();
    const CONCURRENCY = 4;
    let i = 0;
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
        while (i < list.length) {
            const url = list[i++];
            const r = await check(url);
            results.push({ url, where: [...urls.get(url)].sort(), ...r });
            process.stderr.write(`${r.status || r.error} ${url}\n`);
        }
    }));
    results.sort((a, b) => a.url.localeCompare(b.url));
    const broken = results.filter(r => !r.ok);

    const esc = s => String(s).replace(/\|/g, '\\|');
    const lines = [];
    lines.push(`# Link-Check ${new Date().toISOString().slice(0, 10)}`, '');
    lines.push('Erzeugt mit `node scripts/check-links.mjs --report <datei>` (GET, Redirects folgen, Browser-User-Agent).', '');
    lines.push(`- Interne Referenzen geprüft: ${internal.checked.length}, Probleme: ${internal.problems.length}`);
    lines.push(`- Externe URLs geprüft: ${results.length}, nicht OK: ${broken.length}`, '');
    if (internal.problems.length) lines.push('## Interne Probleme', '', ...internal.problems.map(p => `- ${p}`), '');
    lines.push('## Externe URLs', '', '| Status | URL | Ziel (nach Redirects) | Seitentitel / Typ | Fundstelle |', '|---|---|---|---|---|');
    for (const r of results) {
        const target = r.finalUrl && r.finalUrl !== r.url ? r.finalUrl : '';
        lines.push(`| ${r.ok ? '✅' : '❌'} ${r.status || esc(r.error)} | ${esc(r.url)} | ${esc(target)} | ${esc(r.title)} | ${esc(r.where.join(', '))} |`);
    }
    const md = lines.join('\n') + '\n';
    if (reportPath) { writeFileSync(join(ROOT, reportPath), md); console.log(`Report: ${reportPath}`); }
    console.log(`Intern: ${internal.problems.length} Probleme / ${internal.checked.length}; extern: ${broken.length} nicht OK / ${results.length}`);
    for (const b of broken) console.log(`  ❌ ${b.status || b.error} ${b.url}  (${b.where.join(', ')})`);
}

main();
