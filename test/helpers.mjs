import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../scripts/lib/html-refs.mjs';

const require = createRequire(import.meta.url);
export const TaxCalculator = require('../js/calculator.js');
export const BenefitsCalculator = require('../js/benefits.js');
export const ScenarioPresets = require('../js/presets.js');
export const data = JSON.parse(readFileSync(join(ROOT, 'js/data/benefits-data.json'), 'utf8'));
export { ROOT };

export const round2 = x => Math.round(x * 100) / 100;

/** de-AT currency formatting as used on the pages, e.g. 1420.52 -> "€1.420,52" */
export function euro(x, decimals = 2) {
    return '€' + new Intl.NumberFormat('de-AT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        .format(x).replace(/ | /g, '.');
}

/** Run the full app chain (same as form.js) for a scenario */
export function runScenario(s) {
    const t = TaxCalculator.calculateMonthlyNet(s.monthlyGross, { federalState: s.federalState });
    let partner = null;
    let combined = t.netLaufend;
    if (s.familyStatus === 'married' && s.partnerIncome > 0) {
        partner = TaxCalculator.calculateMonthlyNet(s.partnerIncome, { federalState: s.federalState });
        combined += partner.netLaufend;
    }
    const benefits = BenefitsCalculator.calculateAllBenefits({
        children: [], childrenAges: [], partnerIncome: 0, apartmentSize: 60, wiedereinsteiger: false,
        ...s,
        monthlyNet: t.netLaufend,
        partnerNetIncome: partner ? partner.netLaufend : 0,
        combinedMonthlyNet: combined,
        annualTax: t.annualTax,
        annualTaxLaufend: t.annualTaxLaufend,
        tariffTax: t.tariffTax,
        ...BenefitsCalculator.incomeFacts(t, partner)
    });
    return { tax: t, partner, benefits };
}

export function readPage(name) {
    return readFileSync(join(ROOT, name), 'utf8');
}

/** Visible text of an HTML fragment (tags removed, whitespace collapsed) */
export function textOf(html) {
    return html
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ');
}

/** Inner HTML of the element with the given id (simple, for our own markup) */
export function sectionById(html, id) {
    const start = html.indexOf(`id="${id}"`);
    if (start < 0) throw new Error(`id ${id} not found`);
    const tagStart = html.lastIndexOf('<', start);
    const tag = html.slice(tagStart + 1).match(/^(\w+)/)[1];
    let depth = 0;
    const re = new RegExp(`<\\/?${tag}\\b`, 'g');
    re.lastIndex = tagStart;
    let m;
    while ((m = re.exec(html))) {
        depth += m[0][1] === '/' ? -1 : 1;
        if (depth === 0) return html.slice(tagStart, m.index);
    }
    throw new Error(`unterminated ${tag}#${id}`);
}
