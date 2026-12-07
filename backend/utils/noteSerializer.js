const { formatRef } = require('./leadSerializer');

const sanitizeNote = (note) => ({
  id: String(note._id),
  author: formatRef(note.author, ['name', 'email', 'role']),
  company: formatRef(note.company, ['name']),
  lead: formatRef(note.lead, ['title', 'stage']),
  contact: formatRef(note.contact, ['name', 'email']),
  type: note.type,
  text: note.text,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt,
});

module.exports = { sanitizeNote };
