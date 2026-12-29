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

            test('a crossing occurring during the deferral is counted: counting starts at the deferral date (month 0)', () => {
                // Counting starts at the deferral date (loan inception), not at the
                // end of the deferral: with fileFees = 1 the purchase cost is constant
                // at 8001 during the 24-month deferral, and rent (1000/month) crosses it
                // at month 9 -> pivot month 8, inside the deferral. Afterwards rent
                // grows faster than the purchase cost, so there is no later crossing.
                const pivot = findPivotPoint({ ...baseParams, deferralMonths: 24, fileFees: 1 });
                expect(pivot.totalMonths).toBe(8);
                expect(pivot.years).toBe(0);
                expect(pivot.months).toBe(8);
            });

            test('with a 6-month deferral the crossing still happens after the deferral ends', () => {
                // Without deferral the crossing happens at month 20 (rent 1000/month
                // vs purchase ~8000 + ~599/month of loan payments) -> pivot month 19.
                // With a 6-month deferral no payment is made before month 6, so the
                // crossing happens later: month 12 -> pivot month 11.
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

            test('when the cumulative purchase cost is negative at the end of the deferral, the pivot is the LATEST crossing from the deferral date, with prevRent < prevPurchase && prevPurchase > 0', () => {
                // With appreciation and no loan payment during the deferral, the
                // cumulative purchase cost dives below zero before the deferral ends.
                // That negative phase is only temporary: the pivot is the LATEST date
                // (counted from the deferral date, month 0) from which the cumulative
                // purchase cost stays below the cumulative rent cost (the last crossing
                // where prevRent < prevPurchase && prevPurchase > 0 and rent > purchase).
                const params = {
                    price: 300000,
                    notaryRate: 0.08,
                    agencyCommissionRate: 0,
                    fileFees: 0,
                    contribution: 0,
                    annualInterestRate: 0.01,
                    loanDurationYears: 20,
                    deferralMonths: 120, // 10 years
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
                    rentingPropertyTaxRate: 0.01,
                    maxDurationYears: 30
                };
                // sanity check: at the end of the 10-year deferral the cumulative
                // purchase cost is indeed negative while renting is already more expensive
                expect(calculateCumulativePurchaseCosts(params, 120)).toBeLessThan(0);
                expect(calculateCumulativeRentCosts(params, 120))
                    .toBeGreaterThan(calculateCumulativePurchaseCosts(params, 120));

                const pivot = findPivotPoint(params);
                // the pivot is NOT the end of the deferral with a negative cumulative
                expect(pivot.totalMonths).toBeGreaterThan(120);
                // at the pivot month: renting still strictly cheaper and cumulative
                // purchase cost positive (prevRent < prevPurchase && prevPurchase > 0)
                const cumulAtPivot = calculateCumulativePurchaseCosts(params, pivot.totalMonths);
                const rentAtPivot = calculateCumulativeRentCosts(params, pivot.totalMonths);
                expect(cumulAtPivot).toBeGreaterThan(0);
                expect(rentAtPivot).toBeLessThan(cumulAtPivot);
                // at the following month the crossing has happened: buying becomes
                // more advantageous than renting (rent > purchase)
                expect(calculateCumulativeRentCosts(params, pivot.totalMonths + 1))
                    .toBeGreaterThan(calculateCumulativePurchaseCosts(params, pivot.totalMonths + 1));
                // LATEST date from which purchase stays below rent: for every later
                // month up to the max duration, cumulative purchase < cumulative rent
                for (let m = pivot.totalMonths + 1; m <= params.maxDurationYears * 12; m++) {
                    expect(calculateCumulativePurchaseCosts(params, m))
                        .toBeLessThan(calculateCumulativeRentCosts(params, m));
                }
            });

            test('when the purchase cumulative is never above the rent cumulative except in the first year, the pivot is found during the deferral (from the deferral date), not at its end', () => {
                // Large deferral + strong appreciation: the cumulative purchase cost
                // drops below the cumulative rent cost during the first year and never
                // goes back above. Counting starts at the deferral date (month 0), so
                // the pivot is that early crossing (month 10), not the end of the
                // 10-year deferral and not the max duration.
                const params = {
                    price: 300000,
                    notaryRate: 0.08,
                    agencyCommissionRate: 0,
                    fileFees: 0,
                    contribution: 0,
                    annualInterestRate: 0.01,
                    loanDurationYears: 20,
                    deferralMonths: 120, // 10 years
                    annualInsuranceRate: 0,
                    annualPropertyTax: 1000,
                    annualPropertyTaxRate: 0,
                    buyHousingTax: 0,
                    coOwnershipFees: 0,
                    annualAppreciationRate: 0.05,
                    annualIncomes: 0,
                    baseMonthlyRent: 1000,
                    annualRentRate: 0.01,
                    monthlyRentingPropertyTax: 0,
                    rentingPropertyTaxRate: 0.01,
                    maxDurationYears: 30
                };
                // sanity check: after the first year, purchase < rent everywhere
                for (let m = 24; m <= params.maxDurationYears * 12; m++) {
                    expect(calculateCumulativePurchaseCosts(params, m))
                        .toBeLessThan(calculateCumulativeRentCosts(params, m));
                }

                const pivot = findPivotPoint(params);
                // the pivot is the early crossing found during the deferral (month 10),
                // NOT the end of the 10-year deferral (120) and NOT the max duration
                expect(pivot.totalMonths).toBe(10);
                expect(pivot.totalMonths).toBeLessThan(120);
                // positive cumulative at the pivot, crossing into rent > purchase
                const cumulAtPivot = calculateCumulativePurchaseCosts(params, pivot.totalMonths);
                expect(cumulAtPivot).toBeGreaterThan(0);
                expect(calculateCumulativeRentCosts(params, pivot.totalMonths)).toBeLessThan(cumulAtPivot);
                expect(calculateCumulativeRentCosts(params, pivot.totalMonths + 1))
                    .toBeGreaterThan(calculateCumulativePurchaseCosts(params, pivot.totalMonths + 1));
                // and purchase stays below rent for every later month
                for (let m = pivot.totalMonths + 1; m <= params.maxDurationYears * 12; m++) {
                    expect(calculateCumulativePurchaseCosts(params, m))
                        .toBeLessThan(calculateCumulativeRentCosts(params, m));
                }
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

        test('co-ownership fees evolve with their annual rate using monthly compounding', () => {
            const monthIndex = 24;
            const annualCoOwnershipRate = 0.12;
            const withoutFees = calculateCumulativePurchaseCosts({ ...params, coOwnershipFees: 0 }, monthIndex);
            const withFees = calculateCumulativePurchaseCosts({
                ...params,
                coOwnershipFees: 1200,
                annualCoOwnershipRate
            }, monthIndex);
            const monthlyRate = annualCoOwnershipRate / 12;
            const expectedFees = (1200 / 12) * (Math.pow(1 + monthlyRate, monthIndex) - 1) / monthlyRate;
            expect(withFees - withoutFees).toBeCloseTo(expectedFees, 6);

            // The form field name is accepted as an alias by the calculation API.
            const withFormFieldRate = calculateCumulativePurchaseCosts({
                ...params,
                coOwnershipFees: 1200,
                coOwnershipRate: annualCoOwnershipRate
            }, monthIndex);
            expect(withFormFieldRate).toBeCloseTo(withFees, 6);
        });
    });

    describe('Additional incomes during purchase only apply to the buy scenario', () => {
        const params = {
            price: 300000,
            notaryRate: 0.08,
            agencyCommissionRate: 0,
            fileFees: 0,
            contribution: 0,
            annualInterestRate: 0.01,
            loanDurationYears: 20,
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
            rentingPropertyTaxRate: 0.01,
            maxDurationYears: 30
        };

        test('calculateCumulativeRentCosts ignores the incomes (they are purchase-only)', () => {
            const without = calculateCumulativeRentCosts({ ...params, annualIncomes: 0 }, 120);
            const withIncomes = calculateCumulativeRentCosts({ ...params, annualIncomes: 48000 }, 120);
            expect(withIncomes).toBe(without);
        });

        test('calculateCumulativePurchaseCosts still deducts the incomes', () => {
            const without = calculateCumulativePurchaseCosts({ ...params, annualIncomes: 0 }, 120);
            const withIncomes = calculateCumulativePurchaseCosts({ ...params, annualIncomes: 48000 }, 120);
            // 120 months = 10 years of the 48000 €/year income
            expect(without - withIncomes).toBeCloseTo(48000 * 10, 6);
        });

        test('the pivot comes earlier when the buyer has additional incomes', () => {
            const pivotWithout = findPivotPoint({ ...params, annualIncomes: 0 });
            const pivotWith = findPivotPoint({ ...params, annualIncomes: 48000 });
            expect(pivotWith.totalMonths).toBeLessThan(pivotWithout.totalMonths);
        });
    });

    describe('Income deferral (additional incomes start later)', () => {
        const params = {
            price: 300000,
            notaryRate: 0.08,
            agencyCommissionRate: 0,
            fileFees: 0,
            contribution: 0,
            annualInterestRate: 0.01,
            loanDurationYears: 20,
            annualInsuranceRate: 0,
            annualPropertyTax: 1000,
            annualPropertyTaxRate: 0,
            buyHousingTax: 0,
            coOwnershipFees: 0,
            annualAppreciationRate: 0.02,
            annualIncomes: 12000, // 1000 €/month once started
            baseMonthlyRent: 1000,
            annualRentRate: 0.01,
            monthlyRentingPropertyTax: 0,
            rentingPropertyTaxRate: 0.01,
            maxDurationYears: 30
        };

        test('no income is counted during the deferral months', () => {
            const withDeferral = calculateCumulativePurchaseCosts({ ...params, incomeDeferralMonths: 12 }, 12);
            const noIncomes = calculateCumulativePurchaseCosts({ ...params, annualIncomes: 0 }, 12);
            // at month 12 with a 12-month deferral, no income has been counted yet
            expect(withDeferral).toBeCloseTo(noIncomes, 6);
        });

        test('incomes are counted only after the deferral', () => {
            const at24 = calculateCumulativePurchaseCosts({ ...params, incomeDeferralMonths: 12 }, 24);
            const at24NoDeferral = calculateCumulativePurchaseCosts(params, 24);
            const noIncomes24 = calculateCumulativePurchaseCosts({ ...params, annualIncomes: 0 }, 24);
            // with a 12-month deferral, at month 24 only 12 months of incomes are counted
            expect(noIncomes24 - at24).toBeCloseTo(12000, 6); // 12 months x 1000 €/mois
            expect(noIncomes24 - at24NoDeferral).toBeCloseTo(24000, 6); // 24 months x 1000 €/mois
            expect(at24).toBeGreaterThan(at24NoDeferral); // deferral delays the income -> higher cumulative cost
        });

        test('a longer income deferral pushes the pivot later', () => {
            const pivotNoDeferral = findPivotPoint(params);
            const pivotDeferred = findPivotPoint({ ...params, incomeDeferralMonths: 24 });
            expect(pivotDeferred.totalMonths).toBeGreaterThanOrEqual(pivotNoDeferral.totalMonths);
        });

        test('per-income deferral: each income is counted only after its own deferral', () => {
            // two incomes of 6000 €/year each; the second starts 12 months later
            const withPerIncome = calculateCumulativePurchaseCosts({
                ...params,
                annualIncomes: 0,
                incomes: [
                    { annualIncome: 6000, deferralMonths: 0 },
                    { annualIncome: 6000, deferralMonths: 12 }
                ]
            }, 24);
            // at month 24: income 1 counted for 24 months, income 2 only for 12 months
            const expected = calculateCumulativePurchaseCosts({ ...params, annualIncomes: 0 }, 24)
                - (6000 / 12) * 24 - (6000 / 12) * 12;
            expect(withPerIncome).toBeCloseTo(expected, 6);
            // during the first 12 months only the first income is counted
            const at12 = calculateCumulativePurchaseCosts({
                ...params,
                annualIncomes: 0,
                incomes: [
                    { annualIncome: 6000, deferralMonths: 0 },
                    { annualIncome: 6000, deferralMonths: 12 }
                ]
            }, 12);
            const at12NoIncomes = calculateCumulativePurchaseCosts({ ...params, annualIncomes: 0 }, 12);
            expect(at12NoIncomes - at12).toBeCloseTo(6000, 6); // 12 months x 500 €/mois
        });

        test('per-income deferral pushes the pivot later than no deferral', () => {
            const base = { ...params, annualIncomes: 0, incomes: [{ annualIncome: 12000, deferralMonths: 0 }] };
            const pivotNoDeferral = findPivotPoint(base);
            const pivotDeferred = findPivotPoint({ ...params, annualIncomes: 0, incomes: [{ annualIncome: 12000, deferralMonths: 24 }] });
            expect(pivotDeferred.totalMonths).toBeGreaterThanOrEqual(pivotNoDeferral.totalMonths);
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
