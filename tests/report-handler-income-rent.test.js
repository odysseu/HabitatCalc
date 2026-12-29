/**
 * @jest-environment jsdom
 */
import { generateReport } from '../js/report-handler.js';
import { extractIncomes } from '../js/form-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const translations = JSON.parse(readFileSync(resolve(__dirname, '../translations/fr.json'), 'utf8'));

describe('Report rent series with additional income', () => {
  beforeEach(() => {
    document.body.innerHTML = html;
    global.fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve(translations) }));
    global.Chart = jest.fn().mockImplementation((ctx, config) => ({
      ctx,
      config,
      options: config.options,
      destroy: jest.fn(),
      resetZoom: jest.fn()
    }));
    global.Hammer = {
      Manager: jest.fn().mockImplementation(() => ({ add: jest.fn(), on: jest.fn() })),
      Pinch: jest.fn()
    };
    HTMLCanvasElement.prototype.getContext = jest.fn(function () {
      return { canvas: this, clearRect: jest.fn(), getImageData: jest.fn(() => ({ data: [] })) };
    });
    const canvas = document.getElementById('myChart');
    Object.defineProperty(canvas.parentNode, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(canvas.parentNode, 'clientHeight', { value: 600, configurable: true });
  });

  async function render(incomeAmount = 0) {
    document.getElementById('income-0').value = incomeAmount ? String(incomeAmount) : '';
    document.getElementById('income-share-0').value = incomeAmount ? '100' : '';
    document.getElementById('deferral-0').value = '0';
    await generateReport();
    const config = global.Chart.mock.calls[global.Chart.mock.calls.length - 1][1];
    return {
      rent: [...config.data.datasets[1].data],
      purchase: [...config.data.datasets[0].data],
      annualIncomes: extractIncomes()
    };
  }

  test('keeps the complete rent series when income moves the pivot earlier', async () => {
    const withoutIncome = await render(0);
    const withIncome = await render(1000);

    expect(withIncome.annualIncomes).toBe(12000);
    expect(withIncome.purchase).not.toEqual(withoutIncome.purchase);
    expect(withIncome.rent).toEqual(withoutIncome.rent);
    expect(withIncome.rent.length).toBeGreaterThanOrEqual(30);
  });
});
