/**
 * @jest-environment jsdom
 */
import { formatIncomeDeferralDetails } from '../js/report-handler.js';

const translations = {
    choiceIncomesDetailPrefix: 'dont',
    choiceIncomeDeferralAfter: 'au bout de',
    choiceIncomeDeferralFrom: 'à partir de',
    month: 'mois',
    months: 'mois'
};

describe('formatIncomeDeferralDetails', () => {
    test('formats monthly amounts and ignores immediate or invalid incomes', () => {
        const result = formatIncomeDeferralDetails([
            { annualIncome: 12000, deferralMonths: 6 },
            { annualIncome: 6000, deferralMonths: 1 },
            { annualIncome: 12000, deferralMonths: 0 },
            { annualIncome: 0, deferralMonths: 4 },
            { annualIncome: NaN, deferralMonths: 5 },
            null
        ], translations);

        expect(result).toBe('dont 1000.00 € au bout de 6 mois, 500.00 € au bout de 1 mois.');
    });

    test('formats only the start date for a single deferred income', () => {
        expect(formatIncomeDeferralDetails([
            { annualIncome: 12000, deferralMonths: 6 }
        ], translations)).toBe('à partir de 6 mois');

        expect(formatIncomeDeferralDetails([
            { annualIncome: 12000, deferralMonths: 6 },
            { annualIncome: 0, deferralMonths: 0 }
        ], translations)).toBe('à partir de 6 mois');

        expect(formatIncomeDeferralDetails([
            { annualIncome: 12000, deferralMonths: 1 }
        ], {
            ...translations,
            choiceIncomeDeferralFrom: 'from',
            month: 'month',
            months: 'months'
        })).toBe('from 1 month');

        expect(formatIncomeDeferralDetails([
            { annualIncome: 12000, deferralMonths: 6 }
        ], {})).toBe('à partir de 6 mois');
    });

    test('keeps the amount prefix when several incomes exist but only one is deferred', () => {
        expect(formatIncomeDeferralDetails([
            { annualIncome: 12000, deferralMonths: 6 },
            { annualIncome: 6000, deferralMonths: 0 }
        ], translations)).toBe('dont 1000.00 € au bout de 6 mois.');
    });

    test('returns no detail without deferred income and accepts legacy text', () => {
        expect(formatIncomeDeferralDetails([{ annualIncome: 12000, deferralMonths: 0 }], translations)).toBe('');
        expect(formatIncomeDeferralDetails(null, translations)).toBe('');
        expect(formatIncomeDeferralDetails('texte existant', translations)).toBe('texte existant');
    });
});
