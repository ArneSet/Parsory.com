import {
  formatDurationCompact,
  formatSubscriptionStatusLabel,
  type SupportTriageContext,
} from "@/lib/support/triage-context";
import { escapeHtml } from "@/lib/auth/email";
import type {
  SupportAccountTier,
  SupportTicketCategory,
  SupportTicketPriority,
} from "@/db/schema";
import { getSupportCategoryMeta } from "@/lib/support/validation";

export interface SupportFounderAlertTemplateData {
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
  /** Data-minimized internal triage context (present on server-dispatched founder alerts). */
  triage?: SupportTriageContext;
}

const FONT_SANS =
  "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const FONT_MONO =
  "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace";

function formatBerlinTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—";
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

function formatBerlinDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("de-DE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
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


function safeHttpsHref(url: string | null | undefined): string | null {
  if (!url || !url.startsWith("https://")) return null;
  return escapeHtml(url);
}

function renderScoreSummary(
  status: string,
  agentScore: number | null,
  metaScore: number | null,
): string {
  if (status === "completed") {
    const agent = agentScore !== null ? `Agent ${agentScore}/100` : "Completed";
    const meta = metaScore !== null ? ` · Meta ${metaScore}/100` : "";
    return `${agent}${meta}`;
  }
  return status.charAt(0).toUpperCase() + status.slice(1);
}

/* -------------------------------------------------------------------------- */
/*  Obsidian email design tokens (solid hex only: Outlook ignores rgba/alpha) */
/* -------------------------------------------------------------------------- */

const INK = {
  page: "#090910",
  card: "#131320",
  cardBorder: "#26263D",
  inset: "#0B0C16",
  insetHead: "#0F1020",
  hairline: "#222338",
  strong: "#F5F6FA",
  text: "#E6E9F5",
  body: "#C9CEDB",
  muted: "#9BA3B3",
  faint: "#7D8597",
  link: "#C4BDFF",
} as const;

type Tone = "mint" | "amber" | "rose" | "indigo" | "ember" | "neutral";

const TONES: Record<Tone, { fg: string; bg: string; border: string }> = {
  mint: { fg: "#34D399", bg: "#0F2A22", border: "#1E5A44" },
  amber: { fg: "#FDBA74", bg: "#2D1E12", border: "#6B3E1D" },
  rose: { fg: "#FDA4AF", bg: "#2C1218", border: "#6B2433" },
  indigo: { fg: "#C4BDFF", bg: "#1B1838", border: "#3A3478" },
  ember: { fg: "#FF8A3D", bg: "#2D1B10", border: "#6B3E1D" },
  neutral: { fg: "#9BA3B3", bg: "#171826", border: "#2A2B40" },
};

/** Parsory agent-readability tiers (85 / 65 / 45), mirrored from score-tier.ts. */
function scoreTone(score: number): { fg: string; bg: string; border: string } {
  if (score >= 85) return TONES.mint;
  if (score >= 65) return { fg: "#A9A1FF", bg: "#1B1838", border: "#3A3478" };
  if (score >= 45) return TONES.ember;
  return { fg: "#FB7185", bg: "#2C1218", border: "#6B2433" };
}

const WRAP = "word-break:break-word;overflow-wrap:anywhere;";
const WRAP_HARD = "word-break:break-all;overflow-wrap:anywhere;";

function pill(textHtml: string, tone: Tone, mono = true): string {
  const t = TONES[tone];
  return `<span style="display:inline-block;margin:0 6px 6px 0;padding:3px 8px;border-radius:999px;background-color:${t.bg};border:1px solid ${t.border};color:${t.fg};font-family:${mono ? FONT_MONO : FONT_SANS};font-size:10.5px;font-weight:600;letter-spacing:0.04em;line-height:14px;white-space:nowrap;">${textHtml}</span>`;
}

function scoreBadge(label: string, score: number | null): string {
  if (score === null) return "";
  const t = scoreTone(score);
  return `<span style="display:inline-block;margin:0 4px 4px 0;padding:2px 7px;border-radius:6px;background-color:${t.bg};border:1px solid ${t.border};color:${t.fg};font-family:${FONT_MONO};font-size:11px;font-weight:700;line-height:15px;white-space:nowrap;">${escapeHtml(label)} ${score}/100</span>`;
}

function statusBadge(status: string, agent: number | null, meta: number | null): string {
  if (status === "completed" && (agent !== null || meta !== null)) {
    return `${scoreBadge("Agent", agent)}${scoreBadge("Meta", meta)}`;
  }
  const tone: Tone = status === "failed" ? "rose" : status === "completed" ? "mint" : "neutral";
  return pill(escapeHtml(renderScoreSummary(status, agent, meta).toUpperCase()), tone);
}

function link(href: string, labelHtml: string, mono = false): string {
  return `<a href="${href}" style="color:${INK.link};text-decoration:underline;${mono ? `font-family:${FONT_MONO};font-size:12px;${WRAP_HARD}` : WRAP}">${labelHtml}</a>`;
}

function kvRow(label: string, valueHtml: string, isFirst = false): string {
  const border = isFirst ? "" : `border-top:1px solid ${INK.hairline};`;
  return `<tr><td width="112" valign="top" style="width:112px;padding:10px 12px 10px 0;${border}color:${INK.faint};font-family:${FONT_MONO};font-size:10.5px;letter-spacing:0.08em;line-height:17px;text-transform:uppercase;">${escapeHtml(label)}</td><td valign="top" style="padding:10px 0;${border}color:${INK.text};font-size:13px;line-height:19px;${WRAP}">${valueHtml}</td></tr>`;
}

function kvTable(rows: string[]): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">${rows.join("")}</table>`;
}

