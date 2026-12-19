const Task = require('../models/Task');
const rules = require('../config/rules');
const notificationService = require('../services/notification.service');
const { logEvent, nowNs, elapsedMs, roundMs } = require('../utils/latencyLogger');

const processDueSoonTasks = async () => {
  const start = nowNs();
  const now = new Date();
  const cutoff = new Date(now.getTime() + rules.taskDueSoonHours * 60 * 60 * 1000);

  const dueTasks = await Task.find({
    status: { $ne: 'completed' },
    dueSoonNotified: false,
    dueDate: { $gte: now, $lte: cutoff },
  }).lean();

  let notifiedCount = 0;
  for (const task of dueTasks) {
    const claimed = await Task.findOneAndUpdate(
      { _id: task._id, dueSoonNotified: false },
      { $set: { dueSoonNotified: true } },
      { new: true }
    );
    if (claimed) {
      await notificationService.onTaskDueSoon(claimed);
      notifiedCount += 1;
    }
  }

  const ms = roundMs(elapsedMs(start));
  if (
    rules.latency.enabled &&
    (ms >= rules.latency.slowRequestMs || notifiedCount > 0 || dueTasks.length > 0)
  ) {
    logEvent(ms >= rules.latency.slowRequestMs ? 'warn' : 'info', 'job.taskDueSoon', {
      ms,
      dueCount: dueTasks.length,
      notifiedCount,
    });
  }

  return notifiedCount;
};

const startTaskDueSoonScheduler = () => {
  if (process.env.NODE_ENV === 'test') return null;

  const intervalMinutes = Number.parseInt(process.env.TASK_CHECK_INTERVAL_MINUTES, 10) || 5;

  processDueSoonTasks().catch((err) => {
    console.error(`Startup task due-soon check failed: ${err.message}`);
  });

  return setInterval(
    () => {
      processDueSoonTasks().catch((err) => {
        console.error(`Scheduled task due-soon check failed: ${err.message}`);
      });
    },
    intervalMinutes * 60 * 1000
  );
};

module.exports = { processDueSoonTasks, startTaskDueSoonScheduler };
