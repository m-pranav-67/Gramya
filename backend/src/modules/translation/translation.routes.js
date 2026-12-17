const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { aiLimiter } = require('../../middleware/rateLimit');
const { handleTranslateBatch } = require('./translation.controller');

const router = express.Router();
router.use(authenticate);
router.post('/', aiLimiter, handleTranslateBatch);

module.exports = router;
