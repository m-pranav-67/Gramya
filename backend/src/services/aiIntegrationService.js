const AppError = require("../utils/AppError");

function getIntegrationStatus() {
  return {
    configured: Boolean(process.env.AI_SERVICE_URL),
    contractConfigured: false,
    callable: false,
    message: "No AI endpoint contract is present; the backend makes no AI service calls.",
  };
}

async function invoke() {
  throw new AppError(
    "AI integration is not active. The AI service endpoint and request/response contract must be supplied by Member 3.",
    501,
  );
}

module.exports = { getIntegrationStatus, invoke };