function subHeading(text: string): string {
  return `<div style="margin:14px 0 6px 0;padding-top:12px;border-top:1px solid ${INK.hairline};font-family:${FONT_MONO};font-size:10.5px;letter-spacing:0.1em;color:${INK.muted};text-transform:uppercase;">${escapeHtml(text)}</div>`;
}

/**
 * One stacked card: an eyebrow header strip and a body. Stacked (not side by
 * side) so the dossier reads identically in Outlook, Gmail and on a phone.
 */
function card(params: {
  eyebrow: string;
  aside?: string;
  body: string;
  borderColor?: string;
}): string {
  const border = params.borderColor ?? INK.hairline;
  return `<tr>
            <td style="padding:14px 24px 0 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${INK.inset}" style="background-color:${INK.inset};border:1px solid ${border};border-radius:12px;">
                <tr>
                  <td bgcolor="${INK.insetHead}" style="padding:10px 16px;background-color:${INK.insetHead};border-bottom:1px solid ${INK.hairline};border-radius:12px 12px 0 0;">
                    <span style="font-family:${FONT_MONO};font-size:10.5px;font-weight:600;letter-spacing:0.12em;color:${INK.muted};text-transform:uppercase;">${escapeHtml(params.eyebrow)}</span>${params.aside ? `<span style="font-family:${FONT_MONO};font-size:10.5px;color:${INK.faint};"> &nbsp;&middot;&nbsp; ${params.aside}</span>` : ""}
                  </td>
                </tr>
                <tr>
                  <td style="padding:4px 16px 10px 16px;">${params.body}</td>
                </tr>
              </table>
            </td>
          </tr>`;
}

function actionButton(href: string, label: string, primary: boolean): string {
  const style = primary
    ? `background-color:${INK.strong};border:1px solid ${INK.strong};color:#0B0C14;`
    : `background-color:${TONES.indigo.bg};border:1px solid ${TONES.indigo.border};color:${INK.text};`;
  return `<a href="${href}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 14px;border-radius:8px;${style}font-family:${FONT_SANS};font-size:12.5px;font-weight:600;line-height:16px;text-decoration:none;white-space:nowrap;">${escapeHtml(label)} &rarr;</a>`;
}

function subscriptionTone(
  status: string | null,
  cancelAtPeriodEnd: boolean,
): Tone {
  if (status === "past_due" || status === "unpaid" || status === "incomplete") return "rose";
  if (cancelAtPeriodEnd && (status === "active" || status === "trialing")) return "amber";
  if (status === "active" || status === "trialing") return "mint";
  return "neutral";
}

const SCAN_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pure presentation template for the internal Founder Triage Alert HTML email.
 *
 * Reading order is action-first: who and why (header), the security callout
 * for unverified guests, the customer's own words, one-click actions, then
 * stacked triage cards that render only when they carry data.
 *
 * Email-client contract: table layout, inline styles, solid hex colours with
 * `bgcolor` fallbacks, no images, no web fonts, no flex/grid, 640px max.
 * Security contract: every dynamic string goes through `escapeHtml`, every
 * link through `safeHttpsHref`; the template never queries data and never
 * renders raw IPs or raw User-Agents (GDPR Art. 5(1)(c)).
 */
