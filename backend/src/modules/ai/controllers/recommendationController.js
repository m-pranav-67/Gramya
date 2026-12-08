const {
  listRecommendations,
  approveRecommendation,
} = require('../services/recommendationService');

async function handleGetRecommendations(req, res, next) {
  try {
    const filter = req.query.orderId ? { orderId: req.query.orderId } : {};
    const data = await listRecommendations(filter);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function handleApproveRecommendation(req, res, next) {
  try {
    const { id } = req.params;
    const decision = req.body?.decision === 'REJECTED' ? 'REJECTED' : 'APPROVED';
    const data = await approveRecommendation(id, req.user, decision);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleGetRecommendations,
  handleApproveRecommendation,
};
