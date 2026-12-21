const Note = require('../models/Note');
const Lead = require('../models/Lead');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const leadService = require('./lead.service');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeNote } = require('../utils/noteSerializer');
const { parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const populateNoteQuery = (query) =>
  query
    .populate('author', 'name email role')
    .populate('company', 'name')
    .populate('lead', 'title stage')
    .populate('contact', 'name email');

const listNotes = async (
  { companyId, leadId, contactId, type, page = 1, limit = 20 },
  user = null
) => {
  const filter = {};
  if (companyId) filter.company = companyId;
  if (leadId) {
    if (user) {
      const leadDoc = await Lead.findById(leadId).lean();
      if (!leadDoc) {
        throw new AppError('Lead not found', 404);
      }
      await leadService.assertLeadVisible(leadDoc, user);
    }
    filter.lead = leadId;
  }
  if (contactId) filter.contact = contactId;
  if (type && Note.TYPES.includes(type)) filter.type = type;

  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const [notes, total] = await Promise.all([
    populateNoteQuery(Note.find(filter)).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Note.countDocuments(filter),
  ]);

  return {
    notes: notes.map(sanitizeNote),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const createNote = async (user, payload = {}) => {
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  const type = payload.type || 'note';

  if (!text) {
    throw new AppError('Note text is required', 400);
  }
  if (!Note.TYPES.includes(type)) {
    throw new AppError('Invalid note type', 400);
  }

  let companyId = payload.company || null;
  let leadId = payload.lead || null;
  let contactId = payload.contact || null;

  if (!companyId && !leadId && !contactId) {
    throw new AppError('At least one target (company, lead, or contact) is required', 400);
  }

  if (leadId) {
    const leadDoc = await Lead.findById(leadId).lean();
    if (!leadDoc) {
      throw new AppError('Lead not found', 404);
    }
    await leadService.assertLeadVisible(leadDoc, user);
    companyId = companyId || String(leadDoc.company);
    if (!contactId && leadDoc.contact) {
      contactId = String(leadDoc.contact);
    }
  }

  if (contactId) {
    const contactDoc = await Contact.findById(contactId).lean();
    if (!contactDoc) {
      throw new AppError('Contact not found', 404);
    }
    companyId = companyId || String(contactDoc.company);
  }

  if (companyId) {
    const companyDoc = await Company.findById(companyId).lean();
    if (!companyDoc) {
      throw new AppError('Company not found', 404);
    }
  }

  const note = await Note.create({
    author: String(user.id || user._id),
    company: companyId,
    lead: leadId,
    contact: contactId,
    type,
    text,
  });

  emitCacheInvalidation(['notes', 'leads', 'companies']);

  const populated = await populateNoteQuery(Note.findById(note._id)).lean();
  return sanitizeNote(populated);
};

const deleteNote = async (noteId, user) => {
  const note = await Note.findById(noteId).lean();
  if (!note) {
    throw new AppError('Note not found', 404);
  }

  const callerId = String(user.id || user._id);
  if (String(note.author) !== callerId && user.role !== 'Admin') {
    throw new AppError('Forbidden: only the author or an Admin can delete this note', 403);
  }

  await Note.findByIdAndDelete(note._id);
  emitCacheInvalidation(['notes', 'leads', 'companies']);
};

module.exports = { listNotes, createNote, deleteNote };
