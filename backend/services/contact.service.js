const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeContact } = require('../utils/contactSerializer');
const { escapeRegex, parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const hasOpenLeadsForContact = async (contactId) =>
  Boolean(
    await Lead.exists({
      contact: contactId,
      stage: { $nin: Lead.TERMINAL_STAGES },
    })
  );

const ensureActiveCompany = async (companyId) => {
  if (!companyId) {
    throw new AppError('Company is required', 400);
  }
  const company = await Company.findById(companyId).lean();
  if (!company) {
    throw new AppError('Company not found', 404);
  }
  if (company.archived) {
    throw new AppError('Cannot link contact to an archived company', 400);
  }
  return company;
};

const listContacts = async ({ page = 1, limit = 20, search, companyId, includeArchived }) => {
  const { pageNum, limitNum, skip } = parsePagination(page, limit);
  const filter = {};
  const showArchived = includeArchived === 'true';

  if (!showArchived) {
    const archivedCompanies = await Company.find({ archived: true }).select('_id').lean();
    const archivedIds = archivedCompanies.map((c) => String(c._id));

    if (companyId) {
      if (archivedIds.includes(String(companyId))) {
        return {
          contacts: [],
          pagination: buildPaginationMeta(0, pageNum, limitNum),
        };
      }
      filter.company = companyId;
    } else if (archivedIds.length) {
      filter.company = { $nin: archivedIds };
    }
  } else if (companyId) {
    filter.company = companyId;
  }

  if (typeof search === 'string' && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }, { jobTitle: pattern }];
  }

  const [contacts, total] = await Promise.all([
    Contact.find(filter)
      .populate('company', 'name archived')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Contact.countDocuments(filter),
  ]);

  return {
    contacts: contacts.map(sanitizeContact),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const createContact = async ({ company, name, email, phone = '', jobTitle = '' }) => {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!trimmedName || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('Valid contact name and email are required', 400);
  }

  const companyDoc = await ensureActiveCompany(company);

  const existing = await Contact.find({ email: normalizedEmail }).lean();
  if (existing.length) {
    throw new AppError('Contact email already exists', 409);
  }

  const contact = await Contact.create({
    company: companyDoc._id,
    name: trimmedName,
    email: normalizedEmail,
    phone: typeof phone === 'string' ? phone.trim() : '',
    jobTitle: typeof jobTitle === 'string' ? jobTitle.trim() : '',
  });

  const contactObj = typeof contact.toObject === 'function' ? contact.toObject() : contact;
  emitCacheInvalidation(['contacts', 'companies'], { entityId: contact._id });
  return sanitizeContact({
    ...contactObj,
    company: { _id: companyDoc._id, name: companyDoc.name, archived: companyDoc.archived },
  });
};

const updateContact = async (contactId, payload = {}) => {
  const contact = await Contact.findById(contactId);
  if (!contact) {
    throw new AppError('Contact not found', 404);
  }

  if (payload.company !== undefined && String(payload.company) !== String(contact.company)) {
    const nextCompany = await ensureActiveCompany(payload.company);
    contact.company = nextCompany._id;
  }

  if (payload.name !== undefined) {
    const trimmed = typeof payload.name === 'string' ? payload.name.trim() : '';
    if (!trimmed) throw new AppError('Contact name cannot be empty', 400);
    contact.name = trimmed;
  }

  if (payload.email !== undefined) {
    const normalized = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (!EMAIL_REGEX.test(normalized)) {
      throw new AppError('Valid email is required', 400);
    }
    if (normalized !== contact.email) {
      const duplicate = await Contact.findOne({
        email: normalized,
        _id: { $ne: contact._id },
      }).lean();
      if (duplicate) {
        throw new AppError('A contact with this email already exists', 409);
      }
    }
    contact.email = normalized;
  }

  if (payload.phone !== undefined) {
    contact.phone = typeof payload.phone === 'string' ? payload.phone.trim() : '';
  }

  if (payload.jobTitle !== undefined) {
    contact.jobTitle = typeof payload.jobTitle === 'string' ? payload.jobTitle.trim() : '';
  }

  await contact.save();
  const companyDoc = await Company.findById(contact.company).lean();
  const contactObj = typeof contact.toObject === 'function' ? contact.toObject() : contact;
  emitCacheInvalidation(['contacts', 'companies'], { entityId: contact._id });
  return sanitizeContact({
    ...contactObj,
    company: companyDoc
      ? { _id: companyDoc._id, name: companyDoc.name, archived: companyDoc.archived }
      : contactObj.company,
  });
};

const deleteContact = async (contactId) => {
  const contact = await Contact.findById(contactId).lean();
  if (!contact) {
    throw new AppError('Contact not found', 404);
  }

  if (await hasOpenLeadsForContact(contact._id)) {
    throw new AppError('Cannot delete contact with open leads linked to it', 400);
  }

  await Contact.findByIdAndDelete(contact._id);
  emitCacheInvalidation(['contacts', 'companies'], { entityId: contact._id });
};

module.exports = { listContacts, createContact, updateContact, deleteContact };
