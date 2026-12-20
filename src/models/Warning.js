// Warning.js - Warnings given by moderators.
const { Schema, model } = require('mongoose');

module.exports = model(
  'Warning',
  new Schema(
    {
      discordId: { type: String, required: true, index: true },
      moderatorId: { type: String, required: true },
      reason: { type: String, required: true },
    },
    { timestamps: true }
  )
);
