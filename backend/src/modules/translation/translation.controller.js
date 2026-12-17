const asyncHandler = require('../../utils/asyncHandler');
const { translateBatch } = require('./translation.service');

const handleTranslateBatch = asyncHandler(async (req, res) => {
  const { texts, sourceLang = 'en', targetLang } = req.body || {};
  const data = await translateBatch({ texts, sourceLang, targetLang });
  res.status(200).json({ success: true, data });
});

module.exports = { handleTranslateBatch };
