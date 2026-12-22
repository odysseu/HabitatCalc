/**
 * @jest-environment jsdom
 */
import { generateChart } from '../js/report-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('generateChart', () => {
  let myChart;
  let mockCtx;
  let mockCanvas;
  let mockParent;
  let ChartMock;

  beforeAll(() => {
    const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
    document.body.innerHTML = html;

    // Mock Chart globally as a Jest function
    ChartMock = jest.fn().mockImplementation((ctx, config) => ({
      ctx,
      config,
      destroy: jest.fn(),
      resetZoom: jest.fn(),
    }));
    global.Chart = ChartMock;

    // Mock Hammer globally
    global.Hammer = {
      Manager: jest.fn().mockImplementation(() => ({
        element: null,
        handlers: {},
        add: jest.fn(),
        on: jest.fn(),
      })),
      Pinch: jest.fn(),
    };

    // Create a parent div and append the canvas to it
    mockParent = document.createElement('div');
    mockParent.style.width = '800px';
    mockParent.style.height = '600px';
    mockCanvas = document.createElement('canvas');
    mockParent.appendChild(mockCanvas);
    document.body.appendChild(mockParent);

    // Mock getElementById to return the mockCanvas
    document.getElementById = jest.fn((id) => {
      if (id === 'myChart') return mockCanvas;
      if (id === 'language-select') {
        const select = document.createElement('select');
        select.value = 'fr';
        return select;
      }
      return null;
    });

    mockCtx = {
      canvas: mockCanvas,
    };
    mockCanvas.getContext = jest.fn(() => mockCtx);

    // Mock getComputedStyle
    global.getComputedStyle = jest.fn().mockReturnValue({
      getPropertyValue: (prop) => {
        const colors = {
          '--graph-rent-color': '#ff0000',
          '--graph-rent-fill-color': 'rgba(255, 0, 0, 0.1)',
          '--graph-purchase-color': '#0000ff',
          '--graph-purchase-fill-color': 'rgba(0, 0, 255, 0.1)',
          '--graph-text-color': '#000000',
        };
        return colors[prop];
      },
    });
  });

  beforeEach(() => {
    // Reset myChart as a mock object with a destroy method
    myChart = {
      destroy: jest.fn(),
    };
    global.myChart = myChart;
    ChartMock.mockClear();
    global.Hammer.Manager.mockClear();
    jest.spyOn(require('../js/handle-language.js'), 'loadTranslations').mockResolvedValue({
      year: 'Année',
      reportRentalCumulativeExpenses: 'Cumul des dépenses locatives',
      reportCumulPurchaseLosses: 'Cumul des pertes d\'achat',
      graphTitle: 'Comparaison Location vs Achat',
      currencyFormat: 'fr-FR',
    });
  });

  test('generates a chart with correct configuration', async () => {
    const cumulRent = Array(20).fill(12000);
    const cumulativePurchase = Array(20).fill(15000);
    const maxDuration = 20;

    await generateChart(cumulRent, cumulativePurchase, maxDuration);

    // Check if Chart was called with the correct configuration
    expect(ChartMock).toHaveBeenCalledTimes(1);
    const chartConfig = ChartMock.mock.calls[0][1];

    // Check datasets: buying first (legend on top), renting under it; each dataset is
    // wired to its own color variable (rent=blue, purchase=red in css/styles.css,
    // the mock here uses placeholder hues to verify the wiring)
    expect(chartConfig.data.datasets.length).toBe(2);
    expect(chartConfig.data.datasets[0].label).toBe('Cumul des pertes d\'achat');
    expect(chartConfig.data.datasets[1].label).toBe('Cumul des dépenses locatives');
    expect(chartConfig.data.datasets[0].borderColor).toBe('#0000ff'); // --graph-purchase-color
    expect(chartConfig.data.datasets[1].borderColor).toBe('#ff0000'); // --graph-rent-color

    // Check scales
    expect(chartConfig.options.scales.y.min).toBeLessThan(Math.min(...cumulRent, ...cumulativePurchase));
    expect(chartConfig.options.scales.y.max).toBeGreaterThan(Math.max(...cumulRent, ...cumulativePurchase));

    // Check plugins
    expect(chartConfig.options.plugins.zoom.zoom.wheel.enabled).toBe(true);
    expect(chartConfig.options.plugins.zoom.zoom.drag.enabled).toBe(true);
    expect(chartConfig.options.plugins.zoom.zoom.mode).toBe('xy');
    expect(chartConfig.options.plugins.zoom.pan.enabled).toBe(true);
    expect(chartConfig.options.plugins.zoom.pan.mode).toBe('xy');

    // Check Hammer.js initialization
    expect(global.Hammer.Manager).toHaveBeenCalledWith(mockCanvas);
  });

  test('tooltip sorts items biggest value first', async () => {
    const cumulRent = Array(5).fill(12000);
    const cumulativePurchase = [15000, 12000, -3000, -500, 8000];

    await generateChart(cumulRent, cumulativePurchase, 5);

    const chartConfig = ChartMock.mock.calls[ChartMock.mock.calls.length - 1][1];
    const tooltip = chartConfig.options.plugins.tooltip;
    expect(typeof tooltip.itemSort).toBe('function');
    const items = [
      { parsed: { y: 100 } },
      { parsed: { y: 500 } },
      { parsed: { y: -50 } }
    ];
    const sorted = [...items].sort(tooltip.itemSort);
    expect(sorted.map(i => i.parsed.y)).toEqual([500, 100, -50]);
  });

  test('purchase curve is dashed on segments where the value is negative (drawn below zero), solid otherwise', async () => {
    const cumulRent = Array(5).fill(12000);
    const cumulativePurchase = [15000, 12000, -3000, -500, 8000]; // unclamped: negative portion visible below the zero axis
    const maxDuration = 5;

    await generateChart(cumulRent, cumulativePurchase, maxDuration);

    const chartConfig = ChartMock.mock.calls[ChartMock.mock.calls.length - 1][1];
    const purchaseDataset = chartConfig.data.datasets[0]; // buying is the first dataset (legend on top)
    // values are NOT clamped at 0 anymore: the negative portion is drawn as-is
    expect(purchaseDataset.data).toEqual([15000, 12000, -3000, -500, 8000]);
    // the y-axis extends below zero so the negative portion stays visible
    expect(chartConfig.options.scales.y.min).toBeLessThan(-3000);
    expect(chartConfig.options.scales.y.max).toBeGreaterThan(15000);
    // dashed only where the drawn value is negative (Chart.js v4 segment API)
    expect(typeof purchaseDataset.segment.borderDash).toBe('function');
    expect(purchaseDataset.segment.borderDash({ p1DataIndex: 0 })).toEqual([]);
    expect(purchaseDataset.segment.borderDash({ p1DataIndex: 2 })).toEqual([6, 6]);
    expect(purchaseDataset.segment.borderDash({ p1DataIndex: 3 })).toEqual([6, 6]);
    expect(purchaseDataset.segment.borderDash({ p1DataIndex: 4 })).toEqual([]);
  });

  test('purchase curve stays solid when all values are positive (no raw series needed)', async () => {
    const cumulRent = Array(5).fill(12000);
    const cumulativePurchase = [15000, 12000, 11000, 9000, 8000];

    await generateChart(cumulRent, cumulativePurchase, 5);

    const chartConfig = ChartMock.mock.calls[ChartMock.mock.calls.length - 1][1];
    const purchaseDataset = chartConfig.data.datasets[0]; // buying is the first dataset (legend on top)
    expect(purchaseDataset.data).toEqual([15000, 12000, 11000, 9000, 8000]);
    expect(purchaseDataset.segment.borderDash({ p1DataIndex: 2 })).toEqual([]);
  });

  test('double-click on the chart resets the zoom, without stacking listeners on regenerate', async () => {
    const cumulRent = Array(5).fill(12000);
    const cumulativePurchase = [15000, 12000, 11000, 9000, 8000];

    await generateChart(cumulRent, cumulativePurchase, 5);
    const firstInstance = ChartMock.mock.results[ChartMock.mock.results.length - 1].value;

    mockCanvas.dispatchEvent(new Event('dblclick'));
    expect(firstInstance.resetZoom).toHaveBeenCalledTimes(1);

    // regenerating the chart on the same canvas must not stack dblclick listeners:
    // one dblclick still triggers exactly one resetZoom, on the current chart instance
    await generateChart(cumulRent, cumulativePurchase, 5);
    const secondInstance = ChartMock.mock.results[ChartMock.mock.results.length - 1].value;

    mockCanvas.dispatchEvent(new Event('dblclick'));
    expect(firstInstance.resetZoom).toHaveBeenCalledTimes(1); // old instance untouched
    expect(secondInstance.resetZoom).toHaveBeenCalledTimes(1); // current instance reset once
  });

  // test('destroys previous chart if it exists', async () => {
  //   const cumulRent = Array(20).fill(12000);
  //   const cumulativePurchase = Array(20).fill(15000);
  //   const maxDuration = 20;

  //   await generateChart(cumulRent, cumulativePurchase, maxDuration);

  //   expect(myChart.destroy).toHaveBeenCalled();
  // });
});
