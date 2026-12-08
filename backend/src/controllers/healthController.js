const mongoose = require("mongoose");

function getHealth(req, res) {
  return res.status(200).json({
    success: true,
    message: "Service is available.",
    data: {
      status: "ok",
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    },
  });
}

module.exports = { getHealth };
