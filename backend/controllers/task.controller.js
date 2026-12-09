const taskService = require('../services/task.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listTasks = asyncHandler(async (req, res) => {
  const data = await taskService.listTasks(req.user, req.query);
  respond(res, 200, data, 'Tasks retrieved');
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.user, req.body);
  respond(res, 201, { task }, 'Task created');
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.user, req.body);
  respond(res, 200, { task }, 'Task updated');
});

const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.params.id, req.user);
  respond(res, 200, null, 'Task deleted');
});

module.exports = { listTasks, createTask, updateTask, deleteTask };
