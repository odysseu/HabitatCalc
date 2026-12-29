import {
    calculateCumulativePurchaseCosts,
    calculateMonthlyPaymentBreakdown,
    calculateOutstandingLoanBalance
} from '../js/form-handler.js';

describe('Loan repayment on resale', () => {
    const baseParams = {
        price: 120000,
        notaryRate: 0,
        agencyCommissionRate: 0,
        fileFees: 0,
        contribution: 0,
        annualInterestRate: 0,
        loanDurationYears: 10,
        deferralMonths: 0,
        annualInsuranceRate: 0,
        annualPropertyTax: 0,
        annualPropertyTaxRate: 0,
        buyHousingTax: 0,
        coOwnershipFees: 0,
        annualAppreciationRate: 0,
        annualIncomes: 0
    };

    test('calculates the outstanding balance at inception, during repayment, and at loan end', () => {
        expect(calculateOutstandingLoanBalance(120000, 0, 10, 0)).toBe(120000);
        expect(calculateOutstandingLoanBalance(120000, 0, 10, 24)).toBe(96000);
        expect(calculateOutstandingLoanBalance(120000, 0, 10, 120)).toBe(0);
        expect(calculateOutstandingLoanBalance(120000, 0, 10, 240)).toBe(0);
    });

    test('includes capitalized interest when the resale happens during a deferral', () => {
        const balance = calculateOutstandingLoanBalance(100000, 0.12, 10, 6, 12);
        expect(balance).toBeCloseTo(100000 * Math.pow(1.01, 6), 6);
    });

    test('uses the post-deferral amortization schedule after the deferral', () => {
        const elapsedMonths = 18;
        const expected = calculateMonthlyPaymentBreakdown(
            100000, 0.12, 10, 0, elapsedMonths - 1, 12
        ).remainingBalance;
        expect(calculateOutstandingLoanBalance(100000, 0.12, 10, elapsedMonths, 12))
            .toBeCloseTo(expected, 6);
    });

    test('does not count principal twice when the loan is repaid at resale', () => {
        const monthIndex = 24;
        const withoutRepayment = calculateCumulativePurchaseCosts(baseParams, monthIndex);
        const withRepayment = calculateCumulativePurchaseCosts(
            { ...baseParams, repayLoanOnResale: true }, monthIndex
        );

        // Zero-interest loan: 24000 of principal has been paid, and the
        // outstanding balance has decreased by the same amount. With no fees,
        // interest, appreciation, taxes, or income, the net cost is therefore 0.
        expect(withRepayment).toBeCloseTo(0, 6);
        expect(withRepayment).toBeCloseTo(withoutRepayment - 24000, 6);
        expect(calculateCumulativePurchaseCosts(
            { ...baseParams, repayLoanOnResale: false }, monthIndex
        )).toBeCloseTo(withoutRepayment, 6);
    });

    test.each([0, 60000])(
        'leaves only acquisition fees after an immediate resale with repayment (contribution %i)',
        (contribution) => {
            const params = {
                ...baseParams,
                price: 300000,
                notaryRate: 0.08,
                agencyCommissionRate: 0.03,
                fileFees: 1000,
                workCost: 5000,
                contribution,
                annualInterestRate: 0.04,
                repayLoanOnResale: true
            };
            const expectedFees = 300000 * 0.08 + 300000 * 0.03 + 1000 + 5000;
            expect(calculateCumulativePurchaseCosts(params, 0)).toBeCloseTo(expectedFees, 6);
        }
    );

    test('uses the deferred outstanding balance in the cumulative purchase cost', () => {
        const params = {
            ...baseParams,
            price: 100000,
            annualInterestRate: 0.12,
            deferralMonths: 12,
            repayLoanOnResale: true
        };
        const monthIndex = 6;
        const withoutRepayment = calculateCumulativePurchaseCosts(
            { ...params, repayLoanOnResale: false }, monthIndex
        );
        const withRepayment = calculateCumulativePurchaseCosts(params, monthIndex);
        const expectedBalance = 100000 * Math.pow(1.01, monthIndex);
        const expectedCapitalizedInterest = expectedBalance - 100000;
        expect(withoutRepayment).toBeCloseTo(0, 6);
        expect(withRepayment).toBeCloseTo(expectedCapitalizedInterest, 6);
    });

    test('ignores the repayment choice when the property is not resold', () => {
        const params = { ...baseParams, noResale: true };
        const monthIndex = 24;
        expect(calculateCumulativePurchaseCosts(
            { ...params, repayLoanOnResale: true }, monthIndex
        )).toBeCloseTo(calculateCumulativePurchaseCosts(params, monthIndex), 6);
    });

    test('does not count repaid principal as a cost after the loan is fully repaid', () => {
        const monthIndex = 120;
        expect(calculateOutstandingLoanBalance(120000, 0, 10, monthIndex)).toBe(0);
        expect(calculateCumulativePurchaseCosts(
            { ...baseParams, repayLoanOnResale: true }, monthIndex
        )).toBeCloseTo(0, 6);
    });
});
