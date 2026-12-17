const AuditLog = require('../../models/AuditLog');

async function logVoiceAction({ userId, role, toolName, action, params, result, confirmationStatus, correlationId }, deps = {}) {
  try {
    const AuditModel = deps.AuditLog || AuditLog;
    await AuditModel.create({
      actor: userId,
      action: `VOICE_AGENT_${action}`,
      resource: toolName,
      details: {
        role,
        toolName,
        params,
        result,
        confirmationStatus,
        correlationId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    // Non-blocking audit log fallback
  }
}

module.exports = { logVoiceAction };
