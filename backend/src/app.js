const express = require('express');
const cors = require('cors');
const aiRoutes = require('./modules/ai/routes/aiRoutes');
const optimizationRoutes = require('./modules/optimization/routes/optimizationRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'KALAI360 Backend API is running' });
});

app.use('/api/ai', aiRoutes);
app.use('/api/optimization', optimizationRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized error handler
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

module.exports = app;
