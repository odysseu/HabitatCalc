/**
 * @jest-environment jsdom
 */
import {
    calculateBorrowedAmount,
    calculateMonthlyPaymentBreakdown,
    calculateCumulativePurchaseCosts,
    getFormValues
} from '../js/form-handler.js';
import { calculatePurchaseTotals, getReportFormValues } from '../js/report-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('workCost (renovation works) parameter', () => {
    beforeAll(() => {
        const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
        document.body.innerHTML = html;
    });

    describe('calculateBorrowedAmount', () => {
        test('work cost is financed by the loan and increases the borrowed amount', () => {
            const base = calculateBorrowedAmount(300000, 0.08, 0, 0, 60000);
            const withWorks = calculateBorrowedAmount(300000, 0.08, 0, 0, 60000, 50000);
            expect(withWorks.borrowedAmount).toBe(base.borrowedAmount + 50000);
        });

        test('defaults to 0 when workCost is omitted (backward compatibility)', () => {
            const { borrowedAmount } = calculateBorrowedAmount(300000, 0.08, 0, 1000, 60000);
            expect(borrowedAmount).toBe(300000 + 24000 + 1000 - 60000);
        });
    });

    describe('calculatePurchaseTotals', () => {
        test('work cost is added to the purchase total and the borrowed amount', () => {
            const result = calculatePurchaseTotals(300000, 0.08, 0, 1000, 60000, 20000);
            expect(result.purchaseTotal).toBe(300000 + 24000 + 1000 + 20000);
            expect(result.borrowedAmount).toBe(300000 + 24000 + 1000 + 20000 - 60000);
        });

        test('defaults to 0 when workCost is omitted', () => {
            const result = calculatePurchaseTotals(300000, 0.08, 0, 1000, 60000);
            expect(result.purchaseTotal).toBe(300000 + 24000 + 1000);
        });
    });

    describe('calculateCumulativePurchaseCosts', () => {
        const baseParams = {
            price: 100000,
            notaryRate: 0.08,
            agencyCommissionRate: 0,
            fileFees: 1000,
            contribution: 20000,
            annualInterestRate: 0.03,
            loanDurationYears: 20,
            annualInsuranceRate: 0,
            annualPropertyTax: 1000,
            annualPropertyTaxRate: 0,
            buyHousingTax: 0,
            coOwnershipFees: 0,
            annualAppreciationRate: 0.02,
            annualIncomes: 0
        };

        test('work cost increases the initial cost of the purchase', () => {
            const withoutWorks = calculateCumulativePurchaseCosts(baseParams, 0);
            const withWorks = calculateCumulativePurchaseCosts({ ...baseParams, workCost: 30000 }, 0);
            expect(withWorks - withoutWorks).toBeCloseTo(30000, 6);
        });

        test('defaults to 0 when workCost is omitted', () => {
            const implicit = calculateCumulativePurchaseCosts(baseParams, 12);
            const explicit = calculateCumulativePurchaseCosts({ ...baseParams, workCost: 0 }, 12);
            expect(implicit).toBeCloseTo(explicit, 10);
        });
    });

    describe('form values', () => {
        test('getFormValues reads workCost and deferralMonths from the form', () => {
            document.getElementById('workCost').value = '15000';
            document.getElementById('deferralMonths').value = '12';
            const values = getFormValues();
            expect(values.workCost).toBe(15000);
            expect(values.deferralMonths).toBe(12);
        });

        test('getReportFormValues reads workCost and deferralMonths from the form', () => {
            document.getElementById('workCost').value = '25000';
            document.getElementById('deferralMonths').value = '6';
            const values = getReportFormValues();
            expect(values.workCost).toBe(25000);
            expect(values.deferralMonths).toBe(6);
        });

        test('default values in index.html are 0', () => {
            const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
            document.body.innerHTML = html;
            expect(document.getElementById('workCost').value).toBe('0');
            expect(document.getElementById('deferralMonths').value).toBe('0');
        });
    });
});

