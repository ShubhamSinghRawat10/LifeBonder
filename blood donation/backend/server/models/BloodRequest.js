import mongoose from "mongoose";

const bloodRequestSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true, index: true },
  donorOwner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  donorName: { type: String, required: true, trim: true, maxlength: 100 },
  requesterName: { type: String, required: true, trim: true, maxlength: 100 },
  requesterPhone: { type: String, required: true, trim: true, maxlength: 20 },
  recipientName: { type: String, required: true, trim: true, maxlength: 100 },
  bloodGroup: { type: String, enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], required: true },
  units: { type: Number, min: 1, max: 20, required: true },
  hospital: { type: String, required: true, trim: true, maxlength: 160 },
  state: { type: String, required: true, trim: true, maxlength: 80 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  neededBy: { type: Date, required: true },
  urgency: { type: String, enum: ["Routine", "Urgent", "Critical"], required: true },
  status: { type: String, enum: ["pending", "accepted", "declined", "cancelled"], default: "pending", index: true },
  respondedAt: { type: Date, default: null },
}, { timestamps: true });

// Recipient/contact details are removed automatically after the request history ages out.
bloodRequestSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const BloodRequest = mongoose.model("BloodRequest", bloodRequestSchema);
