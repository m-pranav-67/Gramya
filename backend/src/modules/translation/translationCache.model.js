const mongoose = require('mongoose');

const translationCacheSchema = new mongoose.Schema({
  hash: { type: String, required: true, unique: true, index: true },
  sourceLang: { type: String, required: true },
  targetLang: { type: String, required: true },
  sourceText: { type: String, required: true },
  translatedText: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.models.TranslationCache || mongoose.model('TranslationCache', translationCacheSchema);
