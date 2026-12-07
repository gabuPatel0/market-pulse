const taskService = require('../services/task.service');

const listTasks = async (req, res, next) => {
  try {
    const data = await taskService.listTasks(req.user, req.query);
    res.status(200).json({ success: true, data, message: 'Tasks retrieved' });
  } catch (err) {
    next(err);
  }
};

const createTask = async (req, res, next) => {
  try {
    const task = await taskService.createTask(req.user, req.body);
    res.status(201).json({ success: true, data: { task }, message: 'Task created' });
  } catch (err) {
    next(err);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const task = await taskService.updateTask(req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data: { task }, message: 'Task updated' });
  } catch (err) {
    next(err);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    await taskService.deleteTask(req.params.id, req.user);
    res.status(200).json({ success: true, data: null, message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { listTasks, createTask, updateTask, deleteTask };
