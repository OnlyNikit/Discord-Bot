// Report.js - Reports sent by members with /report.
const { Schema, model } = require('mongoose');

module.exports = model(
  'Report',
  new Schema(
    {
      reportNo: { type: Number, required: true, unique: true }, // a short number (#1, #2...)
      reporterId: { type: String, required: true },
      reportedId: { type: String, default: null }, // if the report is about a member
      reason: { type: String, required: true },
      status: { type: String, enum: ['open', 'resolved'], default: 'open' },
      resolvedBy: String,
    },
    { timestamps: true }
  )
);
