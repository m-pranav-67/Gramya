const request = require('supertest');
const app = require('../../../app');
const { calculateBOM } = require('../services/bomService');
const { analyzeMaterialRequirements } = require('../services/materialService');

const mockMaterialDocs = [
  { materialId: 'MAT-COCONUT-SHELL', name: 'Coconut Shell', unit: 'piece', unitCost: 45, leadTimeDays: 4, reorderLevel: 200 },
  { materialId: 'MAT-PACKAGING-BOX', name: 'Packaging Box', unit: 'piece', unitCost: 60, leadTimeDays: 3, reorderLevel: 150 },
  { materialId: 'MAT-FIBRE-DECOR', name: 'Fibre Decoration', unit: 'kg', unitCost: 180, leadTimeDays: 6, reorderLevel: 50 },
];

const sampleBomItems = [
  { materialId: 'MAT-COCONUT-SHELL', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: false },
  { materialId: 'MAT-PACKAGING-BOX', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: true },
  { materialId: 'MAT-FIBRE-DECOR', quantityPerUnit: 0.5, wastagePercentage: 5, isPackaging: false },
];

describe('BOM & Material Requirement Engine', () => {
  test('calculates normal BOM for 1,000 hampers with 5% wastage', async () => {
    const mockInventoryDocs = [
      { materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1200 },
      { materialId: 'MAT-PACKAGING-BOX', availableQuantity: 1100 },
      { materialId: 'MAT-FIBRE-DECOR', availableQuantity: 600 },
    ];

    const result = await calculateBOM(
      { productId: 'PROD-HAMPER-001', orderQuantity: 1000, materials: sampleBomItems },
      { materialDocs: mockMaterialDocs, inventoryDocs: mockInventoryDocs }
    );

    expect(result.orderQuantity).toBe(1000);
    expect(result.materials).toHaveLength(3);

    const shell = result.materials.find((m) => m.materialId === 'MAT-COCONUT-SHELL');
    const box = result.materials.find((m) => m.materialId === 'MAT-PACKAGING-BOX');
    const fibre = result.materials.find((m) => m.materialId === 'MAT-FIBRE-DECOR');

    expect(shell.requiredQuantity).toBe(1050);
    expect(shell.materialShortage).toBe(0);
    expect(box.requiredQuantity).toBe(1050);
    expect(fibre.requiredQuantity).toBe(525);
  });

  test('detects material shortages and procurement requirements', async () => {
    const mockInventoryDocs = [
      { materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1200 },
      { materialId: 'MAT-PACKAGING-BOX', availableQuantity: 900 },
      { materialId: 'MAT-FIBRE-DECOR', availableQuantity: 400 },
    ];

    const analysis = await analyzeMaterialRequirements(
      {
        productId: 'PROD-HAMPER-001',
        orderQuantity: 1000,
        deliveryDeadlineDays: 15,
        materials: sampleBomItems,
      },
      { materialDocs: mockMaterialDocs, inventoryDocs: mockInventoryDocs }
    );

    expect(analysis.hasShortages).toBe(true);
    expect(analysis.shortages).toHaveLength(2);
    expect(analysis.procurementRequirements).toHaveLength(2);
    expect(analysis.potentialDelayMaterials.some((m) => m.materialId === 'MAT-FIBRE-DECOR')).toBe(true);
  });

  test('handles missing inventory records gracefully', async () => {
    const result = await calculateBOM(
      { productId: 'PROD-HAMPER-001', orderQuantity: 100, materials: sampleBomItems },
      { materialDocs: mockMaterialDocs, inventoryDocs: [] }
    );

    expect(result.materials[0].availableInventory).toBe(0);
    expect(result.materials[0].missingInventoryRecord).toBe(true);
    expect(result.materials[0].materialShortage).toBe(105);
  });

  test('handles different wastage percentages dynamically', async () => {
    const result = await calculateBOM(
      {
        productId: 'PROD-HAMPER-001',
        orderQuantity: 200,
        materials: [{ materialId: 'MAT-COCONUT-SHELL', quantityPerUnit: 1, wastagePercentage: 12.5 }],
      },
      { materialDocs: mockMaterialDocs, inventoryDocs: [] }
    );

    expect(result.materials[0].requiredQuantity).toBe(225);
  });

  test('POST /api/ai/calculate-bom rejects invalid orderQuantity', async () => {
    const res = await request(app)
      .post('/api/ai/calculate-bom')
      .send({ productId: 'PROD-HAMPER-001', orderQuantity: -10 });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});
