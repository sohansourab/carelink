const testOutbox = [];
const TEST_OUTBOX_LIMIT = 100;

export function getMailOutbox() {
  return [...testOutbox];
}

export function clearMailOutbox() {
  testOutbox.length = 0;
}

export async function sendMail({
  to,
  subject,
  text,
  link,
  token,
  type,
} = {}) {
  if (!to || !subject) {
    throw new Error("Mail recipient and subject are required");
  }

  if (process.env.NODE_ENV === "test") {
    testOutbox.push({ to, subject, text, link, token, type });
    if (testOutbox.length > TEST_OUTBOX_LIMIT) testOutbox.shift();
  }

  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction) {
    console.log(`[mailer] ${subject} -> ${to}`);
  } else {
    console.log(`[mailer] ${subject} -> ${to}${link ? ` (${link})` : ""}`);
  }

  let delivered = false;

  if (process.env.RESEND_API_KEY) {
    try {
      const from =
        process.env.MAIL_FROM ||
        process.env.EMAIL_FROM ||
        "CareLink <onboarding@resend.dev>";
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: [to], subject, text }),
      });

      if (response.ok) {
        delivered = true;
      } else {
        console.warn(
          `[mailer] Resend responded with status ${response.status}`
        );
      }
    } catch (err) {
      console.warn(`[mailer] Resend request failed: ${err.message}`);
    }
  } else if (
    process.env.SMTP_HOST &&
    (process.env.SMTP_USER || process.env.SMTP_FROM || process.env.MAIL_FROM)
  ) {
    try {
      const nodemailerModule = await import("nodemailer");
      const nodemailer = nodemailerModule.default || nodemailerModule;
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });

      await transporter.sendMail({
        from:
          process.env.MAIL_FROM ||
          process.env.SMTP_FROM ||
          "CareLink <alerts@carelink.local>",
        to,
        subject,
        text,
      });
      delivered = true;
    } catch (err) {
      console.warn(`[mailer] SMTP delivery skipped/failed: ${err.message}`);
    }
  }

  return { delivered };
}
