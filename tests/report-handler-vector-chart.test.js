/**
 * @jest-environment jsdom
 */

import { addVectorChartToPDF, addPDFHeader, createCollapsibleResultsSection, addRepaymentYear } from '../js/report-handler.js';

describe('Report Handler Vector Chart and Coverage Tests', () => {
    const margin = 20;
    const availableWidth = 100;
    const tableSpacing = 10;
    const translations = {
        year: 'Year',
        years: 'Years',
        month: 'Month',
        months: 'Months',
        and: 'and',
        reportRepaymentYear: 'Repayment Year',
        currencyFormat: 'fr-FR'
    };

    describe('addVectorChartToPDF', () => {
        let doc;

        beforeEach(() => {
            // Mock jsPDF
            global.jspdf = {
                jsPDF: jest.fn().mockImplementation(() => ({
                    setProperties: jest.fn(),
                    internal: {
                        pageSize: {
                            getHeight: jest.fn().mockReturnValue(297),
                            getWidth: jest.fn().mockReturnValue(210),
                        },
                    },
                    lastAutoTable: null,
                    setDrawColor: jest.fn(),
                    setFillColor: jest.fn(),
                    setLineWidth: jest.fn(),
                    rect: jest.fn(),
                    line: jest.fn(),
                    text: jest.fn(),
                    moveTo: jest.fn(),
                    lineTo: jest.fn(),
                    stroke: jest.fn(),
                    fill: jest.fn(),
                    setFontSize: jest.fn(),
                    setTextColor: jest.fn(),
                    getTextWidth: jest.fn(() => 20),
                    addPage: jest.fn(),
                    save: jest.fn(),
                    addImage: jest.fn()
                }))
            };
            doc = new global.jspdf.jsPDF();
        });

        afterEach(() => {
            doc = null;
            delete global.jspdf;
        });

        it('should draw chart with valid parameters', () => {
            const cumulRent = [10000, 20000, 30000, 40000, 50000];
            const cumulativePurchase = [50000, 60000, 70000, 80000, 90000];
            const maxDuration = 5;
            const pivot = { years: 3, months: 0, totalMonths: 36 };

            expect(() => {
                addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();
        });

        it('should use blue for renting and red for buying, with the buying legend on top', () => {
            const cumulRent = [10000, 20000, 30000, 40000, 50000];
            const cumulativePurchase = [50000, 60000, 70000, 80000, 90000];
            const maxDuration = 5;
            const pivot = { years: 3, months: 0, totalMonths: 36 };

            addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);

            // Colors match the interface chart (css variables): blue rent, red purchase
            expect(doc.setDrawColor).toHaveBeenCalledWith('#2584e9'); // renting = blue
            expect(doc.setDrawColor).toHaveBeenCalledWith('#f03f3f'); // buying = red

            // Legend: buying on top, renting under it (smaller y = higher on the page)
            const textCalls = doc.text.mock.calls;
            const purchaseLegend = textCalls.find(c => c[0] === 'Purchase');
            const rentLegend = textCalls.find(c => c[0] === 'Rent');
            expect(purchaseLegend).toBeDefined();
            expect(rentLegend).toBeDefined();
            expect(purchaseLegend[2]).toBeLessThan(rentLegend[2]);
        });

        it('should handle empty arrays', () => {
            const cumulRent = [];
            const cumulativePurchase = [];
            const maxDuration = 0;
            const pivot = { years: 0, months: 0, totalMonths: 0 };

            expect(() => {
                addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();
        });

        it('should handle single value arrays', () => {
            const cumulRent = [10000];
            const cumulativePurchase = [50000];
            const maxDuration = 1;
            const pivot = { years: 1, months: 0, totalMonths: 12 };

            expect(() => {
                addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();
        });

        it('should handle null pivot', () => {
            const cumulRent = [10000, 20000];
            const cumulativePurchase = [50000, 60000];
            const maxDuration = 2;

            expect(() => {
                addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, null, translations);
            }).not.toThrow();
        });

        it('should handle pivot with months', () => {
            const cumulRent = [10000, 20000, 30000, 40000, 50000];
            const cumulativePurchase = [50000, 60000, 70000, 80000, 90000];
            const maxDuration = 5;
            const pivot = { years: 2, months: 6, totalMonths: 30 };

            expect(() => {
                addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();
        });

        it('should handle negative values', () => {
            const cumulRent = [-10000, -20000, -30000];
            const cumulativePurchase = [50000, 60000, 70000];
            const maxDuration = 3;
            const pivot = { years: 1, months: 0, totalMonths: 12 };

            expect(() => {
                addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();
        });

        it('should dash purchase segments whose value is negative, drawn below the zero axis (not clamped at 0)', () => {
            const docWithDash = {
                ...doc,
                setLineDash: jest.fn(),
            };
            const cumulRent = [10000, 20000, 30000, 40000];
            const cumulativePurchase = [50000, -1000, -500, 60000]; // unclamped: negative portion drawn below zero
            const maxDuration = 4;
            const pivot = null; // no pivot line, to isolate the curve's setLineDash calls

            expect(() => {
                addVectorChartToPDF(docWithDash, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();

            // segment year 2 (value -1000) and year 3 (value -500) are dashed, others solid
            const dashCalls = docWithDash.setLineDash.mock.calls.map(c => c[0]);
            expect(dashCalls).toContainEqual([2, 2]);
            expect(dashCalls).toContainEqual([]);
            expect(dashCalls.filter(d => Array.isArray(d) && d.length === 2 && d[0] === 2).length).toBe(2);
            // dash reset at the end
            expect(dashCalls[dashCalls.length - 1]).toEqual([]);

            // the negative segment is drawn below the zero line (larger y), not clamped at it
            const pageHeight = 297;
            const chartHeight = (pageHeight - 2 * margin) / 2;
            const chartY = margin + tableSpacing;
            const dataMin = Math.min(...cumulRent, ...cumulativePurchase, 0);
            const dataMax = Math.max(...cumulRent, ...cumulativePurchase, 0);
            const minValue = dataMin * 1.05;
            const maxValue = dataMax * 1.05;
            const valueRange = maxValue - minValue;
            const valueToY = (v) => chartY + chartHeight - ((v - minValue) / valueRange * chartHeight);
            const zeroY = valueToY(0);
            // segment from year 2 to year 3 ends at value -500: its y must be below the zero line
            const lineCalls = docWithDash.line.mock.calls;
            const segmentEndingAtYear3 = lineCalls.find(c => Math.abs(c[2] - (margin + availableWidth * 2 / 3)) < 1e-9);
            expect(segmentEndingAtYear3).toBeDefined();
            expect(segmentEndingAtYear3[3]).toBeGreaterThan(zeroY);
        });

        it('should not dash when all values are positive', () => {
            const docWithDash = {
                ...doc,
                setLineDash: jest.fn(),
            };
            const cumulRent = [10000, 20000, 30000];
            const cumulativePurchase = [50000, 40000, 60000];
            const maxDuration = 3;
            const pivot = null; // no pivot line, to isolate the curve's setLineDash calls

            expect(() => {
                addVectorChartToPDF(docWithDash, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations);
            }).not.toThrow();

            const dashCalls = docWithDash.setLineDash.mock.calls.map(c => c[0]);
            expect(dashCalls).not.toContainEqual([2, 2]);
        });
    });

    describe('addPDFHeader', () => {
        let doc;

        beforeEach(() => {
            global.jspdf = {
                jsPDF: jest.fn().mockImplementation(() => ({
                    setFontSize: jest.fn(),
                    setTextColor: jest.fn(),
                    text: jest.fn()
                }))
            };
            doc = new global.jspdf.jsPDF();
        });

        afterEach(() => {
            doc = null;
            delete global.jspdf;
        });

        it('should add header without throwing', () => {
            expect(() => {
                addPDFHeader(doc, translations, margin);
            }).not.toThrow();
        });

        it('should handle empty translations', () => {
            const emptyTranslations = { reportTitle: '' };
            expect(() => {
                addPDFHeader(doc, emptyTranslations, margin);
            }).not.toThrow();
        });

        it('should handle missing reportTitle', () => {
            const emptyTranslations = { reportTitle: 'Report' };
            expect(() => {
                addPDFHeader(doc, emptyTranslations, margin);
            }).not.toThrow();
        });
    });

    describe('createCollapsibleResultsSection', () => {
        it('should create collapsible section without throwing', () => {
            const title = 'Test Section';
            const rows = [['Key', 'Value']];

            const section = createCollapsibleResultsSection(title, rows);
            expect(section).toBeDefined();
            expect(section.className).toBe('results-section');
        });

        it('should handle empty title', () => {
            const rows = [['Key', 'Value']];

            const section = createCollapsibleResultsSection('', rows);
            expect(section).toBeDefined();
        });

        it('should handle empty rows', () => {
            const title = 'Test Section';

            const section = createCollapsibleResultsSection(title, []);
            expect(section).toBeDefined();
        });

        it('should handle empty array', () => {
            const title = 'Test Section';

            const section = createCollapsibleResultsSection(title, []);
            expect(section).toBeDefined();
        });
    });

    describe('addRepaymentYear', () => {
        let doc;

        beforeEach(() => {
            // Mock jsPDF for addRepaymentYear
            global.jspdf = {
                jsPDF: jest.fn().mockImplementation(() => ({
                    lastAutoTable: null,
                    text: jest.fn()
                }))
            };
            doc = new global.jspdf.jsPDF();
        });

        afterEach(() => {
            doc = null;
            delete global.jspdf;
        });

        it('should call doc.text with repayment year with pivot', () => {
            const pivot = { years: 5, months: 6, totalMonths: 66 };
            const repaymentYear = 5;

            addRepaymentYear(doc, translations, margin, tableSpacing, repaymentYear, pivot);

            // Check that doc.text was called
            expect(doc.text).toHaveBeenCalled();
        });

        it('should call doc.text with repayment year without pivot', () => {
            const repaymentYear = 5;

            addRepaymentYear(doc, translations, margin, tableSpacing, repaymentYear, null);

            expect(doc.text).toHaveBeenCalled();
        });

        it('should handle zero repayment year', () => {
            const repaymentYear = 0;
            const pivot = { years: 0, months: 0, totalMonths: 0 };

            expect(() => {
                addRepaymentYear(doc, translations, margin, tableSpacing, repaymentYear, pivot);
            }).not.toThrow();
        });

        it('should handle null repaymentYear', () => {
            const pivot = { years: 5, months: 0, totalMonths: 60 };

            expect(() => {
                addRepaymentYear(doc, translations, margin, tableSpacing, null, pivot);
            }).not.toThrow();
        });
    });
});
