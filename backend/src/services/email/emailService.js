
const nodemailer = require("nodemailer");
const config = require("../../config/env");

// Create a Gmail SMTP transporter.
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: config.email.user,
    pass: config.email.appPassword,
  },
});

// Send an email using the system Gmail account.
async function sendEmail({ to, replyTo, subject, html }) {
  if (!config.email.user || !config.email.appPassword) {
    throw new Error(
      "Gmail email credentials are not configured."
    );
  }

  return transporter.sendMail({
    from: `"Digital Proctor Management System" <${config.email.user}>`,
    to,
    replyTo,
    subject,
    html,
  });
}

module.exports = {
  sendEmail,
};
