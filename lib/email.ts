import nodemailer from "nodemailer";

export interface LeadRecord {
  name: string;
  email: string;
  company: string;
  website: string;
  message: string;
  sourceUrl: string;
  formType: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt?: string;
}

function isPlaceholder(v: string | undefined): boolean {
  return !v || v === "placeholder";
}

function getTransport() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || isPlaceholder(user) || isPlaceholder(pass)) return null;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function escapeHtml(s: string): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHtml(lead: LeadRecord): string {
  const rows = [
    ["Name", lead.name],
    ["Email", lead.email],
    ["Company", lead.company],
    ["Website", lead.website],
    ["Form type", lead.formType],
    ["Source URL", lead.sourceUrl],
    ["IP address", lead.ipAddress ?? ""],
    ["User agent", lead.userAgent ?? ""],
    ["Submitted", lead.createdAt ?? new Date().toISOString()],
  ];
  const rowsHtml = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px;border:1px solid #eee;font-weight:600;background:#f7f7f9;">${escapeHtml(
          k,
        )}</td><td style="padding:8px 12px;border:1px solid #eee;">${escapeHtml(v)}</td></tr>`,
    )
    .join("");
  const messageBlock = lead.message
    ? `<h3 style="margin-top:24px;">Message</h3><pre style="white-space:pre-wrap;background:#f7f7f9;padding:14px;border-radius:8px;border:1px solid #eee;font-family:inherit;">${escapeHtml(
        lead.message,
      )}</pre>`
    : "";
  return `
  <div style="font-family:Inter,Arial,sans-serif;color:#16121A;max-width:600px;">
    <h2 style="margin:0 0 4px;">New lead from CazHype website</h2>
    <p style="color:#6B6470;margin:0 0 16px;">A new ${escapeHtml(
      lead.formType,
    )} submission was received.</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px;">${rowsHtml}</table>
    ${messageBlock}
  </div>`;
}

function buildText(lead: LeadRecord): string {
  return [
    `New lead from CazHype website (${lead.formType})`,
    "",
    `Name:        ${lead.name}`,
    `Email:       ${lead.email}`,
    `Company:     ${lead.company}`,
    `Website:     ${lead.website}`,
    `Form type:   ${lead.formType}`,
    `Source URL:  ${lead.sourceUrl}`,
    `IP address:  ${lead.ipAddress ?? ""}`,
    `User agent:  ${lead.userAgent ?? ""}`,
    `Submitted:   ${lead.createdAt ?? new Date().toISOString()}`,
    "",
    "Message:",
    lead.message ?? "(none)",
  ].join("\n");
}

/**
 * Sends a lead notification email. Returns true on success, false on failure.
 * Failures are logged but never thrown — lead storage must not depend on email.
 */
export async function sendLeadNotification(lead: LeadRecord): Promise<boolean> {
  const to = process.env.SMTP_TO ?? "partners@cazhype.com";
  const from = process.env.SMTP_FROM ?? "info@cazhype.com";
  const transport = getTransport();
  if (!transport) {
    console.warn(
      "[email] SMTP not configured (missing host/user/pass). Skipping notification email.",
    );
    return false;
  }
  const subject =
    lead.formType === "spo-report"
      ? "SPO Report download request — CazHype"
      : "New contact from CazHype website";
  try {
    await transport.sendMail({
      from,
      to,
      subject,
      text: buildText(lead),
      html: buildHtml(lead),
    });
    return true;
  } catch (err) {
    console.error("[email] Failed to send lead notification:", err);
    return false;
  }
}