export function buildSupportFounderAlertHtml(
  payload: SupportFounderAlertTemplateData,
): string {
  const triage = payload.triage;
  const isHigh = payload.priority === "high";
  const accent = isHigh ? TONES.ember : TONES.indigo;
  const accentSolid = isHigh ? "#FF8A3D" : "#6A5CFF";

  const safeCode = escapeHtml(payload.ticketCode);
  const safeEmail = escapeHtml(payload.email);
  const safeSubject = escapeHtml(payload.subject);
  const safeCategory = escapeHtml(getSupportCategoryMeta(payload.category).label);
  // An unverified guest's tier comes from an email lookup anyone could type, so it
  // is never shown as a confirmed (mint) tier; the amber callout carries the match.
  const isUnverifiedGuest = Boolean(triage && !triage.sessionVerified);
  const tierHtml = isUnverifiedGuest
    ? `<span style="color:${TONES.amber.fg};font-weight:600;">Guest (unverified)</span>`
    : `<span style="color:${TONES.mint.fg};font-weight:600;">${escapeHtml(formatTierLabel(payload.accountTier, payload.auditPassCredits))}</span>`;
  const safeTime = escapeHtml(`${formatBerlinTimestamp(payload.createdAtIso)} CET/CEST`);
  const safeMessageHtml = escapeHtml(payload.message).replace(/\r?\n/g, "<br />");

  const scanUrl =
    payload.scanId && SCAN_UUID_RE.test(payload.scanId)
      ? `https://parsory.com/scan/${encodeURIComponent(payload.scanId)}`
      : null;
  const scanReportHref = safeHttpsHref(triage?.affectedScan?.reportUrl ?? scanUrl);

  // Inbox preview line: the 10-second triage starts before the mail is opened.
  const preheader = escapeHtml(
    `${getSupportCategoryMeta(payload.category).label} · ${isUnverifiedGuest ? "Guest (unverified)" : formatTierLabel(payload.accountTier, payload.auditPassCredits)} · ${payload.message.replace(/\s+/g, " ").slice(0, 110)}`,
  );

  /* ------------------------------- Header -------------------------------- */
  const verificationPill = triage
    ? triage.sessionVerified
      ? pill("VERIFIED SESSION", "mint")
      : pill("UNVERIFIED GUEST", "amber")
    : "";
  const priorityPill = isHigh ? pill("PRIORITY", "ember") : pill("NORMAL", "indigo");
  const priorityReasonLine =
    isHigh && triage && triage.priorityReasons.length > 0
      ? `<div style="margin:2px 0 0 0;font-size:12px;line-height:18px;color:${TONES.amber.fg};">Priority reason: ${escapeHtml(triage.priorityReasons.join(" · "))}</div>`
      : "";

  const headerHtml = `<tr>
            <td style="padding:22px 24px 18px 24px;border-bottom:1px solid ${INK.hairline};">
              <div style="font-family:${FONT_MONO};font-size:11px;font-weight:600;letter-spacing:0.12em;line-height:16px;color:${accent.fg};">${isHigh ? "PRIORITY SUPPORT TICKET" : "NEW SUPPORT TICKET"} &middot; <span style="white-space:nowrap;">${safeCode}</span></div>
              <div style="margin:10px 0 0 0;line-height:0;">${priorityPill}${verificationPill}</div>
              ${priorityReasonLine}
              <h1 style="margin:10px 0 0 0;font-family:${FONT_SANS};font-size:20px;font-weight:700;line-height:27px;letter-spacing:-0.01em;color:#FFFFFF;${WRAP}">${safeSubject}</h1>
              <div style="margin:8px 0 0 0;font-size:12.5px;line-height:19px;color:${INK.muted};${WRAP}">
                <span style="color:${INK.strong};font-weight:600;">${safeEmail}</span> &middot; ${tierHtml} &middot; ${safeCategory} &middot; ${safeTime}
              </div>
            </td>
          </tr>`;

  /* ---------------------- Unverified guest callout ----------------------- */
  const unverifiedHtml =
    triage && !triage.sessionVerified && triage.unverifiedAccountMatch
      ? `<tr>
            <td style="padding:16px 24px 0 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${TONES.amber.bg}" style="background-color:${TONES.amber.bg};border:1px solid ${TONES.amber.border};border-left:3px solid ${TONES.amber.fg};border-radius:10px;">
                <tr>
                  <td style="padding:12px 14px;font-size:12.5px;line-height:19px;color:${TONES.amber.fg};">
                    <strong style="color:#FFE4C7;">Unverified account match (${escapeHtml(formatTierLabel(triage.unverifiedAccountMatch))})</strong><br />
                    Sent without an active login session, so account, Stripe and scan history were left out for GDPR and security reasons. Verify ownership before disclosing account details (ask the customer to reply from a signed-in ticket or confirm a recent invoice number).
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
      : "";

  /* --------------------------- Customer message -------------------------- */
  const messageHtml = `<tr>
            <td style="padding:16px 24px 0 24px;">
              <div style="margin:0 0 8px 0;font-family:${FONT_MONO};font-size:10.5px;font-weight:600;letter-spacing:0.12em;color:${INK.muted};text-transform:uppercase;">Customer Message</div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${INK.inset}" style="background-color:${INK.inset};border:1px solid ${INK.hairline};border-left:3px solid ${accentSolid};border-radius:10px;">
                <tr>
                  <td style="padding:14px 16px;font-size:14px;line-height:1.6;color:${INK.strong};${WRAP}">${safeMessageHtml}</td>
                </tr>
              </table>
            </td>
          </tr>`;

  /* ---------------------------- Quick actions ---------------------------- */
  const actions: Array<{ href: string; label: string }> = [];
  const account = triage?.sessionVerified ? triage.account : null;
  const customerHref = safeHttpsHref(account?.stripeCustomerUrl);
  if (customerHref && account) {
    actions.push({
      href: customerHref,
      label: `Open customer in ${account.stripeMode === "test" ? "Stripe Test" : "Stripe Live"}`,
    });
  }
  if (scanReportHref) actions.push({ href: scanReportHref, label: "Open scan report" });
  const topicHref = safeHttpsHref(triage?.assistant.topicUrl);
  if (topicHref) actions.push({ href: topicHref, label: "Open help article" });

  const actionsHtml =
    actions.length > 0
      ? `<tr>
            <td style="padding:14px 24px 0 24px;line-height:0;">${actions
              .map((a, i) => actionButton(a.href, a.label, i === 0))
              .join("")}</td>
          </tr>`
      : "";

  /* ----------------------------- Ticket facts ---------------------------- */
  const topicLabel = triage?.assistant.topicTitle
    ? escapeHtml(triage.assistant.topicTitle)
    : payload.assistantTopicId
      ? escapeHtml(payload.assistantTopicId)
      : "Direct escalation (no topic viewed)";
  const topicValueHtml = topicHref
    ? link(topicHref, topicLabel)
    : `<span style="color:${INK.muted};">${topicLabel}</span>`;

  const facts: Array<[string, string]> = [];
  if (payload.domainOrUrl) {
    facts.push([
      "Domain / URL",
      `<span style="font-family:${FONT_MONO};font-size:12.5px;${WRAP_HARD}">${escapeHtml(payload.domainOrUrl)}</span>`,
    ]);
  }
  if (payload.scanId) {
    facts.push([
      "Scan ID",
      scanUrl
        ? link(escapeHtml(scanUrl), escapeHtml(payload.scanId), true)
        : `<span style="font-family:${FONT_MONO};font-size:12px;${WRAP_HARD}">${escapeHtml(payload.scanId)}</span>`,
    ]);
  }
  if (!triage) facts.push(["Assistant topic seen", topicValueHtml]);
  facts.push(["Received", `<span style="color:${INK.muted};">${safeTime}</span>`]);
  const factRows = facts.map(([label, value], idx) => kvRow(label, value, idx === 0));
  const factsHtml = card({ eyebrow: "Ticket", body: kvTable(factRows) });

  /* --------------------------- Account & billing ------------------------- */
  let accountHtml = "";
  if (account) {
    const subLabel = formatSubscriptionStatusLabel(
      account.subscriptionStatus,
      account.cancelAtPeriodEnd,
    );
    const subTone = TONES[subscriptionTone(account.subscriptionStatus, account.cancelAtPeriodEnd)];
    const periodEnd = account.subscriptionPeriodEndIso
      ? ` <span style="color:${INK.faint};">(period end ${escapeHtml(formatBerlinDate(account.subscriptionPeriodEndIso))})</span>`
      : "";

    const stripeParts: string[] = [];
    if (customerHref && account.stripeCustomerId) {
      stripeParts.push(link(customerHref, escapeHtml(account.stripeCustomerId), true));
    } else if (account.stripeCustomerId) {
      stripeParts.push(
        `<span style="font-family:${FONT_MONO};font-size:12px;color:${INK.body};">${escapeHtml(account.stripeCustomerId)}</span>`,
      );
    }
    const subHref = safeHttpsHref(account.stripeSubscriptionUrl);
    if (subHref && account.stripeSubscriptionId) {
      stripeParts.push(link(subHref, escapeHtml(account.stripeSubscriptionId), true));
    } else if (account.stripeSubscriptionId) {
      stripeParts.push(
        `<span style="font-family:${FONT_MONO};font-size:12px;color:${INK.body};">${escapeHtml(account.stripeSubscriptionId)}</span>`,
      );
    }

    const rows = [
      kvRow(
        "Customer since",
        `${escapeHtml(formatBerlinDate(account.createdAtIso))} <span style="color:${INK.faint};">&middot; last login ${escapeHtml(formatBerlinTimestamp(account.lastLoginAtIso))}</span>`,
        true,
      ),
      kvRow(
        "Subscription",
        `<strong style="color:${subTone.fg};font-weight:600;">${escapeHtml(subLabel)}</strong>${periodEnd}`,
      ),
      kvRow(
        "Unlocks / domains",
        `<span style="font-family:${FONT_MONO};font-size:12.5px;">${account.auditPassCredits} unlock${account.auditPassCredits === 1 ? "" : "s"}</span> <span style="color:${INK.faint};">&middot;</span> ${account.monitoredDomainsCount} monitored domain${account.monitoredDomainsCount === 1 ? "" : "s"}`,
      ),
      kvRow(
        account.stripeMode === "test" ? "Stripe (test)" : "Stripe",
        stripeParts.length > 0
          ? stripeParts.join("<br />")
          : `<span style="color:${INK.faint};">No Stripe customer yet</span>`,
      ),
    ];

    let cancellationHtml = "";
    if (triage?.latestCancellation) {
      const c = triage.latestCancellation;
      const cType = c.terminationType === "extraordinary" ? "Extraordinary" : "Ordinary";
      const cEnd = c.effectiveEndDateIso
        ? ` · effective ${formatBerlinDate(c.effectiveEndDateIso)}`
        : c.requestedEndDate
          ? ` · requested ${c.requestedEndDate}`
          : "";
      cancellationHtml = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${TONES.amber.bg}" style="margin:6px 0 4px 0;background-color:${TONES.amber.bg};border:1px solid ${TONES.amber.border};border-radius:8px;">
                <tr><td style="padding:9px 12px;font-size:12.5px;line-height:18px;color:${TONES.amber.fg};${WRAP}"><strong style="color:#FFE4C7;">§ 312k cancellation:</strong> ${escapeHtml(`${cType} (${c.status})${cEnd}`)} <span style="color:#C9A27E;">&middot; submitted ${escapeHtml(formatBerlinTimestamp(c.createdAtIso))}</span></td></tr>
              </table>`;
    }

    let checkoutsHtml = "";
    if (triage && triage.recentCheckouts.length > 0) {
      const coRows = triage.recentCheckouts
        .map((co, idx) => {
          const border = idx === 0 ? "" : `border-top:1px solid ${INK.hairline};`;
          const sessionHref = safeHttpsHref(co.stripeSessionUrl);
          const display = co.stripeSessionId
            ? escapeHtml(
                co.stripeSessionId.length > 24
                  ? `${co.stripeSessionId.slice(0, 20)}…`
                  : co.stripeSessionId,
              )
            : "&mdash;";
          const session = sessionHref
            ? link(sessionHref, display, true)
            : `<span style="font-family:${FONT_MONO};font-size:12px;color:${INK.faint};">${display}</span>`;
          return `<tr>
                  <td valign="top" style="padding:8px 8px 8px 0;${border}font-size:12.5px;line-height:18px;color:${INK.text};${WRAP}">${escapeHtml(co.tierLabel)}<br /><span style="font-size:11.5px;color:${INK.faint};">${escapeHtml(formatBerlinTimestamp(co.createdAtIso))}</span></td>
                  <td valign="top" align="right" style="padding:8px 0;${border}">${session}</td>
                </tr>`;
        })
        .join("");
      checkoutsHtml = `${subHeading(`Recent checkouts (last ${triage.recentCheckouts.length})`)}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">${coRows}</table>`;
    }

    accountHtml = card({
      eyebrow: "Account & Billing Triage",
      body: `${kvTable(rows)}${cancellationHtml}${checkoutsHtml}`,
    });
  }

  /* -------------------------------- Scans -------------------------------- */
  let scansHtml = "";
  if (triage && (triage.affectedScan || triage.recentScans.length > 0)) {
    let affected = "";
    const s = triage.affectedScan;
    if (s) {
      const reportHref = safeHttpsHref(s.reportUrl);
      const duration = formatDurationCompact(s.durationMs);
      const meta = [
        escapeHtml(s.filterMode),
        duration ? escapeHtml(duration) : null,
        s.deepUnlocked ? "unlocked" : "free preview",
      ]
        .filter(Boolean)
        .join(" &middot; ");
      const rows = [
        kvRow(
          "Target URL",
          reportHref
            ? link(reportHref, escapeHtml(s.targetUrl), true)
            : `<span style="font-family:${FONT_MONO};font-size:12px;${WRAP_HARD}">${escapeHtml(s.targetUrl)}</span>`,
          true,
        ),
        kvRow(
          "Result",
          `${statusBadge(s.status, s.agentReadabilityScore, s.metadataIntegrityScore)}<br /><span style="font-size:12px;color:${INK.muted};">${meta}</span>`,
        ),
        kvRow("Scanned at", `<span style="color:${INK.muted};">${escapeHtml(`${formatBerlinTimestamp(s.createdAtIso)} CET/CEST`)}</span>`),
      ];
      const errorBlock = s.errorMessage
        ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${TONES.rose.bg}" style="margin:4px 0 6px 0;background-color:${TONES.rose.bg};border:1px solid ${TONES.rose.border};border-radius:8px;">
                <tr><td style="padding:10px 12px;">
                  <div style="font-family:${FONT_MONO};font-size:10px;font-weight:600;letter-spacing:0.12em;color:#F28B9B;text-transform:uppercase;">Scan error</div>
                  <div style="margin-top:4px;font-family:${FONT_MONO};font-size:12px;line-height:18px;color:${TONES.rose.fg};${WRAP_HARD}">${escapeHtml(s.errorMessage)}</div>
                </td></tr>
              </table>`
        : "";
      affected = `${kvTable(rows)}${errorBlock}`;
    }

    let recent = "";
    if (triage.recentScans.length > 0) {
      const rows = triage.recentScans
        .map((r, idx) => {
          const border = idx === 0 ? "" : `border-top:1px solid ${INK.hairline};`;
          const href = safeHttpsHref(r.reportUrl);
          const domain = href
            ? link(href, escapeHtml(r.domain), true)
            : `<span style="font-family:${FONT_MONO};font-size:12px;color:${INK.text};">${escapeHtml(r.domain)}</span>`;
          const tags = [
            triage.affectedScan?.id === r.id ? pill("SELECTED", "amber") : "",
            r.deepUnlocked ? pill("UNLOCKED", "mint") : "",
          ].join("");
          const result = r.errorMessage
            ? `<span style="font-size:12px;line-height:17px;color:${TONES.rose.fg};${WRAP}">Failed: ${escapeHtml(r.errorMessage)}</span>`
            : statusBadge(r.status, r.agentReadabilityScore, r.metadataIntegrityScore);
          return `<tr>
                  <td valign="top" style="padding:9px 8px 9px 0;${border}line-height:18px;">${domain}<br /><span style="font-size:11.5px;color:${INK.faint};">${escapeHtml(formatBerlinTimestamp(r.createdAtIso))}</span>${tags ? `<div style="margin-top:5px;line-height:0;">${tags}</div>` : ""}</td>
                  <td valign="top" align="right" width="44%" style="width:44%;padding:9px 0;${border}">${result}</td>
                </tr>`;
        })
        .join("");
      recent = `${s ? subHeading(`Recent Account Scans (last ${triage.recentScans.length})`) : ""}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">${rows}</table>`;
    }

    scansHtml = card({
      eyebrow: s ? "Affected Scan Diagnostics" : `Recent Account Scans (last ${triage.recentScans.length})`,
      aside: s ? escapeHtml(s.domain) : undefined,
      body: `${affected}${recent}`,
      borderColor: s?.status === "failed" ? TONES.rose.border : undefined,
    });
  }

  /* -------------------------- Assistant & origin ------------------------- */
  let originHtml = "";
  if (triage) {
    const quote = triage.assistant.lastQuery
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 4px 0;">
                <tr><td style="padding:2px 0 2px 12px;border-left:3px solid ${TONES.indigo.border};font-size:13.5px;line-height:20px;color:${INK.strong};${WRAP}">&ldquo;${escapeHtml(triage.assistant.lastQuery)}&rdquo;<div style="margin-top:3px;font-size:11px;color:${INK.faint};">Last question asked to Ask Parsory</div></td></tr>
              </table>`
      : "";
    const originMeta = [
      triage.origin.sourcePath ? `Page: ${triage.origin.sourcePath}` : null,
      `Locale: ${triage.origin.locale.toUpperCase()}`,
      triage.origin.clientSummary ? `Client: ${triage.origin.clientSummary}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    const rows = [
      kvRow("Help article", topicValueHtml, true),
      kvRow(
        "Origin",
        `<span style="font-family:${FONT_MONO};font-size:12px;color:${INK.body};">${escapeHtml(originMeta)}</span>`,
      ),
    ];
    originHtml = card({ eyebrow: "Assistant & Session Origin", body: `${quote}${kvTable(rows)}` });
  }

  /* ----------------------------- Prior tickets --------------------------- */
  let priorHtml = "";
  if (triage?.sessionVerified && triage.priorTickets.length > 0) {
    const rows = triage.priorTickets
      .map((pt, idx) => {
        const border = idx === 0 ? "" : `border-top:1px solid ${INK.hairline};`;
        const tone: Tone = pt.status === "open" ? "amber" : pt.status === "answered" ? "indigo" : "neutral";
        return `<tr>
                  <td valign="top" style="padding:9px 8px 9px 0;${border}line-height:18px;"><span style="font-family:${FONT_MONO};font-size:11.5px;color:${INK.link};white-space:nowrap;">${escapeHtml(pt.ticketCode)}</span><br /><span style="font-size:12.5px;color:${INK.text};${WRAP}">${escapeHtml(pt.subject)}</span></td>
                  <td valign="top" align="right" width="34%" style="width:34%;padding:9px 0;${border}line-height:0;">${pill(escapeHtml(pt.status.toUpperCase()), tone)}<div style="font-size:11.5px;line-height:16px;color:${INK.faint};">${escapeHtml(formatBerlinDate(pt.createdAtIso))}</div></td>
                </tr>`;
      })
      .join("");
    priorHtml = card({
      eyebrow: `Prior Tickets (${triage.priorTickets.length})`,
      body: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">${rows}</table>`,
    });
  }

  /* -------------------------------- Footer ------------------------------- */
  const footerHtml = `<tr>
            <td style="padding:18px 24px 22px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid ${INK.hairline};">
                <tr><td style="padding-top:14px;font-size:12.5px;line-height:19px;color:${INK.muted};${WRAP}">
                  <strong style="color:${INK.strong};">Reply-To is set directly to ${safeEmail}.</strong> Hit Reply in your mail client to answer the customer in-thread with [${safeCode}].
                  <div style="margin-top:8px;font-size:11px;line-height:17px;color:${INK.faint};">Internal triage dossier for Parsory support only. Data-minimised: no IP addresses or raw User-Agents. Do not forward outside Parsory.</div>
                </td></tr>
              </table>
            </td>
          </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>[${safeCode}] New Parsory Support Ticket</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:${INK.page};color:${INK.text};font-family:${FONT_SANS};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${INK.page};">${preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${INK.page}" style="background-color:${INK.page};">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${INK.card}" style="max-width:640px;background-color:${INK.card};border:1px solid ${isHigh ? TONES.ember.border : INK.cardBorder};border-radius:16px;overflow:hidden;">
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
          ${headerHtml}
          ${unverifiedHtml}
          ${messageHtml}
          ${actionsHtml}
          ${factsHtml}
          ${accountHtml}
          ${scansHtml}
          ${originHtml}
          ${priorHtml}
          ${footerHtml}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSupportFounderAlertText(
  payload: SupportFounderAlertTemplateData,
): string {
  const triage = payload.triage;
  const lines: string[] = [
    `[${payload.priority === "high" ? "PRIORITY " : ""}${payload.ticketCode}] New Parsory Support Ticket`,
    "================================================================",
    `Customer     : ${payload.email}${triage ? (triage.sessionVerified ? " (verified session)" : " (UNVERIFIED guest)") : ""}`,
    `Account Tier : ${formatTierLabel(payload.accountTier, payload.auditPassCredits)}`,
    `Category     : ${getSupportCategoryMeta(payload.category).label}`,
    ...(payload.priority === "high" && triage && triage.priorityReasons.length > 0
      ? [`Priority Why : ${triage.priorityReasons.join(" | ")}`]
      : []),
    `Subject      : ${payload.subject}`,
    `Domain / URL : ${payload.domainOrUrl ?? "—"}`,
    `Scan ID      : ${payload.scanId ?? "—"}`,
    `Topic Seen   : ${triage?.assistant.topicTitle ?? payload.assistantTopicId ?? "Direct escalation"}`,
    ...(triage?.assistant.topicUrl ? [`Help Article : ${triage.assistant.topicUrl}`] : []),
    `Received     : ${formatBerlinTimestamp(payload.createdAtIso)} (Europe/Berlin)`,
    "",
    "--- Message ---",
    payload.message,
    "---------------",
  ];

  if (triage) {
    lines.push("", "--- Triage Context ---");

    if (!triage.sessionVerified && triage.unverifiedAccountMatch) {
      lines.push(
        `WARNING      : Unverified guest matched existing ${formatTierLabel(triage.unverifiedAccountMatch)} account. Account/Stripe/scan history omitted (GDPR & security). Verify identity first.`,
      );
    }

    if (triage.sessionVerified && triage.account) {
      const acc = triage.account;
      lines.push(
        `Customer Since : ${formatBerlinDate(acc.createdAtIso)} | Last login: ${formatBerlinTimestamp(acc.lastLoginAtIso)}`,
        `Subscription   : ${formatSubscriptionStatusLabel(acc.subscriptionStatus, acc.cancelAtPeriodEnd)}${acc.subscriptionPeriodEndIso ? ` (ends ${formatBerlinDate(acc.subscriptionPeriodEndIso)})` : ""}`,
        `Unlocks/Domains: ${acc.auditPassCredits} unlock(s) | ${acc.monitoredDomainsCount} monitored`,
        `Stripe Customer: ${acc.stripeCustomerUrl ?? acc.stripeCustomerId ?? "None"}`,
      );
      if (acc.stripeSubscriptionUrl || acc.stripeSubscriptionId) {
        lines.push(`Stripe Sub     : ${acc.stripeSubscriptionUrl ?? acc.stripeSubscriptionId}`);
      }
      if (triage.latestCancellation) {
        const c = triage.latestCancellation;
        lines.push(
          `Cancellation   : ${c.terminationType} (${c.status}) submitted ${formatBerlinTimestamp(c.createdAtIso)}${c.effectiveEndDateIso ? ` | effective ${formatBerlinDate(c.effectiveEndDateIso)}` : ""}`,
        );
      }
      if (triage.recentCheckouts.length > 0) {
        lines.push("Recent Checkouts:");
        for (const co of triage.recentCheckouts) {
          lines.push(
            `  - ${co.tierLabel} @ ${formatBerlinTimestamp(co.createdAtIso)}${co.stripeSessionUrl ? ` (${co.stripeSessionUrl})` : co.stripeSessionId ? ` (${co.stripeSessionId})` : ""}`,
          );
        }
      }
    }

    if (triage.affectedScan) {
      const s = triage.affectedScan;
      const dur = formatDurationCompact(s.durationMs);
      lines.push(
        `Affected Scan  : ${s.targetUrl} (${renderScoreSummary(s.status, s.agentReadabilityScore, s.metadataIntegrityScore)}, ${s.filterMode}${dur ? `, ${dur}` : ""}, ${s.deepUnlocked ? "unlocked" : "free"})`,
        `Scan Report    : ${s.reportUrl}`,
      );
      if (s.errorMessage) {
        lines.push(`Scan Error     : ${s.errorMessage}`);
      }
    }

    if (triage.recentScans.length > 0) {
      lines.push("Recent Scans:");
      for (const s of triage.recentScans) {
        const detail = s.errorMessage
          ? `Failed: ${s.errorMessage}`
          : renderScoreSummary(s.status, s.agentReadabilityScore, s.metadataIntegrityScore);
        lines.push(
          `  - ${s.domain} | ${detail} | ${formatBerlinTimestamp(s.createdAtIso)} | ${s.reportUrl}`,
        );
      }
    }

    if (triage.assistant.lastQuery) {
      lines.push(`Last Ask Query : "${triage.assistant.lastQuery}"`);
    }

    const originParts = [
      triage.origin.sourcePath ? `Page ${triage.origin.sourcePath}` : null,
      `Locale ${triage.origin.locale.toUpperCase()}`,
      triage.origin.clientSummary ? `Client ${triage.origin.clientSummary}` : null,
    ].filter(Boolean);
    if (originParts.length > 0) {
      lines.push(`Origin         : ${originParts.join(" | ")}`);
    }

    if (triage.priorTickets.length > 0) {
      lines.push("Prior Tickets:");
      for (const pt of triage.priorTickets) {
        lines.push(
          `  - ${pt.ticketCode} [${pt.status}] ${pt.subject} (${formatBerlinDate(pt.createdAtIso)})`,
        );
      }
    }
  }

  lines.push(
    "",
    `Reply-To is set to ${payload.email}. Reply directly from your inbox to continue the thread.`,
  );
  return lines.join("\n");
}
