const noteService = require('../services/note.service');

const listNotes = async (req, res, next) => {
  try {
    const data = await noteService.listNotes(req.query, req.user);
    res.status(200).json({ success: true, data, message: 'Notes retrieved' });
  } catch (err) {
    next(err);
  }
};

const createNote = async (req, res, next) => {
  try {
    const note = await noteService.createNote(req.user, req.body);
    res.status(201).json({ success: true, data: { note }, message: 'Note created' });
  } catch (err) {
    next(err);
  }
};

const deleteNote = async (req, res, next) => {
  try {
    await noteService.deleteNote(req.params.id, req.user);
    res.status(200).json({ success: true, data: null, message: 'Note deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { listNotes, createNote, deleteNote };