describe('deferralMonths (repayment deferral) parameter', () => {
    describe('calculateMonthlyPaymentBreakdown', () => {
        const borrowedAmount = 100000;
        const annualInterestRate = 0.036; // 3.6% -> 0.3% monthly
        const loanDurationYears = 10;
        const annualInsuranceRate = 0;

        test('during the deferral period no payment is made and interest is capitalized', () => {
            const deferral = 6;
            for (let m = 0; m < deferral; m++) {
                const breakdown = calculateMonthlyPaymentBreakdown(
                    borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, m, deferral
                );
                expect(breakdown.total).toBe(0);
                expect(breakdown.principal).toBe(0);
                expect(breakdown.interest).toBe(0);
                // Balance grows with compound interest
                expect(breakdown.remainingBalance).toBeCloseTo(
                    borrowedAmount * Math.pow(1 + annualInterestRate / 12, m + 1), 6
                );
            }
        });

        test('after the deferral, payments resume with a recalculated monthly payment', () => {
            const deferral = 6;
            const totalMonths = loanDurationYears * 12;
            const effectiveMonths = totalMonths - deferral;
            const capitalized = borrowedAmount * Math.pow(1 + annualInterestRate / 12, deferral);
            const monthlyRate = annualInterestRate / 12;
            const expectedPayment = (capitalized * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -effectiveMonths));

            const first = calculateMonthlyPaymentBreakdown(
                borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, deferral, deferral
            );
            expect(first.total).toBeCloseTo(expectedPayment, 6);
            expect(first.principal).toBeGreaterThan(0);
        });

        test('the loan is fully repaid at the end of the total duration', () => {
            const deferral = 12;
            const totalMonths = loanDurationYears * 12;
            const last = calculateMonthlyPaymentBreakdown(
                borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, totalMonths - 1, deferral
            );
            expect(last.remainingBalance).toBeCloseTo(0, 4);
        });

        test('defaults to 0 when deferralMonths is omitted (backward compatibility)', () => {
            const implicit = calculateMonthlyPaymentBreakdown(
                borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, 3
            );
            const explicit = calculateMonthlyPaymentBreakdown(
                borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, 3, 0
            );
            expect(implicit).toEqual(explicit);
        });

        test('a deferral equal to the loan duration results in no payments at all', () => {
            const totalMonths = loanDurationYears * 12;
            const breakdown = calculateMonthlyPaymentBreakdown(
                borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, totalMonths - 1, totalMonths
            );
            expect(breakdown.total).toBe(0);
        });
    });

    describe('calculateCumulativePurchaseCosts with deferral', () => {
        const baseParams = {
            price: 100000,
            notaryRate: 0.08,
            agencyCommissionRate: 0,
            fileFees: 1000,
            contribution: 20000,
            annualInterestRate: 0.03,
            loanDurationYears: 20,
            annualInsuranceRate: 0,
            annualPropertyTax: 0,
            annualPropertyTaxRate: 0,
            buyHousingTax: 0,
            coOwnershipFees: 0,
            annualAppreciationRate: 0,
            annualIncomes: 0
        };

        test('no loan payment is counted during the deferral months', () => {
            const deferral = 12;
            const params = { ...baseParams, deferralMonths: deferral };
            // Cumulative cost at month 0 (start) vs during deferral: only initial costs + appreciation change
            const atStart = calculateCumulativePurchaseCosts(params, 0);
            const duringDeferral = calculateCumulativePurchaseCosts(params, 6);
            // With 0 appreciation and 0 taxes, the cost must not change during the deferral
            expect(duringDeferral - atStart).toBeCloseTo(0, 6);
        });

        test('a deferral increases the total cost of the loan (capitalized interest)', () => {
            const noDeferral = calculateCumulativePurchaseCosts(baseParams, 240);
            const withDeferral = calculateCumulativePurchaseCosts({ ...baseParams, deferralMonths: 12 }, 240);
            expect(withDeferral).toBeGreaterThan(noDeferral);
        });

        test('defaults to 0 when deferralMonths is omitted', () => {
            const implicit = calculateCumulativePurchaseCosts(baseParams, 24);
            const explicit = calculateCumulativePurchaseCosts({ ...baseParams, deferralMonths: 0 }, 24);
            expect(implicit).toBeCloseTo(explicit, 10);
        });
    });
});
