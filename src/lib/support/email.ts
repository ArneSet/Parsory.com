import { Resend } from "resend";
import { LEGAL_ENTITY } from "@/config/legal";
import type {
  SupportAccountTier,
  SupportTicketCategory,
  SupportTicketPriority,
} from "@/db/schema";
import {
  BRAND_MARK_CID,
  escapeHtml,
  loadBrandMark,
} from "@/lib/auth/email";
import { env } from "@/lib/env";
import {
  getSupportCategoryMeta,
  sanitizeEmailHeader,
} from "@/lib/support/validation";

export interface SupportTicketEmailPayload {
  ticketCode: string;
  email: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  accountTier: SupportAccountTier;
  auditPassCredits?: number;
  subject: string;
  message: string;
  domainOrUrl?: string | null;
  scanId?: string | null;
  assistantTopicId?: string | null;
  locale: "en" | "de";
  createdAtIso: string;
}

const FONT_SANS =
  "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const FONT_MONO =
  "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace";

function formatBerlinTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTierLabel(
  tier: SupportAccountTier,
  credits?: number,
): string {
  if (tier === "pro") return "Pro Continuous";
  if (tier === "pass") {
    return credits && credits > 0
      ? `Headless Kit Pass (${credits} unlocks)`
      : "Headless Kit Pass";
  }
  if (tier === "free") return "Free Account";
  return "Guest / Unauthenticated";
}

function buildBrandMarkHtml(includeBrandMark: boolean): string {
  return includeBrandMark
    ? `<img src="cid:${BRAND_MARK_CID}" width="32" height="32" alt="Parsory" style="display:block;width:32px;height:32px;border:0;border-radius:8px;" />`
    : `<span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:8px;background:#6A5CFF;color:#FFFFFF;font-weight:700;font-family:${FONT_SANS};">P</span>`;
}

/* -------------------------------------------------------------------------- */
/*  1. Customer Auto-Reply Confirmation Email                                 */
/* -------------------------------------------------------------------------- */

