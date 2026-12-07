const express = require('express');
const {
  listContacts,
  createContact,
  updateContact,
  deleteContact,
} = require('../controllers/contact.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', listContacts);
router.post('/', createContact);
router.patch('/:id', updateContact);
router.delete('/:id', authorize('Admin', 'Sales Manager', 'Sales Representative'), deleteContact);

module.exports = router;
