const cors = require("cors");
const express = require("express");
const errorHandler = require("./middleware/errorHandler");
const AppError = require("./utils/AppError");
const authRoutes = require("./routes/authRoutes");
const healthRoutes = require("./routes/healthRoutes");
const resourceRoutes = require("./routes/resourceRoutes");
const inventoryRoutes = require("./routes/inventoryRoutes");
const orderRoutes = require("./routes/orderRoutes");
const productionRoutes = require("./routes/productionRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const earningRoutes = require("./routes/earningRoutes");
const procurementRoutes = require("./routes/procurementRoutes");
const qualityRoutes = require("./routes/qualityRoutes");
const batchRoutes = require("./routes/batchRoutes");
const dispatchRoutes = require("./routes/dispatchRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const whatsappRoutes = require("./routes/whatsappRoutes");
const aiRoutes = require("./routes/aiRoutes");
const kalaiAiRoutes = require("./modules/ai/routes/aiRoutes");
const optimizationRoutes = require("./modules/optimization/routes/optimizationRoutes");
const mcpRoutes = require("./modules/mcp/mcpRoutes");
const voiceAgentRoutes = require("./modules/voice-agent/voiceAgent.routes");
const translationRoutes = require("./modules/translation/translation.routes");
const { aiLimiter } = require("./middleware/rateLimit");

function createApp(options = {}) {
  const app = express();
  const clientUrl = options.clientUrl || process.env.CLIENT_URL || "";

  app.disable("x-powered-by");
  app.use(cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || !clientUrl || origin === clientUrl) return callback(null, true);
      return callback(new AppError("Origin is not allowed by CORS.", 403));
    },
  }));
  app.use(express.json({ limit: "1mb" }));

  // Health endpoints
  app.get("/health", (req, res) => {
    res.status(200).json({ success: true, message: "KALAI360 Backend API is running" });
  });
  app.use("/api/v1/health", healthRoutes);

  // Core ERP routes (integration branch)
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/clusters", resourceRoutes.clusters);
  app.use("/api/v1/artisans", resourceRoutes.artisans);
  app.use("/api/v1/products", resourceRoutes.products);
  app.use("/api/v1/bom", resourceRoutes.bom);
  app.use("/api/v1/inventory", inventoryRoutes);
  app.use("/api/v1/orders", orderRoutes);
  app.use("/api/v1/production", productionRoutes);
  app.use("/api/v1/quality", qualityRoutes);
  app.use("/api/v1/attendance", attendanceRoutes);
  app.use("/api/v1/earnings", earningRoutes);
  app.use("/api/v1/procurement", procurementRoutes);
  app.use("/api/v1/batches", batchRoutes);
  app.use("/api/v1/dispatch", dispatchRoutes);
  app.use("/api/v1/reviews", reviewRoutes);
  app.use("/api/v1/whatsapp", whatsappRoutes);
  app.use("/api/v1/ai", aiRoutes);

  // KALAI360 AI & Optimization module routes (AI-optimization branch)
  app.use("/api/ai", aiLimiter, kalaiAiRoutes);
  app.use("/api/optimization", optimizationRoutes);
  app.use("/api/mcp", mcpRoutes);
  app.use("/api/v1/voice-agent", voiceAgentRoutes);
  app.use("/api/v1/translate", translationRoutes);

  // 404 handler
  app.use((req, res) => res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    data: null,
  }));

  app.use(errorHandler);

  return app;
}

const defaultApp = createApp();

// Support both `const createApp = require("./app"); createApp(opts)`
// and `const app = require("./app");` (used by supertest & src/server.js)
function appOrCreateApp(reqOrOptions, res, next) {
  if (res && typeof res.setHeader === "function") {
    return defaultApp(reqOrOptions, res, next);
  }
  return createApp(reqOrOptions);
}

Object.setPrototypeOf(appOrCreateApp, defaultApp);

module.exports = appOrCreateApp;
