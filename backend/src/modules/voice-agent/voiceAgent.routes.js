const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { aiLimiter } = require('../../middleware/rateLimit');
const { handleVoiceQuery, handleVoiceAudioQuery, handleVoiceTts, handleUpdateLanguagePreference } = require('./voiceAgent.controller');

const router = express.Router();
router.use(authenticate);

router.post('/query', aiLimiter, handleVoiceQuery);
router.post('/audio', aiLimiter, handleVoiceAudioQuery);
router.post('/tts', aiLimiter, handleVoiceTts);
router.patch('/language', handleUpdateLanguagePreference);

module.exports = router;
