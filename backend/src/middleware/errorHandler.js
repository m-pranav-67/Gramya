function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const clientError = error.name === "ValidationError"
    || error.name === "CastError"
    || error.type === "entity.parse.failed";
  const statusCode = error.statusCode
    || (error.code === 11000 ? 409 : 0)
    || (clientError ? 400 : 0)
    || (error.status >= 400 && error.status < 500 ? error.status : 500);
  const message = statusCode >= 500 ? "An unexpected server error occurred." : error.message;
  if (statusCode >= 500) {
    console.error("Request failed with an internal server error.");
  }

  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
  });
}

module.exports = errorHandler;
