require("dotenv").config();

const REQUIRED_VARIABLES = [
  "PORT",
  "MONGODB_URI",
  "JWT_SECRET",
  "CLIENT_URL",
  "AI_SERVICE_URL",
];

function getConfig() {
  const missing = REQUIRED_VARIABLES.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const port = Number(process.env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  if (process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long.");
  }

  for (const key of ["CLIENT_URL", "AI_SERVICE_URL"]) {
    let parsed;
    try {
      parsed = new URL(process.env[key]);
    } catch {
      throw new Error(`${key} must be a valid URL.`);
    }
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error(`${key} must be an HTTP(S) URL without embedded credentials.`);
    }
  }

  if (!/^mongodb(\+srv)?:\/\//i.test(process.env.MONGODB_URI)) {
    throw new Error("MONGODB_URI must be a MongoDB connection string.");
  }

  return {
    port,
    mongoUri: process.env.MONGODB_URI,
    jwtSecret: process.env.JWT_SECRET,
    clientUrl: process.env.CLIENT_URL,
    aiServiceUrl: process.env.AI_SERVICE_URL,
    nodeEnv: process.env.NODE_ENV || "development",
  };
}

module.exports = { getConfig };
