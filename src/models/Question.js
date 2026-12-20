// Question.js - The quiz question bank. status: draft (made by AI) -> approved (checked by an admin).
const { Schema, model } = require('mongoose');

const questionSchema = new Schema(
  {
    domain: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    question: { type: String, required: true },
    options: { type: [String], required: true },   // exactly 4
    correctIndex: { type: Number, required: true }, // 0-3
    explanation: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'approved', 'rejected'], default: 'draft', index: true },
    source: { type: String, enum: ['manual', 'ai'], default: 'manual' },
    createdBy: String,
  },
  { timestamps: true }
);

module.exports = model('Question', questionSchema);
