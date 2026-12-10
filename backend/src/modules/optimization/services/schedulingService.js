const { allocateProduction } = require('./allocationService');

function addWorkingDays(startDate, workingDaysNeeded, nonWorkingWeekdays = [0]) {
  const current = new Date(startDate);
  let daysAdded = 0;

  while (nonWorkingWeekdays.includes(current.getUTCDay())) {
    current.setUTCDate(current.getUTCDate() + 1);
  }
  const actualStart = new Date(current);

  while (daysAdded < workingDaysNeeded - 1) {
    current.setUTCDate(current.getUTCDate() + 1);
    if (!nonWorkingWeekdays.includes(current.getUTCDay())) {
      daysAdded += 1;
    }
  }

  return {
    startDate: actualStart.toISOString().split('T')[0],
    expectedCompletionDate: current.toISOString().split('T')[0],
  };
}

/**
 * Generates a non-overlapping production schedule from an allocation plan.
 */
async function generateSchedule(input, deps = {}) {
  const {
    startDate = new Date().toISOString().split('T')[0],
    nonWorkingWeekdays = [0], // Sunday = 0
    existingAssignments = [], // [{ artisanId, startDate, endDate }]
    allocationResult,
  } = input;

  const allocation = allocationResult || (await allocateProduction(input, deps));

  if (!allocation.feasible) {
    return {
      orderId: allocation.orderId,
      productId: allocation.productId,
      feasible: false,
      status: 'INFEASIBLE',
      infeasibilityReasons: allocation.infeasibilityReasons,
      recommendations: allocation.recommendations,
      schedule: [],
    };
  }

  const artisanBusyMap = new Map();
  for (const existing of existingAssignments) {
    const prevEnd = artisanBusyMap.get(existing.artisanId);
    const endMs = Date.parse(existing.endDate);
    if (!Number.isNaN(endMs) && (!prevEnd || endMs > prevEnd)) {
      artisanBusyMap.set(existing.artisanId, endMs);
    }
  }

  const schedule = allocation.artisanAllocations.map((item, idx) => {
    let taskStart = new Date(startDate);
    const busyUntilMs = artisanBusyMap.get(item.artisanId);
    if (busyUntilMs && taskStart.getTime() <= busyUntilMs) {
      taskStart = new Date(busyUntilMs);
      taskStart.setUTCDate(taskStart.getUTCDate() + 1);
    }

    const { startDate: actualStart, expectedCompletionDate } = addWorkingDays(
      taskStart,
      item.expectedWorkingDays,
      nonWorkingWeekdays
    );

    artisanBusyMap.set(item.artisanId, Date.parse(expectedCompletionDate));

    const dailyProductionTarget = Math.ceil(
      item.assignedQuantity / Math.max(1, item.expectedWorkingDays)
    );

    return {
      taskId: `TASK-${allocation.orderId}-${String(idx + 1).padStart(3, '0')}`,
      orderId: allocation.orderId,
      productId: allocation.productId,
      artisanId: item.artisanId,
      artisanName: item.artisanName,
      clusterId: item.clusterId,
      assignedQuantity: item.assignedQuantity,
      startDate: actualStart,
      expectedCompletionDate,
      dailyProductionTarget,
      taskStatus: 'SCHEDULED',
    };
  });

  const latestCompletion = schedule.reduce(
    (latest, t) => (t.expectedCompletionDate > latest ? t.expectedCompletionDate : latest),
    startDate
  );

  return {
    orderId: allocation.orderId,
    productId: allocation.productId,
    feasible: true,
    status: 'SCHEDULED',
    startDate,
    estimatedCompletionDate: latestCompletion,
    totalTasks: schedule.length,
    schedule,
  };
}

module.exports = {
  generateSchedule,
};
