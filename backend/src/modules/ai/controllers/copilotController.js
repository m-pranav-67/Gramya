const { queryCopilot } = require('../services/copilotService');

async function handleCopilotQuery(req, res, next) {
  try {
    const { question, context, history } = req.body || {};
    if (!question || typeof question !== 'string' || question.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'question is required and must be a non-empty string (min 3 characters).',
      });
    }

    const data = await queryCopilot({
      question: question.trim(),
      context: context || {},
      history: Array.isArray(history) ? history : [],
      user: req.user,
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleCopilotQuery,
};
