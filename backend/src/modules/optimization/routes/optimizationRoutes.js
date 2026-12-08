const express = require('express');
const {
  handleAllocate,
  handleSchedule,
  handleFulfilmentPlan,
  handleReplan,
  handleComparePlans,
} = require('../controllers/optimizationController');

const router = express.Router();

router.post('/allocate', handleAllocate);
router.post('/schedule', handleSchedule);
router.post('/fulfilment-plan', handleFulfilmentPlan);
router.post('/replan', handleReplan);
router.post('/compare-plans', handleComparePlans);

module.exports = router;
