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
const aiRoutes = require("./routes/aiRoutes");

function createApp(options = {}) {
  const app = express();
  const clientUrl = options.clientUrl || process.env.CLIENT_URL || "";

  app.disable("x-powered-by");
  app.use(cors({
    origin(origin, callback) {
      if (!origin || origin === clientUrl) return callback(null, true);
      return callback(new AppError("Origin is not allowed by CORS.", 403));
    },
  }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api/v1/health", healthRoutes);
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
  app.use("/api/v1/ai", aiRoutes);
  app.use((req, res) => res.status(404).json({
    success: false,
    message: "Route not found.",
    data: null,
  }));
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
