const asyncHandler = require('../../utils/asyncHandler');
const { processVoiceCommand, transcribeAudioBuffer, synthesizeSpeech, SUPPORTED_LANGUAGES } = require('./voiceAgent.service');
const User = require('../../models/User');

const handleVoiceQuery = asyncHandler(async (req, res) => {
  const { transcript, language, toolName, args, confirmationToken } = req.body || {};
  const data = await processVoiceCommand({
    transcript,
    language: language || req.user.preferredLanguage || 'en-IN',
    toolName,
    args,
    confirmationToken,
    user: req.user,
  });
  res.status(200).json({ success: true, data });
});

const handleUpdateLanguagePreference = asyncHandler(async (req, res) => {
  const { language } = req.body || {};
  if (!SUPPORTED_LANGUAGES.includes(language)) {
    return res.status(400).json({ success: false, message: 'Unsupported language code.' });
  }
  await User.findByIdAndUpdate(req.user._id, { $set: { preferredLanguage: language } });
  return res.status(200).json({ success: true, data: { preferredLanguage: language } });
});

const handleVoiceAudioQuery = asyncHandler(async (req, res) => {
  const { audioBase64, mimeType, language } = req.body || {};
  const stt = await transcribeAudioBuffer({ audioBase64, mimeType });
  const data = await processVoiceCommand({
    transcript: stt.transcript,
    language: stt.detectedLanguage || language || req.user.preferredLanguage || 'en-IN',
    user: req.user,
  });
  res.status(200).json({
    success: true,
    data: {
      ...data,
      transcript: stt.transcript,
      detectedLanguage: stt.detectedLanguage,
      languageProbability: stt.languageProbability,
    },
  });
});

const handleVoiceTts = asyncHandler(async (req, res) => {
  const { text, language } = req.body || {};
  const data = await synthesizeSpeech({
    text,
    language: language || req.user.preferredLanguage || 'ta-IN',
  });
  res.status(200).json({ success: true, data });
});

module.exports = { handleVoiceQuery, handleVoiceAudioQuery, handleVoiceTts, handleUpdateLanguagePreference };
