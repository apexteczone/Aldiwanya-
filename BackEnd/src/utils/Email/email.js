import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

const transporter =
  nodemailer.createTransport({

    host:
      process.env.SMTP_HOST,

    port:
      Number(
        process.env.SMTP_PORT || 587
      ),

    secure:
      process.env.SMTP_SECURE === "true",

    auth: {

      user:
        process.env.SMTP_USER,

      pass:
        process.env.SMTP_PASS,

    },

  });


export const sendPasswordResetEmail =
  async ({
    email,
    fullName,
    resetUrl,
  }) => {

    const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    fullName=escape(fullName);
    await transporter.sendMail({

      from:
        process.env.MAIL_FROM,

      to:
        email,

      subject:
        "Diwaniya - Reset Password",

      text: `
Hello ${fullName},

You requested to reset your password.

Reset your password here:

${resetUrl}

This link expires in ${
        process.env.RESET_TOKEN_EXPIRES_MINUTES ||
        30
      } minutes.

If you did not request this,
please ignore this email.
      `,

      html: `
<div>

  <h2>Diwaniya Password Reset</h2>

  <p>
    Hello ${fullName},
  </p>

  <p>
    You requested to reset your password.
  </p>

  <p>
    <a href="${resetUrl}">
      Reset your password
    </a>
  </p>

  <p>
    This link expires in ${
      process.env.RESET_TOKEN_EXPIRES_MINUTES ||
      30
    } minutes.
  </p>

  <p>
    If you did not request this,
    please ignore this email.
  </p>

</div>
      `,

    });

  };

export const sendEmailVerificationCode = async ({ email, fullName, code }) => {
  const safeName = String(fullName).replace(/[&<>"']/g, (character) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );
  const expiresInMinutes = Number(process.env.EMAIL_VERIFICATION_EXPIRES_MINUTES || 10);

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: "ديوانية | تأكيد البريد الإلكتروني",
    text: `مرحبًا ${fullName}،\n\nرمز تأكيد بريدك الإلكتروني هو: ${code}\n\nتنتهي صلاحية الرمز خلال ${expiresInMinutes} دقائق. إذا لم تطلب إنشاء حساب، تجاهل هذه الرسالة.`,
    html: `<div dir="rtl" style="font-family:Arial,sans-serif"><h2>تأكيد البريد الإلكتروني</h2><p>مرحبًا ${safeName}،</p><p>استخدم الرمز التالي لتأكيد بريدك الإلكتروني وإنشاء حسابك:</p><p style="font-size:28px;font-weight:bold;letter-spacing:8px">${code}</p><p>تنتهي صلاحية الرمز خلال ${expiresInMinutes} دقائق.</p><p>إذا لم تطلب إنشاء حساب، تجاهل هذه الرسالة.</p></div>`,
  });
};