export function buildSupportCustomerAckHtml(
  payload: SupportTicketEmailPayload,
  includeBrandMark = false,
): string {
  const safeCode = escapeHtml(payload.ticketCode);
  const safeSubject = escapeHtml(payload.subject);
  const safeCategory = escapeHtml(getSupportCategoryMeta(payload.category).label);
  const safeTime = escapeHtml(`${formatBerlinTimestamp(payload.createdAtIso)} CET/CEST`);
  const safeDomain = payload.domainOrUrl ? escapeHtml(payload.domainOrUrl) : null;
  const safeScanId = payload.scanId ? escapeHtml(payload.scanId) : null;
  const safeMessageHtml = escapeHtml(payload.message).replace(/\r?\n/g, "<br />");
  const isDe = payload.locale === "de";

  const heading = isDe
    ? "Wir haben Ihre Support-Anfrage erhalten"
    : "We received your support request";
  const intro = isDe
    ? "Vielen Dank für Ihre Nachricht an Parsory. Ihr Vorgang wurde erfasst — wir antworten in der Regel innerhalb eines Werktags (Abrechnungs- und Kündigungsthemen werden priorisiert)."
    : "Thank you for contacting Parsory. Your request has been logged — we typically reply within 1 business day (billing and cancellation requests are prioritized).";
  const replyNote = isDe
    ? "Sie können direkt auf diese E-Mail antworten, um weitere Details hinzuzufügen. Bitte lassen Sie die Ticket-ID im Betreff stehen."
    : "You can reply directly to this email to add more details. Please keep the ticket ID in the subject line so your thread stays linked.";

  return `<!DOCTYPE html>
<html lang="${isDe ? "de" : "en"}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>[${safeCode}] ${heading}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#090910;color:#E6E9F5;font-family:${FONT_SANS};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background-color:#131320;border:1px solid #26263D;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:0;font-size:0;line-height:0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="38%" height="3" bgcolor="#6A5CFF" style="height:3px;background-color:#6A5CFF;">&nbsp;</td>
                  <td width="34%" height="3" bgcolor="#A855F7" style="height:3px;background-color:#A855F7;">&nbsp;</td>
                  <td width="28%" height="3" bgcolor="#FF8A3D" style="height:3px;background-color:#FF8A3D;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 32px 0 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle">${buildBrandMarkHtml(includeBrandMark)}</td>
                  <td valign="middle" style="padding-left:10px;font-size:18px;font-weight:700;color:#F5F6FA;">Parsory</td>
                  <td align="right" valign="middle" style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.08em;color:#C4BDFF;">${safeCode}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 32px 0 32px;">
              <h1 style="margin:0 0 8px 0;font-size:21px;line-height:28px;color:#FFFFFF;">${heading}</h1>
              <p style="margin:0;font-size:13.5px;line-height:21px;color:#9BA3B3;">${intro}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 0 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0D0E1A;border:1px solid #222338;border-radius:10px;font-size:13px;">
                <tr><td style="padding:10px 14px;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">TICKET ID</td><td align="right" style="padding:10px 14px;color:#34D399;font-family:${FONT_MONO};font-weight:600;">${safeCode}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">CATEGORY</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;">${safeCategory}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">SUBJECT</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;">${safeSubject}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">RECEIVED</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#9BA3B3;">${safeTime}</td></tr>
                ${safeDomain ? `<tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">DOMAIN / URL</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;font-family:${FONT_MONO};">${safeDomain}</td></tr>` : ""}
                ${safeScanId ? `<tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">SCAN ID</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;font-family:${FONT_MONO};">${safeScanId}</td></tr>` : ""}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 0 32px;">
              <div style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;padding:14px 16px;font-size:13px;line-height:20px;color:#C9CEDB;">
                <div style="font-family:${FONT_MONO};font-size:10px;letter-spacing:0.12em;color:#7D8597;margin-bottom:6px;">YOUR MESSAGE</div>
                <div>${safeMessageHtml}</div>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 24px 32px;font-size:12.5px;line-height:20px;color:#9BA3B3;">
              <p style="margin:0 0 12px 0;">${replyNote}</p>
              <p style="margin:0;color:#7D8597;">
                Self-service shortcuts:
                <a href="https://parsory.com/dashboard" style="color:#C4BDFF;text-decoration:none;">Dashboard &amp; Invoices</a> &middot;
                <a href="https://parsory.com/api-docs" style="color:#C4BDFF;text-decoration:none;">API &amp; MCP Docs</a> &middot;
                <a href="https://parsory.com/kuendigen" style="color:#C4BDFF;text-decoration:none;">Cancel Subscription (§ 312k BGB)</a> &middot;
                <a href="https://parsory.com/status" style="color:#C4BDFF;text-decoration:none;">System Status</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background-color:#0D0E19;border-top:1px solid #222338;font-size:11.5px;line-height:18px;color:#7D8597;">
              <strong style="color:#C9CEDB;">${escapeHtml(LEGAL_ENTITY.productLine)}</strong><br />
              ${escapeHtml(LEGAL_ENTITY.ownerName)} (${escapeHtml(LEGAL_ENTITY.legalFormDe)}) &middot; ${escapeHtml(LEGAL_ENTITY.street)}, ${escapeHtml(LEGAL_ENTITY.postalCode)} ${escapeHtml(LEGAL_ENTITY.city)}, ${escapeHtml(LEGAL_ENTITY.countryDe)}<br />
              E-Mail: ${escapeHtml(LEGAL_ENTITY.emailPrimary)} &middot; Support: ${escapeHtml(LEGAL_ENTITY.emailSupport)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSupportCustomerAckText(
  payload: SupportTicketEmailPayload,
): string {
  const categoryLabel = getSupportCategoryMeta(payload.category).label;
  const isDe = payload.locale === "de";

  return [
    isDe
      ? `Parsory Support — Eingangsbestätigung [${payload.ticketCode}]`
      : `Parsory Support — Request Received [${payload.ticketCode}]`,
    "================================================================",
    `Ticket ID : ${payload.ticketCode}`,
    `Category  : ${categoryLabel}`,
    `Subject   : ${payload.subject}`,
    `Received  : ${formatBerlinTimestamp(payload.createdAtIso)} (Europe/Berlin)`,
    ...(payload.domainOrUrl ? [`Domain    : ${payload.domainOrUrl}`] : []),
    ...(payload.scanId ? [`Scan ID   : ${payload.scanId}`] : []),
    "",
    isDe
      ? "Vielen Dank für Ihre Nachricht. Wir antworten in der Regel innerhalb eines Werktags (Abrechnungs- und Kündigungsthemen werden priorisiert)."
      : "Thank you for reaching out. We typically reply within 1 business day (billing and cancellation requests are prioritized).",
    "",
    "--- Your message ---",
    payload.message,
    "--------------------",
    "",
    "Self-service shortcuts:",
    "- Dashboard & Stripe Invoices: https://parsory.com/dashboard",
    "- API & Hosted MCP Docs: https://parsory.com/api-docs",
    "- Cancel Subscription (§ 312k BGB): https://parsory.com/kuendigen",
    "- System Status: https://parsory.com/status",
    "",
    "--",
    LEGAL_ENTITY.productLine,
    `${LEGAL_ENTITY.ownerName} (${LEGAL_ENTITY.legalFormDe}), ${LEGAL_ENTITY.street}, ${LEGAL_ENTITY.postalCode} ${LEGAL_ENTITY.city}, ${LEGAL_ENTITY.countryDe}`,
    `Email: ${LEGAL_ENTITY.emailPrimary} | Support: ${LEGAL_ENTITY.emailSupport}`,
  ].join("\n");
}

/* -------------------------------------------------------------------------- */
/*  2. Founder Triage Alert Email (Reply-To -> Customer Directly)             */
/* -------------------------------------------------------------------------- */

export function buildSupportFounderAlertHtml(
  payload: SupportTicketEmailPayload,
): string {
  const safeCode = escapeHtml(payload.ticketCode);
  const safeEmail = escapeHtml(payload.email);
  const safeSubject = escapeHtml(payload.subject);
  const safeCategory = escapeHtml(getSupportCategoryMeta(payload.category).label);
  const safeTier = escapeHtml(
    formatTierLabel(payload.accountTier, payload.auditPassCredits),
  );
  const safeTime = escapeHtml(`${formatBerlinTimestamp(payload.createdAtIso)} CET/CEST`);
  const safeDomain = payload.domainOrUrl ? escapeHtml(payload.domainOrUrl) : "—";
  const safeScanId = payload.scanId ? escapeHtml(payload.scanId) : "—";
  const safeTopic = payload.assistantTopicId
    ? escapeHtml(payload.assistantTopicId)
    : "Direct escalation (no topic viewed)";
  const safeMessageHtml = escapeHtml(payload.message).replace(/\r?\n/g, "<br />");
  const isHigh = payload.priority === "high";

  const scanLink =
    payload.scanId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      payload.scanId,
    )
      ? `<a href="https://parsory.com/scan/${encodeURIComponent(payload.scanId)}" style="color:#C4BDFF;">${safeScanId}</a>`
      : safeScanId;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>[${safeCode}] New Parsory Support Ticket</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#090910;color:#E6E9F5;font-family:${FONT_SANS};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#131320;border:1px solid ${isHigh ? "#FF8A3D" : "#26263D"};border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #222338;background-color:#0D0E1A;">
              <div style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.12em;color:${isHigh ? "#FF8A3D" : "#C4BDFF"};">
                ${isHigh ? "PRIORITY SUPPORT TICKET" : "NEW SUPPORT TICKET"} &middot; ${safeCode}
              </div>
              <h1 style="margin:6px 0 0 0;font-size:19px;line-height:26px;color:#FFFFFF;">${safeSubject}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px 0 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;font-size:13px;">
                <tr><td style="padding:9px 14px;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">CUSTOMER</td><td align="right" style="padding:9px 14px;color:#FFFFFF;font-weight:600;">${safeEmail}</td></tr>
                <tr><td style="padding:9px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">ACCOUNT TIER</td><td align="right" style="padding:9px 14px;border-top:1px solid #222338;color:#34D399;font-weight:600;">${safeTier}</td></tr>
                <tr><td style="padding:9px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">CATEGORY</td><td align="right" style="padding:9px 14px;border-top:1px solid #222338;color:#E6E9F5;">${safeCategory}</td></tr>
                <tr><td style="padding:9px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">DOMAIN / URL</td><td align="right" style="padding:9px 14px;border-top:1px solid #222338;color:#E6E9F5;font-family:${FONT_MONO};">${safeDomain}</td></tr>
                <tr><td style="padding:9px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">SCAN ID</td><td align="right" style="padding:9px 14px;border-top:1px solid #222338;color:#E6E9F5;font-family:${FONT_MONO};">${scanLink}</td></tr>
                <tr><td style="padding:9px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">ASSISTANT TOPIC SEEN</td><td align="right" style="padding:9px 14px;border-top:1px solid #222338;color:#9BA3B3;font-family:${FONT_MONO};">${safeTopic}</td></tr>
                <tr><td style="padding:9px 14px;border-top:1px solid #222338;color:#7D8597;font-family:${FONT_MONO};font-size:11px;">RECEIVED</td><td align="right" style="padding:9px 14px;border-top:1px solid #222338;color:#9BA3B3;">${safeTime}</td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 24px 28px;">
              <div style="background-color:#0D0E1A;border:1px solid #222338;border-radius:10px;padding:16px;font-size:13.5px;line-height:22px;color:#F5F6FA;">
                ${safeMessageHtml}
              </div>
              <p style="margin:14px 0 0 0;font-size:12px;color:#9BA3B3;">
                <strong>Reply-To is set directly to ${safeEmail}.</strong> Hit Reply in your mail client to answer the customer in-thread with [${safeCode}].
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSupportFounderAlertText(
  payload: SupportTicketEmailPayload,
): string {
  return [
    `[${payload.priority === "high" ? "PRIORITY " : ""}${payload.ticketCode}] New Parsory Support Ticket`,
    "================================================================",
    `Customer     : ${payload.email}`,
    `Account Tier : ${formatTierLabel(payload.accountTier, payload.auditPassCredits)}`,
    `Category     : ${getSupportCategoryMeta(payload.category).label}`,
    `Subject      : ${payload.subject}`,
    `Domain / URL : ${payload.domainOrUrl ?? "—"}`,
    `Scan ID      : ${payload.scanId ?? "—"}`,
    `Topic Seen   : ${payload.assistantTopicId ?? "Direct escalation"}`,
    `Received     : ${formatBerlinTimestamp(payload.createdAtIso)} (Europe/Berlin)`,
    "",
    "--- Message ---",
    payload.message,
    "---------------",
    "",
    `Reply-To is set to ${payload.email}. Reply directly from your inbox to continue the thread.`,
  ].join("\n");
}

/* -------------------------------------------------------------------------- */
/*  Delivery Functions (Resend + Safe Dev Fallback)                           */
/* -------------------------------------------------------------------------- */

export async function sendSupportTicketCustomerAckEmail(
  payload: SupportTicketEmailPayload,
): Promise<{ deliveredVia: "resend" | "dev-console"; messageId?: string }> {
  const safeSubjectText = sanitizeEmailHeader(
    payload.locale === "de"
      ? `[${payload.ticketCode}] Eingangsbestätigung: ${payload.subject}`
      : `[${payload.ticketCode}] We received your request: ${payload.subject}`,
  );

  if (!env.resendApiKey) {
    if (env.nodeEnv === "development" || env.nodeEnv === "test") {
      console.log(
        `\n[PARSORY SUPPORT CUSTOMER ACK (${payload.email})]\n${buildSupportCustomerAckText(payload)}\n`,
      );
      return { deliveredVia: "dev-console" };
    }
    throw new Error(
      "RESEND_API_KEY is not configured for support acknowledgment emails.",
    );
  }

  const brandMark = loadBrandMark();
  const resend = new Resend(env.resendApiKey);
  const { data, error } = await resend.emails.send({
    from: env.supportFromEmail,
    to: [payload.email],
    replyTo: env.supportReplyToEmail,
    subject: safeSubjectText,
    headers: {
      "X-Entity-Ref-ID": payload.ticketCode,
    },
    html: buildSupportCustomerAckHtml(payload, brandMark !== null),
    text: buildSupportCustomerAckText(payload),
    ...(brandMark
      ? {
          attachments: [
            {
              filename: "parsory-mark.png",
              content: brandMark,
              contentType: "image/png",
              contentId: BRAND_MARK_CID,
            },
          ],
        }
      : {}),
  });

  if (error) {
    throw new Error(`Resend customer support ack failed: ${error.message}`);
  }

  return { deliveredVia: "resend", messageId: data?.id };
}

export async function sendSupportTicketFounderAlertEmail(
  payload: SupportTicketEmailPayload,
): Promise<{ deliveredVia: "resend" | "dev-console"; messageId?: string }> {
  const tierBadge = payload.accountTier.toUpperCase();
  const priorityTag = payload.priority === "high" ? "PRIORITY " : "";
  const safeSubjectText = sanitizeEmailHeader(
    `[${priorityTag}${payload.ticketCode}][${tierBadge}] ${payload.subject}`,
  );

  if (!env.resendApiKey) {
    if (env.nodeEnv === "development" || env.nodeEnv === "test") {
      console.log(
        `\n[PARSORY SUPPORT FOUNDER ALERT (${env.supportInboxEmail})]\n${buildSupportFounderAlertText(payload)}\n`,
      );
      return { deliveredVia: "dev-console" };
    }
    throw new Error(
      "RESEND_API_KEY is not configured for founder support alerts.",
    );
  }

  const resend = new Resend(env.resendApiKey);
  const { data, error } = await resend.emails.send({
    from: env.supportFromEmail,
    to: [env.supportInboxEmail],
    replyTo: payload.email,
    subject: safeSubjectText,
    headers: {
      "X-Entity-Ref-ID": `${payload.ticketCode}-triage`,
    },
    html: buildSupportFounderAlertHtml(payload),
    text: buildSupportFounderAlertText(payload),
  });

  if (error) {
    throw new Error(`Resend founder support alert failed: ${error.message}`);
  }

  return { deliveredVia: "resend", messageId: data?.id };
}
