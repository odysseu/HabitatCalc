/**
 * @jest-environment jsdom
 */
import { findPivotPointAdaptive, MAX_PIVOT_HORIZON_YEARS } from '../js/report-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Default form values (mirrors index.html defaults)
const defaultParams = {
    price: 300000,
    notaryRate: 0.08,
    agencyCommissionRate: 0,
    fileFees: 0,
    contribution: 0,
    workCost: 0,
    annualInterestRate: 0.01,
    loanDurationYears: 20,
    deferralMonths: 0,
    annualInsuranceRate: 0,
    annualPropertyTax: 1000,
    annualPropertyTaxRate: 0,
    buyHousingTax: 0,
    coOwnershipFees: 0,
    annualAppreciationRate: 0.02,
    annualIncomes: 0,
    noResale: false,
    baseMonthlyRent: 1000,
    annualRentRate: 0.01,
    monthlyRentingPropertyTax: 0,
    rentingPropertyTaxRate: 0.01,
    maxDurationYears: 30
};

describe('findPivotPointAdaptive', () => {
    beforeAll(() => {
        const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
        document.body.innerHTML = html;
    });

    test('with resale (default) the crossing is within the base horizon: no extension needed', () => {
        const pivot = findPivotPointAdaptive(defaultParams);
        expect(pivot.totalMonths).toBeLessThan(30 * 12);
        expect(pivot.totalMonths).toBe(208); // ~17 years 4 months with default values
    });

    test('without resale (buyer keeps the property) the crossing is found beyond 30 years', () => {
        const pivot = findPivotPointAdaptive({ ...defaultParams, noResale: true });
        // the real crossing is much later than the 30-year base horizon (~47 years)
        expect(pivot.totalMonths).toBeGreaterThan(30 * 12);
        expect(pivot.totalMonths).toBeLessThanOrEqual(MAX_PIVOT_HORIZON_YEARS * 12);
        expect(pivot.years).toBe(47);
        expect(pivot.months).toBe(5);
    });

    test('when no crossing ever exists, the search stops at the horizon cap', () => {
        // tiny flat rent and no resale: after the loan ends the purchase cost grows
        // with the property tax (83 €/month) faster than rent (50 €/month), so the
        // crossing never happens and the search must stop at the cap
        const pivot = findPivotPointAdaptive({ ...defaultParams, noResale: true, annualRentRate: 0, baseMonthlyRent: 50 });
        expect(pivot.totalMonths).toBe(MAX_PIVOT_HORIZON_YEARS * 12);
    });

    test('the base horizon is respected when a crossing exists inside it', () => {
        const params = { ...defaultParams, maxDurationYears: 50, baseMonthlyRent: 1500 };
        const pivot = findPivotPointAdaptive(params);
        expect(pivot.totalMonths).toBeLessThan(50 * 12);
    });
});
