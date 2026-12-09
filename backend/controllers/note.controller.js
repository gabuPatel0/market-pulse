const noteService = require('../services/note.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listNotes = asyncHandler(async (req, res) => {
  const data = await noteService.listNotes(req.query, req.user);
  respond(res, 200, data, 'Notes retrieved');
});

const createNote = asyncHandler(async (req, res) => {
  const note = await noteService.createNote(req.user, req.body);
  respond(res, 201, { note }, 'Note created');
});

const deleteNote = asyncHandler(async (req, res) => {
  await noteService.deleteNote(req.params.id, req.user);
  respond(res, 200, null, 'Note deleted');
});

module.exports = { listNotes, createNote, deleteNote };
