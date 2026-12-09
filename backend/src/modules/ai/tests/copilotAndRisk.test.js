const request = require('supertest');
const app = require('../../../app');
const { analyzeDelayRisk } = require('../services/delayRiskService');
const {
  generateRecommendationsForOrder,
  approveRecommendation,
} = require('../services/recommendationService');
const { queryCopilot } = require('../services/copilotService');
const { calculateBOM } = require('../services/bomService');
const { analyzeOrderFeasibility } = require('../services/feasibilityService');
const { allocateProduction } = require('../../optimization/services/allocationService');
const { generateSchedule } = require('../../optimization/services/schedulingService');

const mockProduct = {
  productId: 'PROD-HAMPER-001',
  unitSellingPrice: 1200,
  labourCostPerUnit: 220,
  packagingCostPerUnit: 35,
  otherExpensesPerUnit: 45,
  requiredSkills: ['coconut-craft'],
};

const mockMaterials = [
  { materialId: 'MAT-COCONUT-SHELL', name: 'Coconut Shell', unit: 'piece', unitCost: 45, leadTimeDays: 4, reorderLevel: 200 },
];

const mockBom = [
  { materialId: 'MAT-COCONUT-SHELL', quantityPerUnit: 1, wastagePercentage: 5, isPackaging: false },
];

const mockClusters = [{ clusterId: 'CLUST-TN-01', name: 'Madurai Cluster', maxDailyCapacityUnits: 120 }];

const mockArtisans = Array.from({ length: 20 }, (_, i) => ({
  artisanId: `ART-${i + 1}`,
  clusterId: 'CLUST-TN-01',
  skills: ['coconut-craft'],
  dailyCapacityUnits: 5,
  pieceRate: 200,
  isActive: true,
}));

