const teamService = require('../services/team.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listTeams = asyncHandler(async (req, res) => {
  const teams = await teamService.listTeams();
  respond(res, 200, { teams }, 'Teams retrieved');
});

const createTeam = asyncHandler(async (req, res) => {
  const team = await teamService.createTeam(req.body);
  respond(res, 201, { team }, 'Team created');
});

const updateTeam = asyncHandler(async (req, res) => {
  const team = await teamService.updateTeam(req.params.id, req.body);
  respond(res, 200, { team }, 'Team updated');
});

const deleteTeam = asyncHandler(async (req, res) => {
  await teamService.deleteTeam(req.params.id);
  respond(res, 200, null, 'Team deleted');
});

module.exports = { listTeams, createTeam, updateTeam, deleteTeam };
