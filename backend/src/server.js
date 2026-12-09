require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function startServer() {
  if (process.env.MONGODB_URI) {
    try {
      await connectDB();
      console.log('Connected to MongoDB Atlas');
    } catch (err) {
      console.warn('MongoDB Atlas connection failed:', err.message);
      console.warn('Starting Express server without active database connection.');
    }
  } else {
    console.warn('MONGODB_URI not set. Starting server without database connection.');
  }

  app.listen(PORT, () => {
    console.log(`KALAI360 AI Backend listening on port ${PORT}`);
  });
}

startServer();
