const AppError = require("../utils/AppError");

function assertProcurementReviewAllowed(request, actorId) {
  if (request.status !== "PENDING_APPROVAL") {
    throw new AppError("Procurement request has already been reviewed.", 409);
  }
  if (String(request.requestedBy) === String(actorId)) {
    throw new AppError("The requester cannot approve or reject their own procurement request.", 403);
  }
}

function assertEarningCanBePaid(status) {
  if (status !== "APPROVED") {
    throw new AppError("Only an approved earning can be marked paid.", 409);
  }
}

module.exports = { assertEarningCanBePaid, assertProcurementReviewAllowed };
