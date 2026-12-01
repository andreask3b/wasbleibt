/**
 * Austrian Tax Calculator — Rechenstand 2026
 * Core calculation logic for income tax (Lohnsteuer) and social security
 * for employees (Arbeiter/Angestellte) with 14 equal monthly payments.
 *
 * All values below were verified against official sources on 2026-11-29.
 * Every constant carries its source URL. Do not change a value without
 * updating the source and docs/Benefits-Verifikation-2026.md /
 * docs/AK-Vergleich-2026.md.
 */

const TaxCalculator = {
    YEAR: 2026,

    // Einkommensteuertarif 2026 (Jahres-Bemessungsgrundlage), § 33 Abs. 1 EStG 1988.
    // Source: https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/steuertarif-steuerabsetzbetraege.html
    // Source (RIS, § 33 EStG, Fassung 30.07.–31.12.2026): https://ris.bka.gv.at/eli/bgbl/1988/400/P33/NOR40279893
    TAX_BRACKETS: [
        { min: 0, max: 13539, rate: 0 },
        { min: 13539, max: 21992, rate: 0.20 },
        { min: 21992, max: 36458, rate: 0.30 },
        { min: 36458, max: 70365, rate: 0.40 },
        { min: 70365, max: 104859, rate: 0.48 },
        { min: 104859, max: 1000000, rate: 0.50 },
        { min: 1000000, max: Infinity, rate: 0.55 }
    ],

    // Dienstnehmer-Beitragssätze 2026 (Angestellte/Arbeiter), monatliche Beitragsgrundlage.
    // Source: https://www.sozialversicherung.at/cdscontent/load?contentid=10008.806858
    //         (DVSV, "Beitragsrechtliche Werte in der Sozialversicherung 2026", Abschnitt Beitragssätze)
    // Source HBG: https://www.oegk.at/cdscontent/?contentid=10007.908421 (ÖGK, Veränderliche Werte 2026)
    SOCIAL_SECURITY: {
        health: 0.0387,          // Krankenversicherung DN-Anteil 3,87 %
        pension: 0.1025,         // Pensionsversicherung DN-Anteil 10,25 %
        unemployment: 0.0295,    // Arbeitslosenversicherung DN-Anteil 2,95 % (Staffelung s. unten)
        akUmlage: 0.005,         // Arbeiterkammerumlage 0,5 % (nur laufender Bezug)
        wohnbau: 0.005,          // Wohnbauförderungsbeitrag DN 0,5 % (nur laufender Bezug)
        wohnbauVienna: 0.0075,   // Wien ab 01.01.2026: 0,75 % DN-Anteil (Fußnote 5 der DVSV-Übersicht 2026)
        maxMonthlyBase: 6930     // Höchstbeitragsgrundlage 2026 monatlich (Sonderzahlungen: 13.860 €/Jahr)
    },

    // Verminderter AV-Dienstnehmeranteil bei geringem Einkommen ab 01.01.2026 (§ 2a AMPFG).
    // Source: https://www.oegk.at/cdscontent/?contentid=10007.904620
    ALV_GRADUATED_RATES: [
        { max: 2225, rate: 0 },          // bis 2.225,00 € = 0 %
        { max: 2427, rate: 0.01 },       // über 2.225,00 bis 2.427,00 € = 1 %
        { max: 2630, rate: 0.02 },       // über 2.427,00 bis 2.630,00 € = 2 %
        { max: Infinity, rate: 0.0295 }  // über 2.630,00 € = 2,95 %
    ],

    // Geringfügigkeitsgrenze 2026 monatlich (für 2026 nicht aufgewertet, Budgetbegleitgesetz 2025).
    // Source: https://www.oegk.at/cdscontent/?contentid=10007.908421
    MARGINAL_INCOME_THRESHOLD: 551.10,

    TAX_CREDITS: {
        // Verkehrsabsetzbetrag 2026, § 33 Abs. 5 Z 1 EStG.
        // Source: https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/uebersicht-steuerabsetzbetraege.html
        verkehrsabsetzbetrag: 496,
        // Werbungskostenpauschale, § 16 Abs. 3 EStG (im Lohnsteuertarif automatisch berücksichtigt).
        // Source: https://ris.bka.gv.at/eli/bgbl/1988/400/P16/NOR40274823
        werbungskostenpauschale: 132,
        // Sonstige Bezüge (13./14.), § 67 Abs. 1 EStG: Freibetrag 620 €, dann 6 %;
        // feste Sätze entfallen, wenn das Jahressechstel höchstens 2.615 € (Freigrenze 2026) beträgt.
        // Source: https://ris.bka.gv.at/eli/bgbl/1988/400/P67/NOR40280879
        sonderzahlungenFreibetrag: 620,
        sonderzahlungenFreigrenze: 2615,
        sonderzahlungenRate: 0.06
    },

    /**
     * Get ALV rate based on monthly gross income (graduated for low earners)
     * @param {number} monthlyGross - Monthly gross salary
     * @returns {number} ALV contribution rate
     */
    getALVRate(monthlyGross) {
        for (const bracket of this.ALV_GRADUATED_RATES) {
            if (monthlyGross <= bracket.max) {
                return bracket.rate;
            }
        }
        return this.SOCIAL_SECURITY.unemployment;
    },

    /**
     * Umlagen (AK-Umlage + Wohnbauförderungsbeitrag) on the laufender Bezug.
     * Vienna has a higher Wohnbauförderungsbeitrag from 2026.
     * @param {string} federalState - e.g. 'vienna', 'lowerAustria'
     */
    getUmlagenRate(federalState = 'vienna') {
        const ss = this.SOCIAL_SECURITY;
        const wohnbau = federalState === 'vienna' ? ss.wohnbauVienna : ss.wohnbau;
        return ss.akUmlage + wohnbau;
    },

    /**
     * Calculate annual income tax using progressive brackets
     * @param {number} taxableIncome - Annual taxable income (Bemessungsgrundlage)
     * @returns {number} Annual income tax (Tarifsteuer, before Absetzbeträge)
     */
    calculateIncomeTax(taxableIncome) {
        let tax = 0;

        for (const bracket of this.TAX_BRACKETS) {
            if (taxableIncome <= bracket.min) break;
            const taxableAmount = Math.min(taxableIncome, bracket.max) - bracket.min;
            if (taxableAmount > 0) {
                tax += taxableAmount * bracket.rate;
            }
        }

        return Math.max(0, tax);
    },

    /**
     * Calculate monthly social security contributions (laufender Bezug)
     * @param {number} monthlyGross - Monthly gross salary
     * @param {string} federalState - Bundesland key (affects Wohnbauförderungsbeitrag)
     * @returns {object} Breakdown of social security contributions
     */
    calculateSocialSecurity(monthlyGross, federalState = 'vienna') {
        // Bis zur Geringfügigkeitsgrenze (einschließlich) keine DN-Beiträge
        if (monthlyGross <= this.MARGINAL_INCOME_THRESHOLD) {
            return { health: 0, pension: 0, unemployment: 0, other: 0, total: 0 };
        }

        const effectiveBase = Math.min(monthlyGross, this.SOCIAL_SECURITY.maxMonthlyBase);
        // ALV-Staffel richtet sich nach dem tatsächlichen Brutto (ohne HBG-Deckelung)
        const alvRate = this.getALVRate(monthlyGross);
        const unemployment = effectiveBase * alvRate;
        const health = effectiveBase * this.SOCIAL_SECURITY.health;
        const pension = effectiveBase * this.SOCIAL_SECURITY.pension;
        const other = effectiveBase * this.getUmlagenRate(federalState);

        return {
            health,
            pension,
            unemployment,
            other,
            total: health + pension + unemployment + other
        };
    },

    /**
     * Calculate monthly net income from gross
     * Model (calibrated against AK Brutto-Netto-Rechner, Stand Jänner 2026):
     *  - laufender Bezug: Lohnsteuer = Tarif((Brutto − SV) × 12 − WK-Pauschale) − VAB − Absetzbeträge
     *  - 13./14. Bezug: SV ohne Umlagen; (Summe − SV − 620 €) × 6 %, entfällt bei Jahressechstel ≤ 2.615 €
     *  - Absetzbeträge wirken nur gegen die Steuer auf den laufenden Bezug.
     * @param {number} monthlyGross - Monthly gross salary (paid 14x per year)
     * @param {object} options - { taxCredits: annual extra credits, federalState }
     * @returns {object} Detailed breakdown
     */
    calculateMonthlyNet(monthlyGross, options = {}) {
        const federalState = options.federalState || 'vienna';
        const credits = this.TAX_CREDITS;
        const socialSecurity = this.calculateSocialSecurity(monthlyGross, federalState);

        // === Laufender Bezug (12x) ===
        const annualRegularGross = monthlyGross * 12;
        const annualRegularSS = socialSecurity.total * 12;
        const werbungskosten = monthlyGross > 0 ? credits.werbungskostenpauschale : 0;
        const taxableRegular = Math.max(0, annualRegularGross - annualRegularSS - werbungskosten);
        const regularTax = this.calculateIncomeTax(taxableRegular); // Tarifsteuer vor Absetzbeträgen

        const additionalCredits = options.taxCredits || 0;
        const regularTaxAfterVAB = Math.max(0, regularTax - credits.verkehrsabsetzbetrag);
        const regularTaxAfterCredits = Math.max(0, regularTaxAfterVAB - additionalCredits);

        // === Sonderzahlungen (13. + 14. Bezug) ===
        // SV ohne Umlagen: AK-Umlage und Wohnbauförderungsbeitrag nur auf den laufenden Bezug.
        const sonderzahlungenSSMonthly = socialSecurity.health + socialSecurity.pension + socialSecurity.unemployment;
        const sonderzahlungenGross = monthlyGross * 2;
        const sonderzahlungenSS = sonderzahlungenSSMonthly * 2;
        const sonderzahlungenTaxable = sonderzahlungenGross - sonderzahlungenSS;
        // Jahressechstel bei 14 gleichen Bezügen = 2 Monatsbezüge
        const jahressechstel = sonderzahlungenGross;
        const sonderzahlungenTax = jahressechstel <= credits.sonderzahlungenFreigrenze
            ? 0
            : Math.max(0, (sonderzahlungenTaxable - credits.sonderzahlungenFreibetrag) * credits.sonderzahlungenRate);

        // === Jahreswerte ===
        const annualTax = regularTaxAfterCredits + sonderzahlungenTax;
        const annualGross = monthlyGross * 14;
        const annualSocialSecurity = annualRegularSS + sonderzahlungenSS;

        // Laufender Bezug: echte monatliche Lohnsteuer und Netto wie auf der Lohnabrechnung
        const monthlyTaxLaufend = regularTaxAfterCredits / 12;
        const netLaufend = Math.max(0, monthlyGross - socialSecurity.total - monthlyTaxLaufend);

        // Durchschnittswert (Jahressteuer / 12) — nur noch für Rückwärtskompatibilität
        const monthlyTax = annualTax / 12;
        const monthlyNet = monthlyGross - socialSecurity.total - monthlyTax;

        return {
            gross: monthlyGross,
            annualGross,
            socialSecurity,
            annualSocialSecurity,
            taxableRegular,
            tariffTax: regularTax,
            annualTaxLaufend: regularTaxAfterCredits,
            sonderzahlungenTax,
            monthlyTax,
            monthlyTaxLaufend,
            annualTax,
            taxCredits: additionalCredits,
            net: Math.max(0, monthlyNet),
            netLaufend,
            annualNet: annualGross - annualSocialSecurity - annualTax,
            effectiveTaxRate: annualGross > 0 ? (annualTax / annualGross) * 100 : 0,
            effectiveTotalRate: annualGross > 0 ?
                ((annualTax + annualSocialSecurity) / annualGross) * 100 : 0
        };
    },

    /**
     * Calculate net for a range of gross incomes
     * @param {number} maxGross - Maximum gross to calculate
     * @param {number} step - Step size
     * @param {object} options - Calculation options
     * @returns {Array} Array of calculation results
     */
    calculateRange(maxGross = 6000, step = 100, options = {}) {
        const results = [];
        for (let gross = 0; gross <= maxGross; gross += step) {
            results.push({
                gross,
                ...this.calculateMonthlyNet(gross, options)
            });
        }
        return results;
    }
};

// Export for use in Node (tests); no effect in the browser
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaxCalculator;
}
