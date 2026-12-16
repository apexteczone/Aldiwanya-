import mongoose from "mongoose";

const pendingEmailVerificationSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    phoneNumber: { type: String, required: true, trim: true, unique: true },
    passwordHash: { type: String, required: true },
    termsAccepted: { type: Boolean, required: true },
    termsVersion: { type: String, default: "v1" },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export default mongoose.model("PendingEmailVerification", pendingEmailVerificationSchema);
