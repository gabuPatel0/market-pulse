const express = require('express');
const { listNotes, createNote, deleteNote } = require('../controllers/note.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', listNotes);
router.post('/', createNote);
router.delete('/:id', deleteNote);

module.exports = router;
