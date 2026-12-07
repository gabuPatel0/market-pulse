const mongoose = require('mongoose');

const NOTE_TYPES = ['note', 'call', 'email', 'meeting'];

const noteSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author is required'],
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
    },
    contact: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      default: null,
    },
    type: {
      type: String,
      enum: NOTE_TYPES,
      default: 'note',
    },
    text: {
      type: String,
      required: [true, 'Note text is required'],
      trim: true,
      maxlength: [2000, 'Note text must be at most 2000 characters'],
    },
  },
  {
    timestamps: true,
  }
);

noteSchema.index({ company: 1, createdAt: -1 });
noteSchema.index({ lead: 1, createdAt: -1 });
noteSchema.index({ contact: 1, createdAt: -1 });

const Note = mongoose.model('Note', noteSchema);
Note.TYPES = NOTE_TYPES;

module.exports = Note;
