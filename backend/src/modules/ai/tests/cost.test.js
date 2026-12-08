const request = require('supertest');
const app = require('../../../app');
const { calculateProductionCost } = require('../services/costService');

const mockMaterialDocs = [
  { materialId: 'MAT-COCONUT-SHELL', name: 'Coconut Shell', unit: 'piece', unitCost: 45 },
  { materialId: 'MAT-PACKAGING-BOX', name: 'Packaging Box', unit: 'piece', unitCost: 60 },
  { materialId: 'MAT-FIBRE-DECOR', name: 'Fibre Decoration', unit: 'kg', unitCost: 180 },
];

const sampleBomItems = [
  { materialId: 'MAT-COCONUT-SHELL', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: false },
  { materialId: 'MAT-PACKAGING-BOX', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: true },
  { materialId: 'MAT-FIBRE-DECOR', quantityPerUnit: 0.5, wastagePercentage: 5, isPackaging: false },
];

describe('Production Cost Calculator', () => {
  test('calculates total cost, revenue, gross profit, and margin for 1,000 hampers', async () => {
    const result = await calculateProductionCost(
      {
        productId: 'PROD-HAMPER-001',
        orderQuantity: 1000,
        sellingPricePerUnit: 1200,
        labourCostPerUnit: 220,
        packagingCostPerUnit: 35,
        otherExpenses: 45000,
        materials: sampleBomItems,
      },
      { materialDocs: mockMaterialDocs, inventoryDocs: [], skipProductLookup: true }
    );

    // Raw material: (1050 * 45) + (525 * 180) = 47250 + 94500 = 141750
    // Packaging: (1050 * 60) + (1000 * 35) = 63000 + 35000 = 98000
    // Labour: 1000 * 220 = 220000
    // Other: 45000
    // Total Cost: 504750
    // Revenue: 1200000
    // Gross Profit: 695250
    expect(result.rawMaterialCost).toBe(141750);
    expect(result.packagingCost).toBe(98000);
    expect(result.artisanLabourCost).toBe(220000);
    expect(result.otherProductionExpenses).toBe(45000);
    expect(result.totalEstimatedProductionCost).toBe(504750);
    expect(result.totalRevenue).toBe(1200000);
    expect(result.grossProfit).toBe(695250);
    expect(result.grossProfitMarginPercentage).toBe(57.94);
  });

  test('handles zero revenue safely without division by zero', async () => {
    const result = await calculateProductionCost(
      {
        orderQuantity: 100,
        sellingPricePerUnit: 0,
        labourCostPerUnit: 100,
        rawMaterialCostOverride: 5000,
      },
      { skipProductLookup: true }
    );

    expect(result.totalRevenue).toBe(0);
    expect(result.grossProfit).toBe(-15000);
    expect(result.grossProfitMarginPercentage).toBe(0);
  });

  test('POST /api/ai/calculate-cost validates negative orderQuantity', async () => {
    const res = await request(app)
      .post('/api/ai/calculate-cost')
      .send({ orderQuantity: 0, sellingPricePerUnit: 1200 });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
