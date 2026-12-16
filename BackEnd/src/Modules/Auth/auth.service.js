import UserModel from "../../DB/models/User.js";
import { hash, compare } from "../../utils/hashing/hashing.js";
import PasswordResetTokenModel from "../../DB/models/PasswordResetToken.js";
import PendingEmailVerificationModel from "../../DB/models/PendingEmailVerification.js";
import crypto from "crypto";
import { generateToken } from "../../utils/token/token.js";
import { sendEmailVerificationCode, sendPasswordResetEmail } from "../../utils/Email/email.js";
import {enqueueNotification} from '../User/notification.service.js';
import {revokeRealtime} from '../User/realtime.js';

export async function verifyEmailVerificationIndexes() {
  let indexes = [];
  try {
    indexes = await PendingEmailVerificationModel.collection.indexes();
  } catch (error) {
    if (error.code !== 26) throw error;
  }
  const hasUniqueIndex = (field) => indexes.some((index) =>
    index.unique && Object.keys(index.key).length === 1 && index.key[field] === 1,
  );
  const hasExpiryIndex = indexes.some((index) =>
    Object.keys(index.key).length === 1 && index.key.expiresAt === 1 && index.expireAfterSeconds === 0,
  );
  if (!hasUniqueIndex("email") || !hasUniqueIndex("phoneNumber") || !hasExpiryIndex()) {
    throw new Error("Email verification indexes are missing. Run the reviewed db:indexes step before production startup.");
  }
}

const verificationCodeHash = (code) =>
  crypto.createHmac("sha256", process.env.JWT_SECRET).update(code).digest("hex");

const createVerificationCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");

const sendVerificationCode = async (pending) => {
  const code = createVerificationCode();
  const now = new Date();
  const expiresInMinutes = Number(process.env.EMAIL_VERIFICATION_EXPIRES_MINUTES || 10);
  pending.codeHash = verificationCodeHash(code);
  pending.expiresAt = new Date(now.getTime() + expiresInMinutes * 60 * 1000);
  pending.lastSentAt = now;
  pending.attempts = 0;
  await pending.save();

  try {
    await sendEmailVerificationCode({ email: pending.email, fullName: pending.fullName, code });
  } catch (error) {
    await PendingEmailVerificationModel.deleteOne({ _id: pending._id, codeHash: pending.codeHash });
    throw error;
  }
};

// Registration remains pending until the email address is verified.
export const userRegister = async (req, res, next) => {
  const { fullName, phoneNumber, password, termsAccepted } = req.body;
  const email = req.body.email.trim().toLowerCase();

  if (await UserModel.exists({ email })) {
    return next(new Error("Email already exists", { cause: 409 }));
  }
  if (await UserModel.exists({ phoneNumber })) {
    return next(new Error("Phone number already exists", { cause: 409 }));
  }

  let pending = await PendingEmailVerificationModel.findOne({ email });
  const conflictingPhone = await PendingEmailVerificationModel.findOne({
    phoneNumber,
    email: { $ne: email },
  });
  if (conflictingPhone) {
    return next(new Error("Phone number already has a pending registration", { cause: 409 }));
  }
  if (pending && Date.now() - pending.lastSentAt.getTime() < 60_000) {
    return next(new Error("Please wait before requesting another verification code", { cause: 429 }));
  }

  const pendingData = {
    fullName,
    email,
    phoneNumber,
    passwordHash: hash({ plainText: password }),
    termsAccepted,
    termsVersion: "v1",
  };
  if (pending) Object.assign(pending, pendingData);
  else pending = new PendingEmailVerificationModel(pendingData);

  try {
    await sendVerificationCode(pending);
  } catch (error) {
    console.error("Failed to send signup email verification code.", error);
    return next(new Error("Unable to send verification email", { cause: 503 }));
  }

  return res.status(200).json({
    success: true,
    message: "Verification code sent",
    data: { email, expiresInMinutes: Number(process.env.EMAIL_VERIFICATION_EXPIRES_MINUTES || 10) },
  });
};

export const resendEmailVerificationCode = async (req, res, next) => {
  const email = req.body.email.trim().toLowerCase();
  const pending = await PendingEmailVerificationModel.findOne({ email });
  if (!pending) return next(new Error("Registration request not found or expired", { cause: 404 }));
  if (Date.now() - pending.lastSentAt.getTime() < 60_000) {
    return next(new Error("Please wait before requesting another verification code", { cause: 429 }));
  }

  try {
    await sendVerificationCode(pending);
  } catch (error) {
    console.error("Failed to resend signup email verification code.", error);
    return next(new Error("Unable to send verification email", { cause: 503 }));
  }

  return res.status(200).json({ success: true, message: "Verification code sent" });
};

