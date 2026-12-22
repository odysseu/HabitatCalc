/**
 * @jest-environment jsdom
 */
import {
    calculateCumulativePurchaseCosts,
    findPivotPoint,
    calculatePurchaseLosses,
    findPivotYear
} from '../js/form-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('No-resale option (buyer chooses not to sell the property)', () => {
    beforeAll(() => {
        const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
        document.body.innerHTML = html;
    });

    const baseParams = {
        price: 300000,
        notaryRate: 0.08,
        agencyCommissionRate: 0,
        fileFees: 0,
        contribution: 0,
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
        baseMonthlyRent: 1000,
        annualRentRate: 0.01,
        monthlyRentingPropertyTax: 0,
        rentingPropertyTaxRate: 0,
        maxDurationYears: 30
    };

    describe('calculateCumulativePurchaseCosts', () => {
        test('by default (noResale absent) the resale value is deducted', () => {
            const monthIndex = 120; // 10 years
            const withResale = calculateCumulativePurchaseCosts(baseParams, monthIndex);
            const expectedPropertyValue = 300000 * Math.pow(1 + 0.02 / 12, monthIndex);
            const withoutResaleDeduction = calculateCumulativePurchaseCosts(baseParams, monthIndex) + expectedPropertyValue;
            // recompute manually: noResale=true must add back exactly the property value
            const noResale = calculateCumulativePurchaseCosts({ ...baseParams, noResale: true }, monthIndex);
            expect(noResale).toBeCloseTo(withoutResaleDeduction, 6);
            expect(noResale).toBeGreaterThan(withResale);
            expect(withResale).toBeCloseTo(noResale - expectedPropertyValue, 6);
        });

        test('noResale: true removes exactly the appreciated property value from the cost', () => {
            const monthIndex = 24;
            const withResale = calculateCumulativePurchaseCosts(baseParams, monthIndex);
            const noResale = calculateCumulativePurchaseCosts({ ...baseParams, noResale: true }, monthIndex);
            const propertyValue = 300000 * Math.pow(1 + 0.02 / 12, monthIndex);
            expect(noResale - withResale).toBeCloseTo(propertyValue, 6);
        });

        test('noResale: false behaves like the default', () => {
            const monthIndex = 36;
            expect(calculateCumulativePurchaseCosts({ ...baseParams, noResale: false }, monthIndex))
                .toBeCloseTo(calculateCumulativePurchaseCosts(baseParams, monthIndex), 10);
        });

        test('additional incomes are still deducted in the buy scenario when noResale is set', () => {
            const monthIndex = 12;
            const withIncomes = calculateCumulativePurchaseCosts({ ...baseParams, noResale: true, annualIncomes: 12000 }, monthIndex);
            const withoutIncomes = calculateCumulativePurchaseCosts({ ...baseParams, noResale: true, annualIncomes: 0 }, monthIndex);
            expect(withoutIncomes - withIncomes).toBeCloseTo(12000, 6); // one year of annual incomes
        });
    });

    describe('findPivotPoint', () => {
        test('noResale: true yields a cumulative purchase cost always >= the default one', () => {
            for (let m = 0; m <= 120; m += 12) {
                const withResale = calculateCumulativePurchaseCosts(baseParams, m);
                const noResale = calculateCumulativePurchaseCosts({ ...baseParams, noResale: true }, m);
                expect(noResale).toBeGreaterThanOrEqual(withResale);
            }
            const pivotDefault = findPivotPoint(baseParams);
            const pivotNoResale = findPivotPoint({ ...baseParams, noResale: true });
            // without the resale deduction, buying becomes advantageous no earlier than with it
            expect(pivotNoResale.totalMonths).toBeGreaterThanOrEqual(pivotDefault.totalMonths);
        });
    });

    describe('legacy annual functions', () => {
        test('calculatePurchaseLosses with noResale=true gives higher losses than default', () => {
            const args = [300000, 24000, 9000, 60000, 1160.46, 1000, 500, 0.02, 20, 20, 4000, 1500, 1000, 0];
            const withResale = calculatePurchaseLosses(...args);
            const noResale = calculatePurchaseLosses(...args, true);
            expect(noResale.length).toBe(withResale.length);
            for (let i = 0; i < noResale.length; i++) {
                expect(noResale[i]).toBeGreaterThanOrEqual(withResale[i]);
            }
            // for the last year the difference equals the appreciated resale value (rounded)
            const lastYear = noResale.length - 1;
            const resaleAtLastYear = 300000 * Math.pow(1.02, lastYear + 1);
            expect(noResale[lastYear] - withResale[lastYear]).toBeCloseTo(Math.round(resaleAtLastYear), -1);
        });

        test('findPivotYear accepts noResale as an optional trailing parameter', () => {
            const args = [300000, 24000, 9000, 0, 1160.46, 1000, 500, 300, 0.02, 30, 20, 1000, 0.01, 4000, 1500, 1000, 0, 0.01];
            const defaultPivot = findPivotYear(...args);
            const noResalePivot = findPivotYear(...args, true);
            // incomes only apply to the buy scenario: crossing at year 6 -> pivot 5
            expect(defaultPivot).toBe(5);
            // without the resale deduction, buying becomes advantageous no earlier
            expect(noResalePivot).toBeGreaterThanOrEqual(defaultPivot);
        });
    });
});
