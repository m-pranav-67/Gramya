const express = require('express');
const mongoose = require('mongoose');
const { authenticate, authorizeRoles } = require('../../../middleware/authMiddleware');
const { handleCalculateBom } = require('../controllers/bomController');
const { handleCalculateCost } = require('../controllers/costController');
const { handleAnalyzeFeasibility } = require('../controllers/feasibilityController');
const { handleCopilotQuery } = require('../controllers/copilotController');
const { handleGetDelayRisks, handleAnalyzeDelayRisk } = require('../controllers/riskController');
const {
  handleGetRecommendations,
  handleApproveRecommendation,
} = require('../controllers/recommendationController');

const router = express.Router();

router.get('/health', (req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const dbStatus = dbStates[mongoose.connection.readyState] || 'unknown';

  return res.status(200).json({
    success: true,
    service: 'KALAI360 AI & Optimisation Module',
    status: 'healthy',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

router.post('/calculate-bom', handleCalculateBom);
router.post('/calculate-cost', handleCalculateCost);
router.post('/analyze-feasibility', handleAnalyzeFeasibility);

// Prompt 3: Copilot, Delay Risk & Recommendations
router.post('/copilot/query', authenticate, handleCopilotQuery);
router.get('/delay-risks', authenticate, handleGetDelayRisks);
router.post('/analyze-delay-risk', authenticate, handleAnalyzeDelayRisk);
router.get('/recommendations', authenticate, handleGetRecommendations);
router.post(
  '/recommendations/:id/approve',
  authenticate,
  authorizeRoles('MANAGER', 'ADMIN'),
  handleApproveRecommendation
);

module.exports = router;
