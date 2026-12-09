const contactService = require('../services/contact.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listContacts = asyncHandler(async (req, res) => {
  const data = await contactService.listContacts(req.query);
  respond(res, 200, data, 'Contacts retrieved');
});

const createContact = asyncHandler(async (req, res) => {
  const contact = await contactService.createContact(req.body);
  respond(res, 201, { contact }, 'Contact created');
});

const updateContact = asyncHandler(async (req, res) => {
  const contact = await contactService.updateContact(req.params.id, req.body);
  respond(res, 200, { contact }, 'Contact updated');
});

const deleteContact = asyncHandler(async (req, res) => {
  await contactService.deleteContact(req.params.id);
  respond(res, 200, null, 'Contact deleted');
});

module.exports = { listContacts, createContact, updateContact, deleteContact };
