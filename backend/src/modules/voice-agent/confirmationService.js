const crypto = require('crypto');

const pendingConfirmations = new Map();
const TTL_MS = 5 * 60 * 1000;

function createPendingConfirmation({ userId, toolName, args, summary }) {
  const token = crypto.randomBytes(16).toString('hex');
  pendingConfirmations.set(token, {
    userId: String(userId),
    toolName,
    args,
    summary,
    expiresAt: Date.now() + TTL_MS,
  });
  return { confirmationToken: token, summary };
}

function consumePendingConfirmation(token, userId) {
  const entry = pendingConfirmations.get(token);
  if (!entry) return null;
  pendingConfirmations.delete(token);
  if (Date.now() > entry.expiresAt || entry.userId !== String(userId)) {
    return null;
  }
  return entry;
}

module.exports = { createPendingConfirmation, consumePendingConfirmation };
