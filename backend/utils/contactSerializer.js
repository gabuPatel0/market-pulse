const sanitizeContact = (contact) => {
  const companyRef = contact.company;
  const company =
    companyRef && typeof companyRef === 'object' && companyRef.name
      ? {
          id: String(companyRef._id),
          name: companyRef.name,
          archived: Boolean(companyRef.archived),
        }
      : companyRef
        ? String(companyRef)
        : null;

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
