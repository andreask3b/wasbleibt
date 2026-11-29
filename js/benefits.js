/**
 * Austrian Social Benefits Calculator — Rechenstand 2026
 * Familienbeihilfe, Familienbonus Plus, AVAB/AEAB, Kindermehrbetrag,
 * Wohnbeihilfe, Sozialhilfe/Mindestsicherung (Wien), Kinderbetreuung.
 *
 * All amounts live in js/data/benefits-data.json (with source URL and
 * verification status per block). Browser: fetched via loadData().
 * Node (tests): the JSON is loaded synchronously on require().
 */

const BenefitsCalculator = {
    // Data will be loaded from JSON
    data: null,
    dataLoaded: false,

    /**
     * Initialize by loading benefit data from JSON
     * @returns {Promise} Resolves when data is loaded
     */
    async loadData() {
        if (this.dataLoaded) return;

        try {
            const response = await fetch('js/data/benefits-data.json');
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            this.data = await response.json();
            this.dataLoaded = true;
        } catch (error) {
            console.error('Failed to load benefits data:', error);
            // Fallback to inline defaults if JSON fails
            this.loadFallbackData();
        }
    },

    /**
     * Fallback data if JSON loading fails (2026 values, same sources as the JSON).
     * Mietbeihilfe/Wohnbeihilfe are not available in fallback mode.
     */
    loadFallbackData() {
        this.data = {
            year: 2026,
            familienbeihilfe: { age0to2: 138.40, age3to9: 148.00, age10to18: 171.80, age19plus: 200.40 },
            kinderabsetzbetrag: 70.90,
            siblingBonus: { "2": 8.60, "3": 21.10, "4": 32.10, "5": 38.90, "6": 43.40, "7": 63.10 },
            familienbonusPlus: { under18: 2000, over18: 700 },
            kindermehrbetrag: 700,
            alleinverdiener: { oneChild: 612, twoChildren: 828, additionalChild: 273, partnerIncomeLimit: 7411 },
            sozialhilfe: {
                single: 1229.89, singleHousingBase: 307.47,
                couple: 1721.84, couplePerPersonHousingBase: 215.23,
                childSupplement: 332.07, childHousingBase: 83.02,
                wiedereinsteigerFreibetragRate: 0.35
            },
            wohnbeihilfe: {},
            childcareCosts: {}
        };
        this.dataLoaded = true;
    },

    /**
     * Use an already parsed data object (Node/tests).
     */
    setData(data) {
        this.data = data;
        this.dataLoaded = true;
    },

    // Getter shortcuts for data access
    get FAMILIENBEIHILFE() { return this.data?.familienbeihilfe || {}; },
    get KINDERABSETZBETRAG() { return this.data?.kinderabsetzbetrag ?? 70.90; },
    get SIBLING_BONUS() { return this.data?.siblingBonus || {}; },
    get FAMILIENBONUS_PLUS() { return this.data?.familienbonusPlus || {}; },
    get KINDERMEHRBETRAG() { return this.data?.kindermehrbetrag ?? 700; },
    get ALLEINVERDIENER() { return this.data?.alleinverdiener || {}; },
    get SOZIALHILFE() { return this.data?.sozialhilfe || {}; },
    get CHILDCARE_COSTS() { return this.data?.childcareCosts || {}; },

    /**
     * Get Wohnbeihilfe config for a specific state
     */
    getWohnbeihilfeConfig(state) {
        return this.data?.wohnbeihilfe?.[state] || null;
    },

    /**
     * Get Familienbeihilfe amount based on child age
     * @param {number} age - Child's age
     * @returns {number} Monthly amount
     */
    getFamilienbeihilfeByAge(age) {
        const fb = this.FAMILIENBEIHILFE;
        if (age < 3) return fb.age0to2;
        if (age < 10) return fb.age3to9;
        if (age < 19) return fb.age10to18;
        return fb.age19plus;
    },

    /**
     * Calculate total Familienbeihilfe for all children
     * @param {Array<number>} childrenAges - Array of children's ages
     * @returns {object} Monthly breakdown
     */
    calculateFamilienbeihilfe(childrenAges) {
        if (!childrenAges || childrenAges.length === 0) {
            return { baseAmount: 0, kinderabsetzbetrag: 0, siblingBonus: 0, total: 0, perChild: [] };
        }

        const numChildren = childrenAges.length;
        let baseAmount = 0;
        const perChild = [];

        for (const age of childrenAges) {
            const amount = this.getFamilienbeihilfeByAge(age);
            baseAmount += amount;
            perChild.push({ age: age, baseAmount: amount, kinderabsetzbetrag: this.KINDERABSETZBETRAG });
        }

        const kinderabsetzbetrag = this.KINDERABSETZBETRAG * numChildren;

        let siblingBonus = 0;
        if (numChildren >= 2) {
            const bonusRate = numChildren >= 7 ? this.SIBLING_BONUS["7"] : this.SIBLING_BONUS[numChildren.toString()];
            siblingBonus = (bonusRate || 0) * numChildren;
        }

        return {
            baseAmount: baseAmount,
            kinderabsetzbetrag: kinderabsetzbetrag,
            siblingBonus: siblingBonus,
            total: baseAmount + kinderabsetzbetrag + siblingBonus,
            perChild: perChild,
            numChildren: numChildren
        };
    },

    /**
     * Calculate Familienbonus Plus (§ 33 Abs. 3a EStG) and Kindermehrbetrag (§ 33 Abs. 7 EStG)
     * @param {Array<number>} childrenAges
     * @param {number} taxLiability - annual Lohnsteuer on the laufender Bezug after VAB
     *                                (FB+ reduces this tax; it does not reduce the 6 % tax on 13./14.)
     * @param {object} kmb - { tariffTax: Tarif-Einkommensteuer vor Absetzbeträgen, eligible: AVAB/AEAB-Anspruch und Erwerbseinkünfte }
     */
    calculateFamilienbonusPlus(childrenAges, taxLiability, kmb = {}) {
        if (!childrenAges || childrenAges.length === 0) {
            return { maxBonus: 0, usedBonus: 0, remainingTax: taxLiability, kindermehrbetrag: 0, monthlyKindermehrbetrag: 0 };
        }

        let maxBonus = 0;
        for (const age of childrenAges) {
            maxBonus += age < 18 ? this.FAMILIENBONUS_PLUS.under18 : this.FAMILIENBONUS_PLUS.over18;
        }

        const usedBonus = Math.min(maxBonus, Math.max(0, taxLiability));
        const remainingTax = Math.max(0, taxLiability - usedBonus);

        // Kindermehrbetrag 2026 (§ 33 Abs. 7 EStG): Differenz zwischen 700 € je Kind
        // und der Tarif-Einkommensteuer (vor Absetzbeträgen). Voraussetzung u. a.:
        // Erwerbseinkünfte an mind. 30 Tagen und Anspruch auf AVAB/AEAB.
        // Vereinfachung: Variante "Partner:in ebenfalls geringes Einkommen" ist nicht modelliert.
        const numChildren = childrenAges.length;
        const tariffTax = kmb.tariffTax ?? taxLiability;
        const kindermehrbetrag = kmb.eligible
            ? Math.max(0, this.KINDERMEHRBETRAG * numChildren - Math.max(0, tariffTax))
            : 0;

        return {
            maxBonus,
            usedBonus,
            remainingTax,
            kindermehrbetrag,
            monthlyKindermehrbetrag: kindermehrbetrag / 12
        };
    },

    /**
     * Calculate Alleinverdiener or Alleinerzieherabsetzbetrag
     */
    calculateAlleinverdienerAbsetzbetrag(status, numChildren, partnerIncome = 0) {
        if (numChildren === 0) {
            return { annualCredit: 0, monthlyCredit: 0, eligible: false };
        }

        const av = this.ALLEINVERDIENER;

        const calculateCredit = () => {
            let credit = 0;
            if (numChildren >= 1) credit = av.oneChild;
            if (numChildren >= 2) credit = av.twoChildren;
            if (numChildren > 2) credit += (numChildren - 2) * av.additionalChild;
            return credit;
        };

        if (status === 'singleParent') {
            return {
                annualCredit: calculateCredit(),
                monthlyCredit: calculateCredit() / 12,
                eligible: true,
                type: 'Alleinerzieherabsetzbetrag'
            };
        }

        if (status === 'married' && partnerIncome <= av.partnerIncomeLimit) {
            return {
                annualCredit: calculateCredit(),
                monthlyCredit: calculateCredit() / 12,
                eligible: true,
                type: 'Alleinverdienerabsetzbetrag'
            };
        }

        return { annualCredit: 0, monthlyCredit: 0, eligible: false };
    },

    /**
     * Calculate Wohnbeihilfe (Vienna)
     */
    calculateWohnbeihilfeVienna(params) {
        const { householdSize, monthlyNetIncome, monthlyRent, apartmentSize } = params;
        const config = this.getWohnbeihilfeConfig('vienna');
        if (!config) return { eligible: false, amount: 0, reason: 'Keine Daten für Wien' };

        const incomeLimit = config.incomeLimits[Math.min(householdSize, 5)] || config.incomeLimits["5"];

        // Mindesteinkommen = Richtsatz der Wiener Mindestsicherung (wien.gv.at, 2026)
        const minIncome = this.getViennaWohnbeihilfeMinIncome(params);
        if (minIncome > 0 && monthlyNetIncome < minIncome) {
            return { eligible: false, reason: 'Einkommen unter dem Mindesteinkommen (Richtsatz Mindestsicherung)', amount: 0, incomeLimit, minIncome };
        }

        if (monthlyNetIncome > incomeLimit) {
            return { eligible: false, reason: 'Einkommen über der Grenze', amount: 0, incomeLimit: incomeLimit };
        }

        let appropriateSize;
        if (householdSize === 1) appropriateSize = config.appropriateSize["1"];
        else if (householdSize === 2) appropriateSize = config.appropriateSize["2"];
        else appropriateSize = config.appropriateSize.base + (householdSize - 2) * config.appropriateSize.perAdditional;

        const effectiveSize = Math.min(apartmentSize, appropriateSize);
        const maxHousingCost = effectiveSize * config.maxRatePerSqm;
        const assessableHousingCost = Math.min(monthlyRent, maxHousingCost);
        const reasonableHousingCost = monthlyNetIncome * config.minHousingCostPercent;
        const benefit = Math.max(0, assessableHousingCost - reasonableHousingCost);

        return {
            eligible: benefit > 0,
            amount: Math.round(benefit * 100) / 100,
            assessableHousingCost, reasonableHousingCost, appropriateSize, incomeLimit
        };
    },

    /**
     * Mindesteinkommen für die Wiener Wohnbeihilfe (Richtsatz WMG)
     * Source: https://www.wien.gv.at/wohnen/wohnbeihilfe-haushaltseinkommen-ahs-info
     */
    getViennaWohnbeihilfeMinIncome(params) {
        const mi = this.getWohnbeihilfeConfig('vienna')?.minIncome;
        if (!mi) return 0;
        const ages = params.childrenAges || [];
        const minors = ages.filter(age => age < 18).length;
        const adultChildren = ages.length - minors;
        return mi.applicant
            + ((params.numAdults || 1) > 1 ? mi.partner : 0)
            + minors * mi.minorChild
            + adultChildren * mi.adultChild;
    },

    /**
     * Calculate Wohnunterstützung (Steiermark)
     */
    calculateWohnbeihilfeSteiermark(params) {
        const { householdSize, numAdults, numChildren, monthlyNetIncome, monthlyRent } = params;
        const config = this.getWohnbeihilfeConfig('steiermark');
        if (!config) return { eligible: false, amount: 0, reason: 'Keine Daten für Steiermark', federalState: 'steiermark' };

        const wf = config.weightingFactors;
        const weightedSize = wf.household + (numAdults * wf.adult) + (numChildren * wf.minor);
        const weightedIncome = monthlyNetIncome / weightedSize;

        const effectiveHouseholdSize = Math.min(householdSize, 7);
        const incomeLimit = config.incomeLimits[effectiveHouseholdSize] || config.incomeLimits["7"];

        if (monthlyNetIncome > incomeLimit) {
            return { eligible: false, reason: 'Einkommen über der Grenze', amount: 0, incomeLimit, federalState: 'steiermark' };
        }

        const maxSubsidy = config.maxRentSubsidy[Math.min(householdSize, 5)] || config.maxRentSubsidy["5"];
        const reasonableHousingCost = monthlyNetIncome * config.minHousingCostPercent;
        const assessableRent = Math.min(monthlyRent, maxSubsidy);
        const incomeRatio = monthlyNetIncome / incomeLimit;

        let benefit = Math.max(0, assessableRent - reasonableHousingCost);
        benefit = benefit * (1 - (incomeRatio * 0.5));

        return {
            eligible: benefit > 10,
            amount: Math.round(benefit * 100) / 100,
            maxSubsidy, reasonableHousingCost, incomeLimit, weightedIncome, federalState: 'steiermark'
        };
    },

    /**
     * Calculate Wohnbeihilfe for other federal states (generic)
     */
    calculateWohnbeihilfeGeneric(params, state) {
        const { householdSize, numChildren, monthlyNetIncome, monthlyRent, apartmentSize } = params;

        const stateNames = {
            'upperAustria': 'Oberösterreich', 'lowerAustria': 'Niederösterreich', 'salzburg': 'Salzburg',
            'tyrol': 'Tirol', 'vorarlberg': 'Vorarlberg', 'carinthia': 'Kärnten', 'burgenland': 'Burgenland'
        };

        const config = this.getWohnbeihilfeConfig(state);
        if (!config) {
            return { eligible: false, reason: 'Bundesland nicht unterstützt', amount: 0, federalState: state };
        }

        const effectiveHouseholdSize = Math.min(householdSize, 5);
        let incomeLimit = config.incomeLimits[effectiveHouseholdSize] || config.incomeLimits["5"];

        if (config.childBonus && numChildren > 0) {
            incomeLimit += numChildren * config.childBonus;
        }

        if (monthlyNetIncome > incomeLimit) {
            return { eligible: false, reason: 'Einkommen über der Grenze', amount: 0, incomeLimit, federalState: state, federalStateName: stateNames[state] };
        }

        let appropriateSize;
        if (config.appropriateSize) {
            appropriateSize = (config.appropriateSize["1"] || 50) + (householdSize - 1) * (config.appropriateSize.perAdditional || 10);
        } else {
            appropriateSize = 50 + (householdSize - 1) * 10;
        }

        const effectiveSize = Math.min(apartmentSize, appropriateSize);
        const maxHousingCost = effectiveSize * config.maxRatePerSqm;
        const assessableHousingCost = Math.min(monthlyRent, maxHousingCost);

        let reasonableHousingCost;
        if (config.noContributionBelow && monthlyNetIncome <= config.noContributionBelow) {
            reasonableHousingCost = 0;
        } else {
            reasonableHousingCost = monthlyNetIncome * config.minHousingCostPercent;
        }

        let benefit = Math.max(0, assessableHousingCost - reasonableHousingCost);

        if (config.maxBenefit) benefit = Math.min(benefit, config.maxBenefit);

        const incomeRatio = monthlyNetIncome / incomeLimit;
        if (incomeRatio > 0.5) benefit = benefit * (1 - (incomeRatio - 0.5) * 0.8);

        const minBenefit = config.minBenefit || 10;
        if (benefit < minBenefit) {
            return { eligible: false, reason: 'Berechneter Betrag unter Mindestgrenze', amount: 0, incomeLimit, federalState: state, federalStateName: stateNames[state] };
        }

        return {
            eligible: true,
            amount: Math.round(benefit * 100) / 100,
            assessableHousingCost, reasonableHousingCost, appropriateSize, incomeLimit,
            maxBenefit: config.maxBenefit, federalState: state, federalStateName: stateNames[state]
        };
    },

    /**
     * Mietbeihilfenobergrenze nach WMG-VO 2026 § 2 Abs. 1 (inkl. Grundbetrag Wohnen)
     */
    getMietbeihilfeObergrenze(numAdults, numChildren) {
        const og = this.SOZIALHILFE.mietbeihilfeObergrenze;
        if (!og) return 0;
        const idx = Math.min(numChildren, 10) - 1;
        if (numAdults >= 2) {
            return numChildren > 0 ? og.coupleWithChildren[idx] : og.couple;
        }
        return numChildren > 0 ? og.singleParent[idx] : og.single;
    },

    /**
     * Calculate Sozialhilfe/Mindestsicherung (modelled on Wien, WMG + WMG-VO 2026)
     *
     * Bedarf = Mindeststandards (enthalten bereits 25 % Grundbetrag Wohnen)
     *        + Mietbeihilfe (§ 9 Abs. 3 WMG): min(Restmiete, Obergrenze) − Grundbeträge Wohnen
     * Leistung = max(0, Bedarf − anrechenbares Einkommen)
     *
     * Nicht angerechnet (§ 10 Abs. 6 Z 1 WMG, § 7 Abs. 4 SH-GG): Familienbeihilfe,
     * Kinderabsetzbetrag, Familienbonus Plus, AVAB/AEAB. Deshalb wird hier nur das
     * Erwerbsnetto (laufender Bezug) angerechnet — familyBenefits wird bewusst ignoriert.
     * Wiedereinsteiger-Freibetrag: 35 % des Nettoeinkommens (§ 7 Abs. 6 SH-GG).
     */
    calculateSozialhilfe(params) {
        const { householdSize, numChildren, monthlyNetIncome, wiedereinsteiger, monthlyRent } = params;

        const sh = this.SOZIALHILFE;
        const numAdults = Math.max(1, householdSize - numChildren);

        let maxEntitlement = numAdults === 1 ? sh.single : sh.couple;
        maxEntitlement += numChildren * sh.childSupplement;

        const housingBase = (numAdults === 1 ? (sh.singleHousingBase || 0) : 2 * (sh.couplePerPersonHousingBase || 0))
            + numChildren * (sh.childHousingBase || 0);

        // Mietbeihilfe nach § 9 Abs. 3 WMG (alle Haushaltsmitglieder = Bedarfsgemeinschaft)
        const restmiete = Math.max(0, (monthlyRent || 0) - (params.otherHousingBenefits || 0));
        const obergrenze = this.getMietbeihilfeObergrenze(numAdults, numChildren);
        const mietbeihilfe = obergrenze > 0 ? Math.max(0, Math.min(restmiete, obergrenze) - housingBase) : 0;
        const withHousing = maxEntitlement + mietbeihilfe;

        const freibetragRate = wiedereinsteiger ? (sh.wiedereinsteigerFreibetragRate ?? 0.35) : 0;
        const exemptIncome = monthlyNetIncome * freibetragRate;
        const countableIncome = monthlyNetIncome - exemptIncome;
        const benefit = Math.max(0, withHousing - countableIncome);

        return {
            eligible: benefit > 0,
            amount: Math.round(benefit * 100) / 100,
            maxEntitlement, withHousing, housingBase, mietbeihilfe, mietbeihilfeObergrenze: obergrenze,
            // kept for backward compatibility of the result shape
            housingSupplement: mietbeihilfe,
            existingIncome: countableIncome, wiedereinsteiger, freibetrag: exemptIncome
        };
    },

    /**
     * Calculate childcare costs
     */
    calculateChildcareCosts(params) {
        const { children, federalState } = params;

        if (!children || children.length === 0) {
            return { total: 0, breakdown: [] };
        }

        const costs = this.CHILDCARE_COSTS[federalState];
        if (!costs) return { total: 0, breakdown: [] };

        let total = 0;
        const breakdown = [];

        children.forEach((child, index) => {
            if (child.inChildcare && child.age < 6) {
                const careCost = child.fullDay ? costs.fullDay : costs.halfDay;
                const mealCost = costs.meals;
                const childTotal = careCost + mealCost;

                total += childTotal;
                breakdown.push({ index, age: child.age, fullDay: child.fullDay, careCost, mealCost, total: childTotal });
            }
        });

        return { total: Math.round(total * 100) / 100, breakdown, federalState: costs.name };
    },

    /**
     * Calculate all benefits for a given situation
     */
    calculateAllBenefits(situation) {
        const {
            monthlyGross = 0, monthlyNet, partnerNetIncome = 0, combinedMonthlyNet, annualTax,
            familyStatus, childrenAges, children, partnerIncome = 0, monthlyRent, apartmentSize, federalState
        } = situation;

        const householdNetIncome = combinedMonthlyNet ?? (monthlyNet + partnerNetIncome);
        const numChildren = childrenAges ? childrenAges.length : 0;
        const numAdults = familyStatus === 'married' ? 2 : 1;
        const householdSize = numAdults + numChildren;

        const familienbeihilfe = this.calculateFamilienbeihilfe(childrenAges);
        const avab = this.calculateAlleinverdienerAbsetzbetrag(familyStatus, numChildren, partnerIncome * 12); // Näherung für "Einkünfte" des Partners (Brutto x 12)

        // Familienbonus Plus mindert die Lohnsteuer auf den laufenden Bezug (nach VAB).
        const taxLiability = situation.annualTaxLaufend ?? annualTax ?? 0;
        const familienbonus = this.calculateFamilienbonusPlus(childrenAges, taxLiability, {
            tariffTax: situation.tariffTax ?? taxLiability,
            eligible: avab.eligible && monthlyGross > 0
        });
        // AVAB/AEAB wird bei geringer Steuer im Rahmen der Veranlagung ausbezahlt (§ 33 Abs. 8 EStG)
        const totalTaxCredits = avab.annualCredit + familienbonus.usedBonus;

        let wohnbeihilfe = { eligible: false, amount: 0 };
        if (monthlyRent > 0) {
            const wohnParams = { householdSize, numAdults, numChildren, childrenAges: childrenAges || [], monthlyNetIncome: householdNetIncome, monthlyRent, apartmentSize };

            switch (federalState) {
                case 'vienna': wohnbeihilfe = this.calculateWohnbeihilfeVienna(wohnParams); break;
                case 'steiermark': wohnbeihilfe = this.calculateWohnbeihilfeSteiermark(wohnParams); break;
                default: wohnbeihilfe = this.calculateWohnbeihilfeGeneric(wohnParams, federalState); break;
            }
        }

        let sozialhilfe = this.calculateSozialhilfe({
            householdSize, numChildren, monthlyNetIncome: householdNetIncome,
            wiedereinsteiger: situation.wiedereinsteiger || false,
            monthlyRent: monthlyRent || 0
        });

        // Wien: Wohnbeihilfe und Mindestsicherung schließen einander aus
        // (https://www.wien.gv.at/amtswege/wohnbeihilfe-antrag). Angesetzt wird die
        // für den Haushalt günstigere Leistung.
        if (federalState === 'vienna' && sozialhilfe.amount > 0 && wohnbeihilfe.amount > 0) {
            if (wohnbeihilfe.amount >= sozialhilfe.amount) {
                sozialhilfe = { ...sozialhilfe, eligible: false, amount: 0, excludedBy: 'wohnbeihilfe' };
            } else {
                wohnbeihilfe = { ...wohnbeihilfe, eligible: false, amount: 0, reason: 'Kein Anspruch bei Bezug von Mindestsicherung' };
            }
        }

        const totalMonthlyBenefits = familienbeihilfe.total + wohnbeihilfe.amount + (familienbonus.monthlyKindermehrbetrag || 0) + sozialhilfe.amount;
        const childcareCosts = this.calculateChildcareCosts({ children, federalState });
        const trueNetIncome = householdNetIncome + (totalTaxCredits / 12);
        const totalHouseholdIncome = trueNetIncome + totalMonthlyBenefits - childcareCosts.total;

        // "Was bleibt": Haushaltskasse minus Wohnkosten (Miete/Kredit)
        const disposableIncome = Math.max(0, totalHouseholdIncome - (monthlyRent || 0));

        return {
            familienbeihilfe, avab, familienbonus, wohnbeihilfe, sozialhilfe, childcareCosts,
            totalTaxCredits, totalMonthlyBenefits, totalHouseholdIncome, householdSize,
            disposableIncome, housingCost: monthlyRent || 0, trueNetIncome
        };
    }
};

// Export for use in Node (tests); in the browser the data is fetched by loadData()
if (typeof module !== 'undefined' && module.exports) {
    BenefitsCalculator.setData(require('./data/benefits-data.json'));
    module.exports = BenefitsCalculator;
}
