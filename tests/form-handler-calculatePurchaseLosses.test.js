/**
 * @jest-environment jsdom
 */
import { calculatePurchaseLosses } from '../js/form-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('Financial Calculations', () => {
  beforeAll(() => {
    const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
    document.body.innerHTML = html;
  });

  describe('calculatePurchaseLosses', () => {
    test('calculates cumulative purchase losses over time', () => {
      const cumulativePurchase = calculatePurchaseLosses(
        300000, 24000, 9000, 60000, 1160.46, 1000, 500, 0.02, 20, 20, 4000, 1500, 1000, 0
      );
      expect(cumulativePurchase.length).toBe(20);
      expect(cumulativePurchase[0]).toBeGreaterThanOrEqual(0);
    });

    test('applies the optional annual co-ownership evolution rate', () => {
      const args = [0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 0, 1200, 0, 0];
      const withoutEvolution = calculatePurchaseLosses(...args);
      const withEvolution = calculatePurchaseLosses(...args, false, 0, 0.1);

      expect(withoutEvolution).toEqual([1200, 2400]);
      expect(withEvolution).toEqual([1200, 2520]);
    });
  });
});
