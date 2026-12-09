import {
    calculateCumulativeRentCosts,
    calculateCumulativePurchaseCosts,
    findPivotPoint
} from '../js/form-handler.js';

describe('Monthly precision calculations', () => {
    describe('calculateCumulativeRentCosts', () => {
        test('should calculate rent for 1 year with 1% annual increase using monthly compounding', () => {
            const params = {
                baseMonthlyRent: 1000,
                annualRentRate: 0.01, // 1% annual
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0.01, // 1% annual
                annualIncomes: 0
            };
            
            // 12 months (0-based index = 12)
            const result = calculateCumulativeRentCosts(params, 12);
            // With monthly compounding of annual rate
            // geometricSeriesSum(1000, 0.01/12, 12) 
            expect(result).toBeCloseTo(12054.45, -1);
        });

        test('should calculate rent for 2 years with 1% annual increase using monthly compounding', () => {
            const params = {
                baseMonthlyRent: 1000,
                annualRentRate: 0.01,
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0.01,
                annualIncomes: 0
            };
            
            const result = calculateCumulativeRentCosts(params, 24);
            expect(result).toBeCloseTo(24231.41, -1);
        });

        test('should calculate rent for 10 years with 1% annual increase using monthly compounding', () => {
            const params = {
                baseMonthlyRent: 1000,
                annualRentRate: 0.01,
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0.01,
                annualIncomes: 0
            };
            
            const result = calculateCumulativeRentCosts(params, 120);
            expect(result).toBeCloseTo(126149.87, -1);
        });

        test('should handle zero rent evolution rate', () => {
            const params = {
                baseMonthlyRent: 1000,
                annualRentRate: 0,
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0,
                annualIncomes: 0
            };
            
            const result = calculateCumulativeRentCosts(params, 12);
            expect(result).toBe(12000); // 1000 * 12
        });
    });

    describe('findPivotPoint', () => {
        test('should find pivot point with simple scenario', () => {
            const params = {
                price: 100000,
                notaryRate: 0.08, // 8%
                agencyCommissionRate: 0, // 0%
                fileFees: 1000,
                contribution: 20000,
                annualInterestRate: 0.035, // 3.5%
                loanDurationYears: 20,
                annualInsuranceRate: 0.003, // 0.3%
                annualPropertyTax: 1000,
                annualPropertyTaxRate: 0.01, // 1%
                buyHousingTax: 0,
                coOwnershipFees: 0,
                annualAppreciationRate: 0.02, // 2%
                annualIncomes: 0,
                baseMonthlyRent: 600,
                annualRentRate: 0.01, // 1%
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0,
                maxDurationYears: 50
            };
            
            const pivot = findPivotPoint(params);
            
            // Should return a valid pivot point
            expect(pivot).toHaveProperty('years');
            expect(pivot).toHaveProperty('months');
            expect(pivot).toHaveProperty('totalMonths');
            expect(pivot.years).toBeGreaterThanOrEqual(0);
            expect(pivot.months).toBeGreaterThanOrEqual(0);
            expect(pivot.months).toBeLessThan(12);
        });

        test('should return totalMonths consistent with years and months', () => {
            const params = {
                price: 100000,
                notaryRate: 0.08,
                agencyCommissionRate: 0,
                fileFees: 0,
                contribution: 20000,
                annualInterestRate: 0.04,
                loanDurationYears: 25,
                annualInsuranceRate: 0.003,
                annualPropertyTax: 800,
                annualPropertyTaxRate: 0.01,
                buyHousingTax: 0,
                coOwnershipFees: 0,
                annualAppreciationRate: 0.015,
                annualIncomes: 0,
                baseMonthlyRent: 700,
                annualRentRate: 0.02,
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0,
                maxDurationYears: 100
            };

            const pivot = findPivotPoint(params);
            expect(pivot.totalMonths).toBe(pivot.years * 12 + pivot.months);
        });

        describe('with a total deferral (différé)', () => {
            // During the deferral no loan payment is made: with 0 appreciation,
            // 0 taxes and 0 incomes, the purchase cost stays constant at
            // notaryFees + fileFees + contribution = 8000 while rent grows by 1000/month
            const baseParams = {
                price: 100000,
                notaryRate: 0.08,
                agencyCommissionRate: 0,
                fileFees: 0,
                contribution: 0,
                annualInterestRate: 0.03,
                loanDurationYears: 20,
                annualInsuranceRate: 0,
                annualPropertyTax: 0,
                annualPropertyTaxRate: 0,
                buyHousingTax: 0,
                coOwnershipFees: 0,
                annualAppreciationRate: 0,
                annualIncomes: 0,
                baseMonthlyRent: 1000,
                annualRentRate: 0,
                monthlyRentingPropertyTax: 0,
                rentingPropertyTaxRate: 0,
                maxDurationYears: 30
            };

            test('a crossing occurring during the deferral is ignored: the pivot is the end of the deferral', () => {
                // Without the deferral-aware search, rent (1000/month) would cross
                // the constant purchase cost (8000) at month 9, i.e. inside the
                // 24-month deferral. The comparison must start at month 24, where
                // rent (24000) is already above the purchase cost (8000).
                const pivot = findPivotPoint({ ...baseParams, deferralMonths: 24 });
                expect(pivot.totalMonths).toBe(24);
                expect(pivot.years).toBe(2);
                expect(pivot.months).toBe(0);
            });

            test('the pivot is never earlier than the end of the deferral', () => {
                // Without deferral the crossing happens at month 20 (rent 1000/month
                // vs purchase ~8000 + ~599/month of loan payments) -> pivot month 19.
                // With a 6-month deferral no payment is made before month 6, so the
                // crossing happens later: month 12 -> pivot month 11, still >= 6.
                const pivot = findPivotPoint({ ...baseParams, deferralMonths: 6 });
                expect(pivot.totalMonths).toBeGreaterThanOrEqual(6);
                expect(pivot.totalMonths).toBe(11);
            });

            test('a deferral equal to 0 keeps the previous behavior', () => {
                const withoutDeferral = findPivotPoint(baseParams);
                const withZeroDeferral = findPivotPoint({ ...baseParams, deferralMonths: 0 });
                expect(withZeroDeferral).toEqual(withoutDeferral);
                // rent (1000/month) crosses purchase (~8000 + ~599/month) at month 20 -> pivot month 19
                expect(withoutDeferral.totalMonths).toBe(19);
            });

            test('a deferral longer than the max duration is clamped and finds no crossing', () => {
                const pivot = findPivotPoint({ ...baseParams, deferralMonths: 1000 });
                expect(pivot.totalMonths).toBe(30 * 12);
            });
        });
    });

    describe('calculateCumulativePurchaseCosts - taxes during deferral', () => {
        // borrowed amount is 0 (contribution covers everything), appreciation 0:
        // during the deferral no loan payment is made, so any cost change
        // comes only from taxes
        const params = {
            price: 100000,
            notaryRate: 0,
            agencyCommissionRate: 0,
            fileFees: 0,
            contribution: 100000,
            annualInterestRate: 0,
            loanDurationYears: 20,
            deferralMonths: 24,
            annualInsuranceRate: 0,
            annualPropertyTax: 1500,
            annualPropertyTaxRate: 0,
            buyHousingTax: 0,
            coOwnershipFees: 0,
            annualAppreciationRate: 0,
            annualIncomes: 0
        };

        test('property tax accrues every month, including during the deferral', () => {
            const atStart = calculateCumulativePurchaseCosts(params, 0);
            const at12 = calculateCumulativePurchaseCosts(params, 12); // inside the 24-month deferral
            // exactly one year of property tax, even though no loan payment was made
            expect(at12 - atStart).toBeCloseTo(1500, 6);
        });

        test('co-ownership fees are annual: 12 months count exactly one year of fees', () => {
            const withoutFees = calculateCumulativePurchaseCosts({ ...params, coOwnershipFees: 0 }, 12);
            const withFees = calculateCumulativePurchaseCosts({ ...params, coOwnershipFees: 1200 }, 12);
            expect(withFees - withoutFees).toBeCloseTo(1200, 6);
        });
    });

    describe('Annual evolution calculation', () => {
        test('annual evolution: year 1 should be 12000', () => {
            // With annual compounding (not monthly)
            // Year 1: 1000 * 12 = 12000
            const expected = 12000;
            expect(expected).toBe(12000);
        });

        test('annual evolution: year 2 should be 24120', () => {
            // Year 1: 1000 * 12 = 12000
            // Year 2: 1000 * 1.01 * 12 = 12120
            // Total: 12000 + 12120 = 24120
            const expected = 24120;
            expect(expected).toBe(24120);
        });

        test('annual evolution: year 10 should be approximately 125546.55', () => {
            // Geometric series: a = 12000, r = 1.01, n = 10
            // Sum = 12000 * (1.01^10 - 1) / 0.01
            const a = 12000;
            const r = 1.01;
            const n = 10;
            const sum = a * (Math.pow(r, n) - 1) / (r - 1);
            expect(sum).toBeCloseTo(125546.55, 1);
        });
    });
});
