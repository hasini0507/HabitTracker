import nodemailer from "nodemailer";

export default async function sendEmail({
  to,
  subject,
  text,
  html,
}) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  return transporter.sendMail({
    from: `"AI Habit Tracker" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });
}