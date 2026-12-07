const mongoose = require('mongoose');

const requestHistorySchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      required: true,
      index: true,
    },
    previousStatus: {
      type: String,
      default: null,
      trim: true,
    },
    newStatus: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'REQUEST_CREATED',
        'DONOR_MATCHED',
        'DONOR_APPLIED',
        'DONOR_ACCEPTED',
        'DONOR_DECLINED',
        'REQUEST_COMPLETED',
        'REQUEST_CANCELLED',
        'REQUEST_EXPIRED',
        'REQUEST_UPDATED',
      ],
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    performedByName: {
      type: String,
      trim: true,
      default: 'System',
    },
    performedByRole: {
      type: String,
      enum: ['hospital', 'donor', 'admin', 'system'],
      required: true,
      default: 'system',
    },
    reason: {
      type: String,
      trim: true,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

requestHistorySchema.index({ requestId: 1, createdAt: 1 });

// Enforce immutability of audit history records at the model layer
const blockMutation = function () {
  throw new Error('RequestHistory records are immutable and cannot be modified or overwritten.');
};

requestHistorySchema.pre('updateOne', blockMutation);
requestHistorySchema.pre('updateMany', blockMutation);
requestHistorySchema.pre('findOneAndUpdate', blockMutation);
requestHistorySchema.pre('replaceOne', blockMutation);
requestHistorySchema.pre('findOneAndReplace', blockMutation);

const RequestHistory = mongoose.model('RequestHistory', requestHistorySchema);
module.exports = RequestHistory;
