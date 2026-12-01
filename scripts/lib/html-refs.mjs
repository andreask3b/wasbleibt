// Shared helpers: find HTML pages and extract href/src references (zero dependencies).
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function htmlPages(root = ROOT) {
    return readdirSync(root).filter(f => f.endsWith('.html')).sort();
}

const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Extract href/src/content URLs (incl. og:image) from an HTML string. */
export function extractRefs(html) {
    const refs = [];
    const re = /<([a-zA-Z]+)\b[^>]*?\s(href|src|content)\s*=\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(html))) {
        const [, tag, attr, raw] = m;
        const value = decode(raw.trim());
        if (attr === 'content' && !/^https?:\/\//.test(value)) continue; // only URL-valued meta content
        refs.push({ tag: tag.toLowerCase(), attr, value });
    }
    return refs;
}

export function extractIds(html) {
    return new Set([...html.matchAll(/\sid\s*=\s*"([^"]+)"/g)].map(m => m[1]));
}

export function isExternal(url) {
    return /^https?:\/\//i.test(url) || url.startsWith('//');
}

/** Resolve an internal reference to a file path + anchor; returns null for mailto:, tel:, javascript:, data: */
export function resolveInternal(page, url, root = ROOT) {
    if (/^(mailto:|tel:|javascript:|data:)/i.test(url)) return null;
    const [pathAndQuery, anchor = ''] = url.split('#');
    const path = pathAndQuery.split('?')[0];
    let file;
    if (path === '') file = join(root, page);
    else if (path.startsWith('/')) file = join(root, path);
    else file = join(root, dirname(page), path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    return { file, rel: relative(root, file), anchor };
}

/** Check all internal refs of all pages. Returns list of problems (empty = ok). */
export function checkInternal(root = ROOT) {
    const problems = [];
    const checked = [];
    for (const page of htmlPages(root)) {
        const html = readFileSync(join(root, page), 'utf8');
        for (const ref of extractRefs(html)) {
            if (isExternal(ref.value)) continue;
            const r = resolveInternal(page, ref.value, root);
            if (!r) continue;
            checked.push({ page, ...ref, file: r.rel });
            if (!existsSync(r.file)) {
                problems.push(`${page}: ${ref.attr}="${ref.value}" -> ${r.rel} fehlt`);
                continue;
            }
            if (r.anchor && r.file.endsWith('.html')) {
                const ids = extractIds(readFileSync(r.file, 'utf8'));
                if (!ids.has(r.anchor)) problems.push(`${page}: Anker #${r.anchor} fehlt in ${r.rel}`);
            }
        }
    }
    return { problems, checked };
}
