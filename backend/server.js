const { getConfig } = require("./src/config/env");
const connectDatabase = require("./src/config/db");
const createApp = require("./src/app");

async function startServer() {
  const config = getConfig();
  await connectDatabase(config.mongoUri);

  const app = createApp({ clientUrl: config.clientUrl });
  const server = app.listen(config.port, "0.0.0.0", () => {
    console.log(`GRAMYA API listening on port ${config.port}.`);
  });

  const shutdown = () => {
    server.close(() => {
      const mongoose = require("mongoose");
      mongoose.disconnect().finally(() => process.exit(0));
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("GRAMYA API startup failed.", {
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
    });
    process.exitCode = 1;
  });
}

module.exports = { startServer };