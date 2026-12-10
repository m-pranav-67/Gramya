const asyncHandler = require("../utils/asyncHandler");
const { getIntegrationStatus, invoke } = require("../services/aiIntegrationService");

const getStatus = (req, res) => {
  res.json({
    success: true,
    message: "AI integration status retrieved.",
    data: getIntegrationStatus(),
  });
};

const invokeCapability = asyncHandler(async (req, res) => {
  const result = await invoke(req.body);
  res.json({ success: true, message: "AI capability completed.", data: result });
});

module.exports = { getStatus, invokeCapability };
