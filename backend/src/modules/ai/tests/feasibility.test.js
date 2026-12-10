const request = require('supertest');
const app = require('../../../app');
const { analyzeOrderFeasibility } = require('../services/feasibilityService');

const mockProduct = {
  productId: 'PROD-HAMPER-001',
  unitSellingPrice: 1200,
  labourCostPerUnit: 220,
  packagingCostPerUnit: 35,
  otherExpensesPerUnit: 45,
  requiredSkills: ['coconut-craft'],
};

const mockMaterialDocs = [
  { materialId: 'MAT-COCONUT-SHELL', name: 'Coconut Shell', unit: 'piece', unitCost: 45, leadTimeDays: 4, reorderLevel: 100 },
];

const mockBomItems = [
  { materialId: 'MAT-COCONUT-SHELL', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: false },
];

const mockArtisans = Array.from({ length: 20 }, (_, i) => ({
  artisanId: `ART-${i + 1}`,
  skills: ['coconut-craft'],
  dailyCapacityUnits: 5,
  isActive: true,
}));

const mockClusters = [{ clusterId: 'CLUST-1', maxDailyCapacityUnits: 120 }];

describe('Order Feasibility Engine', () => {
  test('returns FEASIBLE when materials, capacity, and margin are healthy', async () => {
    const result = await analyzeOrderFeasibility(
      {
        productId: 'PROD-HAMPER-001',
        orderQuantity: 1000,
        deliveryDeadlineDays: 15,
        materials: mockBomItems,
      },
      {
        productDoc: mockProduct,
        materialDocs: mockMaterialDocs,
        inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1500 }],
        artisans: mockArtisans,
        clusters: mockClusters,
      }
    );

    expect(result.feasibilityStatus).toBe('FEASIBLE');
    expect(result.materialShortages).toHaveLength(0);
    expect(result.expectedRevenue).toBe(1200000);
    expect(result.estimatedProductionDurationDays).toBe(10);
  });

  test('returns INFEASIBLE when deadline is too short for artisan capacity', async () => {
    const result = await analyzeOrderFeasibility(
      {
        productId: 'PROD-HAMPER-001',
        orderQuantity: 1000,
        deliveryDeadlineDays: 5,
        materials: mockBomItems,
      },
      {
        productDoc: mockProduct,
        materialDocs: mockMaterialDocs,
        inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1500 }],
        artisans: mockArtisans,
        clusters: mockClusters,
      }
    );

    expect(result.feasibilityStatus).toBe('INFEASIBLE');
    expect(result.reasonsForInfeasibility.length).toBeGreaterThan(0);
  });

  test('GET /api/ai/health returns healthy status', async () => {
    const res = await request(app).get('/api/ai/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('healthy');
  });
});