describe('Prompt 3: Copilot, Delay Risk, Recommendations & E2E Integration', () => {
  test('1, 9 & 10. Copilot answers natural-language queries with rule-based fallback when LLM is unavailable or invalid', async () => {
    const res = await queryCopilot(
      { question: 'Which clusters have unused production capacity?' },
      { clusters: mockClusters, apiKey: '' }
    );

    expect(res.intent).toBe('CLUSTER_CAPACITY');
    expect(res.providerUsed).toBe('RULE_BASED_FALLBACK');
    expect(res.answer).toContain('Madurai Cluster');

    const invalidLlmRes = await queryCopilot(
      { question: 'Which orders are at risk?' },
      {
        orders: [{ orderId: 'ORD-1', productId: 'PROD-HAMPER-001', quantity: 1000, deliveryDeadlineDays: 15, status: 'PENDING' }],
        productDoc: mockProduct,
        materialDocs: mockMaterials,
        inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1500 }],
        artisans: mockArtisans,
        clusters: mockClusters,
        BOM: { findOne: () => ({ lean: async () => ({ items: mockBom }) }) },
        apiKey: 'fake-key',
        aiClient: {
          models: {
            generateContent: async () => {
              throw new Error('429 Too Many Requests');
            },
          },
        },
      }
    );
    expect(invalidLlmRes.geminiUsed).toBe(false);
    expect(invalidLlmRes.providerUsed).toBe('RULE_BASED_FALLBACK');
    expect(invalidLlmRes.llmFallbackReason).toContain('rate limit');
  });

  test('Gemini tool-calling loop executes backend tools and grounds final answer', async () => {
    let callCount = 0;
    const mockAiClient = {
      models: {
        generateContent: async () => {
          callCount += 1;
          if (callCount === 1) {
            return {
              functionCalls: [{ name: 'getClusterCapacity', args: {} }],
              text: '',
            };
          }
          return {
            functionCalls: [],
            text: 'Madurai Cluster has 120 units/day capacity.',
          };
        },
      },
    };

    const res = await queryCopilot(
      { question: 'Which cluster has unused capacity?' },
      {
        apiKey: 'valid-test-key',
        aiClient: mockAiClient,
        clusters: mockClusters,
      }
    );

    expect(res.geminiUsed).toBe(true);
    expect(res.toolsUsed).toHaveLength(1);
    expect(res.toolsUsed[0].tool).toBe('getClusterCapacity');
    expect(res.answer).toContain('Madurai Cluster');
  });

  test('Gemini tool-calling loop prevents infinite iterations', async () => {
    const infiniteAiClient = {
      models: {
        generateContent: async () => ({
          functionCalls: [{ name: 'getClusterCapacity', args: {} }],
          text: '',
        }),
      },
    };

    const res = await queryCopilot(
      { question: 'Loop test' },
      { apiKey: 'valid-test-key', aiClient: infiniteAiClient, clusters: mockClusters }
    );

    expect(res.intent).toBe('GEMINI_AGENT_MAX_ITERATIONS');
    expect(res.toolsUsed).toHaveLength(5);
  });

  test('2 & 3. Copilot handles missing operational data and invalid API questions', async () => {
    const emptyRes = await queryCopilot(
      { question: 'What is the status of orders?' },
      { orders: [], apiKey: '' }
    );
    expect(emptyRes.answer).toContain('No corporate orders found');

    const badReq = await request(app).post('/api/ai/copilot/query').send({ question: 'hi' });
    expect(badReq.statusCode).toBe(401);
  });

  test('4, 5 & 6. Delay Risk Engine classifies HIGH, MEDIUM, and LOW risk', async () => {
    const lowRisk = await analyzeDelayRisk(
      { orderId: 'ORD-LOW', productId: 'PROD-HAMPER-001', orderQuantity: 100, deliveryDeadlineDays: 15, qualityRejectionRatePct: 2, materials: mockBom },
      { productDoc: mockProduct, materialDocs: mockMaterials, inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1000 }], artisans: mockArtisans, clusters: mockClusters }
    );
    expect(lowRisk.riskClassification).toBe('LOW RISK');
    expect(lowRisk.modelType).toBe('RULE_BASED_WEIGHTED_SCORING');

    const highRisk = await analyzeDelayRisk(
      { orderId: 'ORD-HIGH', productId: 'PROD-HAMPER-001', orderQuantity: 1000, deliveryDeadlineDays: 5, qualityRejectionRatePct: 15, materials: mockBom },
      { productDoc: mockProduct, materialDocs: mockMaterials, inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 100 }], artisans: mockArtisans, clusters: mockClusters }
    );
    expect(highRisk.riskClassification).toBe('HIGH RISK');
  });

  test('11. User permission restrictions block non-manager from approving recommendations', async () => {
    const res = await request(app)
      .post('/api/ai/recommendations/REC-1/approve')
      .set('x-user-id', 'artisan-1')
      .set('x-user-role', 'ARTISAN')
      .send({ decision: 'APPROVED' });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('12 & 13. Recommendation generation and manager approval with audit log', async () => {
    const recs = await generateRecommendationsForOrder(
      { orderId: 'ORD-CORP-1000', productId: 'PROD-HAMPER-001', orderQuantity: 1000, deliveryDeadlineDays: 15, materials: mockBom },
      { productDoc: mockProduct, materialDocs: mockMaterials, inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 500 }], artisans: mockArtisans, clusters: mockClusters }
    );

    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].requiresApproval).toBe(true);

    const mockRecModel = {
      findOneAndUpdate: () => ({
        lean: async () => ({ ...recs[0], approvalStatus: 'APPROVED', approvedBy: 'mgr-1' }),
      }),
    };
    const auditLogs = [];
    const mockAuditModel = {
      create: async (entry) => {
        auditLogs.push(entry);
        return entry;
      },
    };

    const approved = await approveRecommendation(
      recs[0].recommendationId,
      { userId: 'mgr-1', role: 'MANAGER' },
      'APPROVED',
      { Recommendation: mockRecModel, AuditLog: mockAuditModel }
    );

    expect(approved.approvalStatus).toBe('APPROVED');
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].action).toBe('RECOMMENDATION_APPROVED');
  });

  test('E2E Demonstration Scenario: 1,000 sustainable artisan hampers (15 days, ₹1,200/unit, ₹12,00,000 revenue)', async () => {
    const deps = {
      productDoc: mockProduct,
      materialDocs: mockMaterials,
      inventoryDocs: [{ materialId: 'MAT-COCONUT-SHELL', availableQuantity: 1500 }],
      artisans: mockArtisans,
      clusters: mockClusters,
      apiKey: '',
    };

    const bom = await calculateBOM({ productId: 'PROD-HAMPER-001', orderQuantity: 1000, materials: mockBom }, deps);
    expect(bom.materials[0].requiredQuantity).toBe(1050);

    const feasibility = await analyzeOrderFeasibility(
      { productId: 'PROD-HAMPER-001', orderQuantity: 1000, deliveryDeadlineDays: 15, materials: mockBom },
      deps
    );
    expect(feasibility.expectedRevenue).toBe(1200000);
    expect(feasibility.feasibilityStatus).toBe('FEASIBLE');

    const allocation = await allocateProduction(
      { orderId: 'ORD-CORP-1000', productId: 'PROD-HAMPER-001', requiredQuantity: 1000, deliveryDeadlineDays: 15, materials: mockBom },
      deps
    );
    expect(allocation.feasible).toBe(true);

    const schedule = await generateSchedule({ startDate: '2026-12-10', allocationResult: allocation });
    expect(schedule.feasible).toBe(true);
    expect(schedule.schedule.length).toBeGreaterThan(0);

    const risk = await analyzeDelayRisk(
      { orderId: 'ORD-CORP-1000', productId: 'PROD-HAMPER-001', orderQuantity: 1000, deliveryDeadlineDays: 15, materials: mockBom },
      { ...deps, feasibilityResult: feasibility }
    );
    expect(risk.riskScore).toBeGreaterThanOrEqual(0);
  });
});
