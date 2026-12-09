const request = require('supertest');
const app = require('../../../app');
const { allocateProduction } = require('../services/allocationService');
const { generateSchedule } = require('../services/schedulingService');
const { compareProductionPlans } = require('../services/planComparisonService');

const baseProduct = {
  productId: 'PROD-HAMPER-001',
  unitSellingPrice: 1200,
  labourCostPerUnit: 200,
  packagingCostPerUnit: 35,
  otherExpensesPerUnit: 45,
  requiredSkills: ['coconut-craft'],
};

const baseMaterials = [
  { materialId: 'MAT-COCONUT-SHELL', name: 'Coconut Shell', unit: 'piece', unitCost: 45, leadTimeDays: 3 },
];

const baseBom = [
  { materialId: 'MAT-COCONUT-SHELL', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: false },
];

const baseInventory = [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 2000 }];

describe('Production Allocation, Scheduling & Comparison Engine', () => {
  test('1. Sufficient capacity allocates full quantity across clusters', async () => {
    const clusters = [
      { clusterId: 'CLUST-A', name: 'Cluster A', maxDailyCapacityUnits: 400 },
      { clusterId: 'CLUST-B', name: 'Cluster B', maxDailyCapacityUnits: 300 },
    ];
    const artisans = [
      { artisanId: 'ART-1', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 200, pieceRate: 180, isActive: true },
      { artisanId: 'ART-2', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 200, pieceRate: 190, isActive: true },
      { artisanId: 'ART-3', clusterId: 'CLUST-B', skills: ['coconut-craft'], dailyCapacityUnits: 300, pieceRate: 210, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 1000, deliveryDeadlineDays: 5, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(res.feasible).toBe(true);
    expect(res.isGlobalOptimum).toBe(false);
    const totalAllocated = res.artisanAllocations.reduce((s, a) => s + a.assignedQuantity, 0);
    expect(totalAllocated).toBe(1000);
  });

  test('2. Insufficient capacity returns INFEASIBLE', async () => {
    const clusters = [{ clusterId: 'CLUST-A', maxDailyCapacityUnits: 50 }];
    const artisans = [
      { artisanId: 'ART-1', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 50, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 1000, deliveryDeadlineDays: 5, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(res.feasible).toBe(false);
    expect(res.status).toBe('INFEASIBLE');
    expect(res.infeasibilityReasons.some((r) => r.includes('Insufficient capacity'))).toBe(true);
  });

  test('3. Missing materials returns INFEASIBLE with procurement recommendation', async () => {
    const clusters = [{ clusterId: 'CLUST-A', maxDailyCapacityUnits: 500 }];
    const artisans = [
      { artisanId: 'ART-1', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 500, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 1000, deliveryDeadlineDays: 5, materials: baseBom },
      {
        productDoc: baseProduct,
        materialDocs: baseMaterials,
        inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 200 }],
        artisans,
        clusters,
      }
    );

    expect(res.feasible).toBe(false);
    expect(res.infeasibilityReasons.some((r) => r.includes('Missing raw materials'))).toBe(true);
    expect(res.recommendations.some((r) => r.includes('Procure missing materials'))).toBe(true);
  });

  test('4. Skill mismatch filters out unqualified artisans', async () => {
    const clusters = [{ clusterId: 'CLUST-A', maxDailyCapacityUnits: 500 }];
    const artisans = [
      { artisanId: 'ART-1', clusterId: 'CLUST-A', skills: ['pottery'], dailyCapacityUnits: 500, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 100, deliveryDeadlineDays: 5, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(res.feasible).toBe(false);
    expect(res.infeasibilityReasons.some((r) => r.includes('Insufficient skilled'))).toBe(true);
  });

  test('5. Tight delivery deadline fails when required exceeds window capacity', async () => {
    const clusters = [{ clusterId: 'CLUST-A', maxDailyCapacityUnits: 100 }];
    const artisans = [
      { artisanId: 'ART-1', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 100, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 500, deliveryDeadlineDays: 3, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(res.feasible).toBe(false);
  });

  test('6 & 7. Uneven and multiple clusters distribute proportionally, not equally', async () => {
    const clusters = [
      { clusterId: 'CLUST-A', maxDailyCapacityUnits: 400 },
      { clusterId: 'CLUST-B', maxDailyCapacityUnits: 300 },
      { clusterId: 'CLUST-C', maxDailyCapacityUnits: 250 },
    ];
    const artisans = [
      { artisanId: 'ART-A1', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 400, pieceRate: 180, isActive: true },
      { artisanId: 'ART-B1', clusterId: 'CLUST-B', skills: ['coconut-craft'], dailyCapacityUnits: 300, pieceRate: 190, isActive: true },
      { artisanId: 'ART-C1', clusterId: 'CLUST-C', skills: ['coconut-craft'], dailyCapacityUnits: 250, pieceRate: 200, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 1000, deliveryDeadlineDays: 2, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(res.feasible).toBe(true);
    expect(res.clusterAllocations.length).toBeGreaterThanOrEqual(2);
    const total = res.clusterAllocations.reduce((s, c) => s + c.allocatedQuantity, 0);
    expect(total).toBe(1000);
  });

  test('8. Unavailable artisans are excluded', async () => {
    const clusters = [{ clusterId: 'CLUST-A', maxDailyCapacityUnits: 200 }];
    const artisans = [
      { artisanId: 'ART-INACTIVE', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 150, isActive: false },
      { artisanId: 'ART-ACTIVE', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 50, isActive: true },
    ];

    const res = await allocateProduction(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 100, deliveryDeadlineDays: 3, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(res.feasible).toBe(true);
    expect(res.artisanAllocations).toHaveLength(1);
    expect(res.artisanAllocations[0].artisanId).toBe('ART-ACTIVE');
  });

  test('9. Conflicting production assignments are scheduled without overlap', async () => {
    const allocationResult = {
      orderId: 'ORD-100',
      productId: 'PROD-HAMPER-001',
      feasible: true,
      artisanAllocations: [
        { artisanId: 'ART-1', artisanName: 'Artisan 1', clusterId: 'CLUST-A', assignedQuantity: 50, expectedWorkingDays: 2 },
      ],
    };

    const sched = await generateSchedule({
      startDate: '2026-12-10',
      existingAssignments: [{ artisanId: 'ART-1', startDate: '2026-12-10', endDate: '2026-12-12' }],
      allocationResult,
    });

    expect(sched.feasible).toBe(true);
    expect(sched.schedule[0].startDate > '2026-12-12').toBe(true);
  });

  test('10. Workload balancing & alternative plan comparison', async () => {
    const clusters = [{ clusterId: 'CLUST-A', maxDailyCapacityUnits: 500 }];
    const artisans = [
      { artisanId: 'ART-1', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 200, pieceRate: 180, isActive: true },
      { artisanId: 'ART-2', clusterId: 'CLUST-A', skills: ['coconut-craft'], dailyCapacityUnits: 200, pieceRate: 185, isActive: true },
    ];

    const comparison = await compareProductionPlans(
      { productId: 'PROD-HAMPER-001', requiredQuantity: 400, deliveryDeadlineDays: 3, materials: baseBom },
      { productDoc: baseProduct, materialDocs: baseMaterials, inventoryDocs: baseInventory, artisans, clusters }
    );

    expect(comparison.feasible).toBe(true);
    expect(comparison.plans).toHaveLength(3);
    expect(comparison.recommendedPlan).toBeTruthy();
    expect(comparison.isGlobalOptimum).toBe(false);
  });

  test('POST /api/optimization/allocate validates missing fields', async () => {
    const res = await request(app).post('/api/optimization/allocate').send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