export const verifyEmail = async (req, res, next) => {
  const email = req.body.email.trim().toLowerCase();
  const pending = await PendingEmailVerificationModel.findOne({ email });
  if (!pending || pending.expiresAt <= new Date()) {
    if (pending) await PendingEmailVerificationModel.deleteOne({ _id: pending._id });
    return next(new Error("Verification code is invalid or expired", { cause: 400 }));
  }
  if (pending.attempts >= 5) {
    return next(new Error("Too many incorrect verification attempts", { cause: 429 }));
  }

  const expected = Buffer.from(pending.codeHash, "hex");
  const actual = Buffer.from(verificationCodeHash(req.body.code), "hex");
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    pending.attempts += 1;
    await pending.save();
    return next(new Error("Verification code is incorrect", { cause: 400 }));
  }

  let user;
  try {
    user = await UserModel.create({
      fullName: pending.fullName,
      email: pending.email,
      phoneNumber: pending.phoneNumber,
      passwordHash: pending.passwordHash,
      termsAccepted: pending.termsAccepted,
      termsVersion: pending.termsVersion,
      role: "Student",
    });
  } catch (error) {
    if (error?.code === 11000) {
      await PendingEmailVerificationModel.deleteOne({ _id: pending._id });
      return next(new Error("Email or phone number already exists", { cause: 409 }));
    }
    throw error;
  }

  await PendingEmailVerificationModel.deleteOne({ _id: pending._id });
  await enqueueNotification({ _id: "registration:" + user._id, audience: "Admin", type: "student_registered", title: "طالب جديد", message: "انضم " + user.fullName + " إلى المنصة.", href: "/admin/students" });
  const accessToken = generateToken({ id: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion });

  return res.status(201).json({
    success: true,
    data: {
      accessToken,
      tokenType: "Bearer",
      user: { id: user._id, fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber, role: user.role },
    },
  });
};

// LOGIN

export const userLogin = async (req, res, next) => {
  const { identifier, password, rememberMe } = req.body;

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

  const query = isEmail
    ? {
        email: identifier.toLowerCase().trim(),
      }
    : {
        phoneNumber: identifier.trim(),
      };

  const user = await UserModel.findOne(query).select("+passwordHash");

  if (!user) {
    return next(
      new Error("Invalid login details", {
        cause: 401,
      }),
    );
  }

  const passwordCorrect = compare({
    plainText: password,

    hash: user.passwordHash,
  });

  if (!passwordCorrect) {
    return next(
      new Error("Invalid login details", {
        cause: 401,
      }),
    );
  }

  const accessToken = generateToken({
    id: user._id.toString(),

    role: user.role,

    tokenVersion: user.tokenVersion,

    rememberMe: rememberMe === true,
  });

  return res.status(200).json({
    success: true,

    data: {
      accessToken,

      tokenType: "Bearer",

      user: {
        id: user._id,

        fullName: user.fullName,

        email: user.email,

        phoneNumber: user.phoneNumber,

        role: user.role,
      },
    },
  });
};

// LOGOUT

export const logout = async (req, res, next) => {
  const user = await UserModel.findByIdAndUpdate(
    req.user._id,

    {
      $inc: {
        tokenVersion: 1,
      },
    },

    {
      returnDocument: "after",
    },
  );

  if (!user) {
    return next(
      new Error("User Not Found", {
        cause: 404,
      }),
    );
  }

  revokeRealtime(user._id);
  return res.status(200).json({
    success: true,

    message: "Logged out successfully",
  });
};

// ==================================================
// FORGOT PASSWORD
// ==================================================

export const forgotPassword = async (req, res, next) => {
  const { email } = req.body;

  const genericMessage =
    "If the email exists, a password reset link will be sent.";

  const user = await UserModel.findOne({
    email,
  });

  if (!user) {
    return res.status(200).json({
      success: true,

      message: genericMessage,
    });
  }

  await PasswordResetTokenModel.deleteMany({
    userId: user._id,

    usedAt: null,
  });

  const rawToken = crypto.randomBytes(32).toString("hex");

  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  const expiresInMinutes = Number(
    process.env.RESET_TOKEN_EXPIRES_MINUTES || 30,
  );

  const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

  await PasswordResetTokenModel.create({
    userId: user._id,

    tokenHash,

    expiresAt,
  });

  const resetUrl =
    `${process.env.FRONTEND_URL.split(",")[0].trim()}` +
    `/reset-password?token=${rawToken}`;

  try {
    await sendPasswordResetEmail({
      email: user.email,
      fullName: user.fullName,
      resetUrl,
    });
  } catch (error) {
    try {
      await PasswordResetTokenModel.deleteOne({tokenHash});
    } catch (cleanupError) {
      console.error("Failed to clear undelivered password-reset token.", cleanupError);
    }
    return next(
      new Error("Unable to send reset email", {
        cause: 503,
      }),
    );
  }

  return res.status(200).json({
    success: true,

    message: genericMessage,
  });
};

// ==================================================
// RESET PASSWORD
// ==================================================

export const resetPassword = async (req, res, next) => {
  const { token, newPassword } = req.body;

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const resetToken = await PasswordResetTokenModel.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: {
        $gt: new Date(),
      },
    },
    {
      $set: {
        usedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    },
  );

  if (!resetToken) {
    return next(
      new Error("Invalid, expired or already used reset token", {
        cause: 400,
      }),
    );
  }

  const user = await UserModel.findById(resetToken.userId).select(
    "+passwordHash",
  );

  if (!user) {
    return next(
      new Error("User Not Found", {
        cause: 404,
      }),
    );
  }

  user.passwordHash = hash({
    plainText: newPassword,
  });

  user.tokenVersion += 1;

  await user.save();
  revokeRealtime(user._id);

  return res.status(200).json({
    success: true,
    message: "Password reset successfully",
  });
};
