
import { DateTime } from "luxon";
import sendEmail from "../utils/sendEmail.js";

// Prevent user-generated content from injecting HTML
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Generate frontend URL
function getAppUrl() {
  const baseUrl = (
    process.env.CLIENT_URL ||
    "http://localhost:5173"
  )
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");

  return `${baseUrl}/habits`;
}

// Send habit reminder email
export async function sendHabitReminderEmail({
  user,
  habit,
  reminder,
  scheduledAt,
}) {
  if (!user?.email) {
    throw new Error("User email is missing.");
  }

  if (
    !process.env.EMAIL_USER ||
    !process.env.EMAIL_PASS
  ) {
    throw new Error(
      "Email configuration is missing."
    );
  }

  const timezone = user.timezone || "UTC";

  const localTime = DateTime.fromJSDate(
    new Date(scheduledAt),
    {
      zone: timezone,
    }
  );

  if (!localTime.isValid) {
    throw new Error("Invalid reminder timezone.");
  }

  const formattedTime =
    localTime.toFormat("hh:mm a");

  const formattedDate =
    localTime.toFormat("dd MMM yyyy");

  const name = user.name || "there";
  const habitName = habit.name;

  const message =
    reminder.message ||
    `It's time to complete your habit: ${habitName}`;

  const appUrl = getAppUrl();

  const subject =
    `Habit Reminder: ${habitName}`
      .replace(/[\r\n]+/g, " ");

  const text = `
Hello ${name},

${message}

Habit: ${habitName}
Scheduled time: ${formattedTime}
Date: ${formattedDate}
Timezone: ${timezone}

Open your Habit Tracker:
${appUrl}

Small habits. Big changes.

You received this email because you enabled
email reminders for this habit.

AI Habit Tracker
  `.trim();

  const html = `
<!DOCTYPE html>
<html>
<body style="
  margin:0;
  padding:24px;
  background:#f3f4f6;
  font-family:Arial,sans-serif;
">
  <div style="
    max-width:560px;
    margin:auto;
    background:#21170e;
    border-radius:16px;
    padding:32px;
    color:#ffffff;
  ">

    <h2 style="
      color:#f59e0b;
      margin-top:0;
    ">
      AI Habit Tracker
    </h2>

    <hr style="
      border:0;
      border-top:1px solid #59432c;
    " />

    <h1 style="font-size:26px;">
      Time for your habit!
    </h1>

    <p>Hello ${escapeHtml(name)},</p>

    <p style="
      color:#e5e7eb;
      line-height:1.7;
    ">
      ${escapeHtml(message)}
    </p>

    <div style="
      background:#382719;
      border:1px solid #59432c;
      border-radius:12px;
      padding:20px;
      margin:24px 0;
    ">
      <h3 style="
        color:#f59e0b;
        margin-top:0;
      ">
        ${escapeHtml(habitName)}
      </h3>

      <p>
        Time: ${escapeHtml(formattedTime)}
      </p>

      <p>
        Date: ${escapeHtml(formattedDate)}
      </p>

      <p style="color:#d1d5db;">
        Timezone: ${escapeHtml(timezone)}
      </p>
    </div>

    <a href="${escapeHtml(appUrl)}"
      style="
        display:block;
        text-align:center;
        padding:15px;
        background:#d97706;
        color:#ffffff;
        text-decoration:none;
        border-radius:10px;
        font-weight:bold;
      "
    >
      Open Habit Tracker
    </a>

    <p style="
      text-align:center;
      color:#d1d5db;
      margin-top:28px;
    ">
      Small habits. Big changes.
    </p>

    <hr style="
      border:0;
      border-top:1px solid #59432c;
    " />

    <p style="
      color:#b5a99a;
      font-size:12px;
      line-height:1.6;
    ">
      You received this email because you
      enabled email reminders for this habit.
      You can disable them in your habit settings.
    </p>

  </div>
</body>
</html>
  `;

  const result = await sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });

  if (!result.accepted?.length) {
    throw new Error(
      "Email was not accepted by the mail server."
    );
  }

  return result;
}
