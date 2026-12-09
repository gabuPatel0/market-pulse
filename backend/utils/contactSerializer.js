const { formatRef } = require('./refSerializer');

const sanitizeContact = (contact) => {
  const company = formatRef(contact.company, ['name', 'archived']);
  if (company && typeof company === 'object') {
    company.archived = Boolean(company.archived);
  }

  return {
    id: String(contact._id),
    company,
    name: contact.name,
    email: contact.email,
    phone: contact.phone || '',
    jobTitle: contact.jobTitle || '',
    createdAt: contact.createdAt,
    updatedAt: contact.updatedAt,
  };
};

module.exports = { sanitizeContact };
