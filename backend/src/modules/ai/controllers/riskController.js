const { analyzeDelayRisk, getDelayRisksForOrders } = require('../services/delayRiskService');

async function handleGetDelayRisks(req, res, next) {
  try {
    const data = await getDelayRisksForOrders();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function handleAnalyzeDelayRisk(req, res, next) {
  try {
    const { productId, orderQuantity, deliveryDeadlineDays } = req.body || {};
    if (!productId || !orderQuantity || !deliveryDeadlineDays) {
      return res.status(400).json({
        success: false,
        message: 'productId, orderQuantity, and deliveryDeadlineDays are required.',
      });
    }
    const data = await analyzeDelayRisk(req.body);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleGetDelayRisks,
  handleAnalyzeDelayRisk,
};
