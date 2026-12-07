const teamService = require('../services/team.service');

const listTeams = async (req, res, next) => {
  try {
    const teams = await teamService.listTeams();
    res.status(200).json({ success: true, data: { teams }, message: 'Teams retrieved' });
  } catch (err) {
    next(err);
  }
};

const createTeam = async (req, res, next) => {
  try {
    const team = await teamService.createTeam(req.body);
    res.status(201).json({ success: true, data: { team }, message: 'Team created' });
  } catch (err) {
    next(err);
  }
};

const updateTeam = async (req, res, next) => {
  try {
    const team = await teamService.updateTeam(req.params.id, req.body);
    res.status(200).json({ success: true, data: { team }, message: 'Team updated' });
  } catch (err) {
    next(err);
  }
};

const deleteTeam = async (req, res, next) => {
  try {
    await teamService.deleteTeam(req.params.id);
    res.status(200).json({ success: true, data: null, message: 'Team deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { listTeams, createTeam, updateTeam, deleteTeam };
