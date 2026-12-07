const contactService = require('../services/contact.service');

const listContacts = async (req, res, next) => {
  try {
    const data = await contactService.listContacts(req.query);
    res.status(200).json({ success: true, data, message: 'Contacts retrieved' });
  } catch (err) {
    next(err);
  }
};

const createContact = async (req, res, next) => {
  try {
    const contact = await contactService.createContact(req.body);
    res.status(201).json({ success: true, data: { contact }, message: 'Contact created' });
  } catch (err) {
    next(err);
  }
};

const updateContact = async (req, res, next) => {
  try {
    const contact = await contactService.updateContact(req.params.id, req.body);
    res.status(200).json({ success: true, data: { contact }, message: 'Contact updated' });
  } catch (err) {
    next(err);
  }
};

const deleteContact = async (req, res, next) => {
  try {
    await contactService.deleteContact(req.params.id);
    res.status(200).json({ success: true, data: null, message: 'Contact deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { listContacts, createContact, updateContact, deleteContact };
