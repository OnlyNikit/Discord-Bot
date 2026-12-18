// Report.js - Members ke /report se aaye reports.
const { Schema, model } = require('mongoose');

module.exports = model(
  'Report',
  new Schema(
    {
      reportNo: { type: Number, required: true, unique: true }, // chhota number (#1, #2...)
      reporterId: { type: String, required: true },
      reportedId: { type: String, default: null }, // kisi member ke baare mein ho toh
      reason: { type: String, required: true },
      status: { type: String, enum: ['open', 'resolved'], default: 'open' },
      resolvedBy: String,
    },
    { timestamps: true }
  )
);
