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

function kvRow(label: string, valueHtml: string, isFirst = false): string {
  const border = isFirst ? "" : "border-top:1px solid #222338;";
  return `<tr><td style="padding:9px 14px;${border}color:#7D8597;font-family:${FONT_MONO};font-size:11px;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td><td align="right" style="padding:9px 14px;${border}color:#E6E9F5;vertical-align:top;">${valueHtml}</td></tr>`;
}

function sectionHeader(eyebrow: string): string {
  return `<div style="font-family:${FONT_MONO};font-size:10.5px;letter-spacing:0.12em;color:#8E96A8;margin:0 0 8px 0;text-transform:uppercase;">${escapeHtml(eyebrow)}</div>`;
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

/**
 * Pure presentation template for the internal Founder Triage Alert HTML email.
 *
 * UI-polish seam: this file renders only pre-validated, GDPR-minimized
 * `SupportFounderAlertTemplateData` (zero DB queries, zero raw IPs, zero raw
 * User-Agents). Keep all dynamic strings passed through `escapeHtml` and all
 * link targets validated through `safeHttpsHref`.
 */
export function buildSupportFounderAlertHtml(
  payload: SupportFounderAlertTemplateData,
): string {
  const triage = payload.triage;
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
  const safeMessageHtml = escapeHtml(payload.message).replace(/\r?\n/g, "<br />");
  const isHigh = payload.priority === "high";

  const scanLink =
    payload.scanId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      payload.scanId,
    )
      ? `<a href="https://parsory.com/scan/${encodeURIComponent(payload.scanId)}" style="color:#C4BDFF;text-decoration:underline;">${safeScanId}</a>`
      : safeScanId;

  const priorityReasonLine =
    isHigh && triage && triage.priorityReasons.length > 0
      ? `<div style="margin-top:6px;font-size:12px;color:#FDBA74;">Priority reason: ${escapeHtml(triage.priorityReasons.join(" · "))}</div>`
      : "";

  const verificationBadgeHtml = triage
    ? triage.sessionVerified
      ? `<span style="display:inline-block;margin-left:8px;padding:2px 7px;border-radius:999px;background-color:#0F2E24;border:1px solid #1E5A44;color:#34D399;font-family:${FONT_MONO};font-size:10px;font-weight:600;">VERIFIED SESSION</span>`
      : `<span style="display:inline-block;margin-left:8px;padding:2px 7px;border-radius:999px;background-color:#2D1E12;border:1px solid #6B3E1D;color:#FDBA74;font-family:${FONT_MONO};font-size:10px;font-weight:600;">UNVERIFIED GUEST</span>`
    : "";

  const unverifiedWarningHtml =
    triage && !triage.sessionVerified && triage.unverifiedAccountMatch
      ? `<tr>
          <td style="padding:14px 28px 0 28px;">
            <div style="background-color:#251811;border:1px solid #6B3E1D;border-radius:10px;padding:12px 14px;font-size:12.5px;line-height:19px;color:#FDBA74;">
              <strong>Unverified account match (${escapeHtml(formatTierLabel(triage.unverifiedAccountMatch))}):</strong>
              Submitted without an active login session. Account, Stripe, and scan history were omitted for GDPR &amp; security protection. Verify ownership before disclosing account details.
            </div>
          </td>
        </tr>`
      : "";

  // Assistant topic display (prefer human-readable title + direct link to playbook)
  const topicHref = safeHttpsHref(triage?.assistant.topicUrl);
  const topicLabel = triage?.assistant.topicTitle
    ? escapeHtml(triage.assistant.topicTitle)
    : payload.assistantTopicId
      ? escapeHtml(payload.assistantTopicId)
      : "Direct escalation (no topic viewed)";
  const topicValueHtml = topicHref
    ? `<a href="${topicHref}" style="color:#C4BDFF;text-decoration:underline;">${topicLabel}</a>`
    : `<span style="color:#9BA3B3;">${topicLabel}</span>`;

  // --- TRIAGE SECTION 1: ACCOUNT & BILLING (verified sessions only) ---
  let accountSectionHtml = "";
  if (triage?.sessionVerified && triage.account) {
    const acc = triage.account;
    const stripeModeBadge = acc.stripeMode
      ? acc.stripeMode === "test"
        ? "Stripe Test"
        : "Stripe Live"
      : "Stripe";
    const customerHref = safeHttpsHref(acc.stripeCustomerUrl);
    const subHref = safeHttpsHref(acc.stripeSubscriptionUrl);

    const stripeLinks: string[] = [];
    if (customerHref && acc.stripeCustomerId) {
      stripeLinks.push(
        `<a href="${customerHref}" style="color:#C4BDFF;text-decoration:underline;font-family:${FONT_MONO};font-size:12px;">${escapeHtml(stripeModeBadge)}: ${escapeHtml(acc.stripeCustomerId)}</a>`,
      );
    } else if (acc.stripeCustomerId) {
      stripeLinks.push(
        `<span style="font-family:${FONT_MONO};font-size:12px;color:#C9CEDB;">${escapeHtml(acc.stripeCustomerId)}</span>`,
      );
    }
    if (subHref && acc.stripeSubscriptionId) {
      stripeLinks.push(
        `<a href="${subHref}" style="color:#C4BDFF;text-decoration:underline;font-family:${FONT_MONO};font-size:12px;">Sub: ${escapeHtml(acc.stripeSubscriptionId)}</a>`,
      );
    }

    const subStatusText = formatSubscriptionStatusLabel(
      acc.subscriptionStatus,
      acc.cancelAtPeriodEnd,
    );
    const periodEndSuffix = acc.subscriptionPeriodEndIso
      ? ` (period end ${formatBerlinDate(acc.subscriptionPeriodEndIso)})`
      : "";

    const accountRows = [
      kvRow(
        "CUSTOMER SINCE",
        `${escapeHtml(formatBerlinDate(acc.createdAtIso))} · Last login ${escapeHtml(formatBerlinTimestamp(acc.lastLoginAtIso))}`,
        true,
      ),
      kvRow(
        "SUBSCRIPTION",
        `${escapeHtml(subStatusText)}${escapeHtml(periodEndSuffix)}`,
      ),
      kvRow(
        "UNLOCKS / DOMAINS",
        `<span style="font-family:${FONT_MONO};">${acc.auditPassCredits} unlock${acc.auditPassCredits === 1 ? "" : "s"}</span> · ${acc.monitoredDomainsCount} monitored`,
      ),
      kvRow(
        "STRIPE",
        stripeLinks.length > 0
          ? stripeLinks.join(" &nbsp;&middot;&nbsp; ")
          : `<span style="color:#7D8597;">No Stripe customer yet</span>`,
      ),
    ];

    if (triage.latestCancellation) {
      const c = triage.latestCancellation;
      const cType = c.terminationType === "extraordinary" ? "Extraordinary" : "Ordinary";
      const cEnd = c.effectiveEndDateIso
        ? ` · effective ${formatBerlinDate(c.effectiveEndDateIso)}`
        : c.requestedEndDate
          ? ` · requested ${c.requestedEndDate}`
          : "";
      accountRows.push(
        kvRow(
          "CANCELLATION (§ 312k)",
          `<span style="color:#FDBA74;">${escapeHtml(`${cType} (${c.status})${cEnd} · ${formatBerlinTimestamp(c.createdAtIso)}`)}</span>`,
        ),
      );
    }

    let checkoutsHtml = "";
    if (triage.recentCheckouts.length > 0) {
      const checkoutRows = triage.recentCheckouts
        .map((co, idx) => {
          const border = idx === 0 ? "" : "border-top:1px solid #222338;";
          const sessionHref = safeHttpsHref(co.stripeSessionUrl);
          const sessionDisplay = co.stripeSessionId
            ? escapeHtml(
                co.stripeSessionId.length > 26
                  ? `${co.stripeSessionId.slice(0, 22)}…`
                  : co.stripeSessionId,
              )
            : "—";
          const sessionCell = sessionHref
            ? `<a href="${sessionHref}" style="color:#C4BDFF;text-decoration:underline;font-family:${FONT_MONO};font-size:11.5px;">${sessionDisplay}</a>`
            : `<span style="font-family:${FONT_MONO};font-size:11.5px;color:#7D8597;">${sessionDisplay}</span>`;
          return `<tr>
            <td style="padding:8px 12px;${border}color:#E6E9F5;font-size:12.5px;">${escapeHtml(co.tierLabel)}</td>
            <td style="padding:8px 12px;${border}color:#9BA3B3;font-size:12px;white-space:nowrap;">${escapeHtml(formatBerlinTimestamp(co.createdAtIso))}</td>
            <td align="right" style="padding:8px 12px;${border}">${sessionCell}</td>
          </tr>`;
        })
        .join("");

      checkoutsHtml = `<div style="margin-top:12px;">
        ${sectionHeader("Recent Checkouts (last 3)")}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;">
          ${checkoutRows}
        </table>
      </div>`;
    }

    accountSectionHtml = `<!-- TRIAGE SECTION: ACCOUNT & BILLING -->
    <tr>
      <td style="padding:18px 28px 0 28px;">
        ${sectionHeader("Account & Billing Triage")}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;font-size:12.5px;">
          ${accountRows.join("")}
        </table>
        ${checkoutsHtml}
      </td>
    </tr>`;
  }

  // --- TRIAGE SECTION 2: AFFECTED SCAN & RECENT SCANS ---
  let scansSectionHtml = "";
  if (triage && (triage.affectedScan || triage.recentScans.length > 0)) {
    let affectedHtml = "";
    if (triage.affectedScan) {
      const s = triage.affectedScan;
      const reportHref = safeHttpsHref(s.reportUrl);
      const duration = formatDurationCompact(s.durationMs);
      const scoreText = renderScoreSummary(
        s.status,
        s.agentReadabilityScore,
        s.metadataIntegrityScore,
      );
      const affectedRows = [
        kvRow(
          "TARGET URL",
          reportHref
            ? `<a href="${reportHref}" style="color:#C4BDFF;text-decoration:underline;font-family:${FONT_MONO};font-size:12px;">${escapeHtml(s.targetUrl)}</a>`
            : `<span style="font-family:${FONT_MONO};font-size:12px;">${escapeHtml(s.targetUrl)}</span>`,
          true,
        ),
        kvRow(
          "RESULT",
          `<strong style="color:${s.status === "failed" ? "#FDA4AF" : "#34D399"};">${escapeHtml(scoreText)}</strong> · ${escapeHtml(s.filterMode)}${duration ? ` · ${escapeHtml(duration)}` : ""} · ${s.deepUnlocked ? "Unlocked" : "Free preview"}`,
        ),
        kvRow("SCANNED AT", escapeHtml(`${formatBerlinTimestamp(s.createdAtIso)} CET/CEST`)),
      ];
      if (s.errorMessage) {
        affectedRows.push(
          kvRow(
            "SCAN ERROR",
            `<span style="color:#FDA4AF;font-family:${FONT_MONO};font-size:12px;">${escapeHtml(s.errorMessage)}</span>`,
          ),
        );
      }
      affectedHtml = `<div style="margin-bottom:${triage.recentScans.length > 0 ? "12px" : "0"};">
        ${sectionHeader("Affected Scan Diagnostics")}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid ${s.status === "failed" ? "#6B2433" : "#222338"};border-radius:10px;font-size:12.5px;">
          ${affectedRows.join("")}
        </table>
      </div>`;
    }

    let recentHtml = "";
    if (triage.recentScans.length > 0) {
      const scanRows = triage.recentScans
        .map((s, idx) => {
          const border = idx === 0 ? "" : "border-top:1px solid #222338;";
          const href = safeHttpsHref(s.reportUrl);
          const isAffected = triage.affectedScan?.id === s.id;
          const domainCell = href
            ? `<a href="${href}" style="color:#C4BDFF;text-decoration:underline;font-family:${FONT_MONO};font-size:12px;">${escapeHtml(s.domain)}</a>`
            : `<span style="font-family:${FONT_MONO};font-size:12px;color:#E6E9F5;">${escapeHtml(s.domain)}</span>`;
          const badge = isAffected
            ? ` <span style="font-family:${FONT_MONO};font-size:10px;color:#FDBA74;">[SELECTED]</span>`
            : s.deepUnlocked
              ? ` <span style="font-family:${FONT_MONO};font-size:10px;color:#34D399;">[UNLOCKED]</span>`
              : "";
          const statusColor = s.status === "failed" ? "#FDA4AF" : "#E6E9F5";
          const detail = s.errorMessage
            ? `Failed: ${s.errorMessage}`
            : renderScoreSummary(s.status, s.agentReadabilityScore, s.metadataIntegrityScore);
          return `<tr>
            <td style="padding:8px 12px;${border}">${domainCell}${badge}</td>
            <td style="padding:8px 12px;${border}color:${statusColor};font-size:12px;">${escapeHtml(detail)}</td>
            <td align="right" style="padding:8px 12px;${border}color:#9BA3B3;font-size:11.5px;white-space:nowrap;">${escapeHtml(formatBerlinTimestamp(s.createdAtIso))}</td>
          </tr>`;
        })
        .join("");

      recentHtml = `<div>
        ${sectionHeader("Recent Account Scans (last 5)")}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;">
          ${scanRows}
        </table>
      </div>`;
    }

    scansSectionHtml = `<!-- TRIAGE SECTION: SCANS -->
    <tr>
      <td style="padding:18px 28px 0 28px;">
        ${affectedHtml}
        ${recentHtml}
      </td>
    </tr>`;
  }

  // --- TRIAGE SECTION 3: ASSISTANT & ORIGIN ---
  let originSectionHtml = "";
  if (triage) {
    const originRows: string[] = [];
    if (triage.assistant.lastQuery) {
      originRows.push(
        kvRow(
          "LAST ASSISTANT QUERY",
          `<span style="color:#F5F6FA;">&ldquo;${escapeHtml(triage.assistant.lastQuery)}&rdquo;</span>`,
          originRows.length === 0,
        ),
      );
    }
    originRows.push(
      kvRow("HELP ARTICLE", topicValueHtml, originRows.length === 0),
    );
    const originMeta = [
      triage.origin.sourcePath ? `Page: ${triage.origin.sourcePath}` : null,
      `Locale: ${triage.origin.locale.toUpperCase()}`,
      triage.origin.clientSummary ? `Client: ${triage.origin.clientSummary}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    originRows.push(
      kvRow(
        "ORIGIN",
        `<span style="font-family:${FONT_MONO};font-size:12px;color:#C9CEDB;">${escapeHtml(originMeta)}</span>`,
      ),
    );

    originSectionHtml = `<!-- TRIAGE SECTION: ASSISTANT & ORIGIN -->
    <tr>
      <td style="padding:18px 28px 0 28px;">
        ${sectionHeader("Assistant & Session Origin")}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;font-size:12.5px;">
          ${originRows.join("")}
        </table>
      </td>
    </tr>`;
  }

  // --- TRIAGE SECTION 4: PRIOR TICKETS (verified sessions only) ---
  let priorTicketsHtml = "";
  if (triage?.sessionVerified && triage.priorTickets.length > 0) {
    const rows = triage.priorTickets
      .map((pt, idx) => {
        const border = idx === 0 ? "" : "border-top:1px solid #222338;";
        return `<tr>
          <td style="padding:8px 12px;${border}font-family:${FONT_MONO};font-size:11.5px;color:#C4BDFF;white-space:nowrap;">${escapeHtml(pt.ticketCode)}</td>
          <td style="padding:8px 12px;${border}color:#E6E9F5;font-size:12px;">${escapeHtml(pt.subject)}</td>
          <td align="right" style="padding:8px 12px;${border}color:#9BA3B3;font-size:11.5px;white-space:nowrap;">${escapeHtml(`${pt.status} · ${formatBerlinDate(pt.createdAtIso)}`)}</td>
        </tr>`;
      })
      .join("");

    priorTicketsHtml = `<!-- TRIAGE SECTION: PRIOR TICKETS -->
    <tr>
      <td style="padding:18px 28px 0 28px;">
        ${sectionHeader(`Prior Tickets (${triage.priorTickets.length})`)}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;">
          ${rows}
        </table>
      </td>
    </tr>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>[${safeCode}] New Parsory Support Ticket</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#090910;color:#E6E9F5;font-family:${FONT_SANS};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background-color:#131320;border:1px solid ${isHigh ? "#FF8A3D" : "#26263D"};border-radius:16px;overflow:hidden;">
          <!-- TRIAGE SECTION: HEADER -->
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #222338;background-color:#0D0E1A;">
              <div style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.12em;color:${isHigh ? "#FF8A3D" : "#C4BDFF"};">
                ${isHigh ? "PRIORITY SUPPORT TICKET" : "NEW SUPPORT TICKET"} &middot; ${safeCode}
              </div>
              ${priorityReasonLine}
              <h1 style="margin:8px 0 0 0;font-size:19px;line-height:26px;color:#FFFFFF;">${safeSubject}</h1>
            </td>
          </tr>
          ${unverifiedWarningHtml}
          <!-- TRIAGE SECTION: TICKET SUMMARY -->
          <tr>
            <td style="padding:20px 28px 0 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0C16;border:1px solid #222338;border-radius:10px;font-size:13px;">
                ${kvRow("CUSTOMER", `<span style="color:#FFFFFF;font-weight:600;">${safeEmail}</span>${verificationBadgeHtml}`, true)}
                ${kvRow("ACCOUNT TIER", `<span style="color:#34D399;font-weight:600;">${safeTier}</span>`)}
                ${kvRow("CATEGORY", safeCategory)}
                ${kvRow("DOMAIN / URL", `<span style="font-family:${FONT_MONO};">${safeDomain}</span>`)}
                ${kvRow("SCAN ID", `<span style="font-family:${FONT_MONO};">${scanLink}</span>`)}
                ${!triage ? kvRow("ASSISTANT TOPIC SEEN", topicValueHtml) : ""}
                ${kvRow("RECEIVED", `<span style="color:#9BA3B3;">${safeTime}</span>`)}
              </table>
            </td>
          </tr>
          <!-- TRIAGE SECTION: CUSTOMER MESSAGE -->
          <tr>
            <td style="padding:18px 28px 0 28px;">
              ${sectionHeader("Customer Message")}
              <div style="background-color:#0D0E1A;border:1px solid #222338;border-radius:10px;padding:16px;font-size:13.5px;line-height:22px;color:#F5F6FA;">
                ${safeMessageHtml}
              </div>
            </td>
          </tr>
          ${accountSectionHtml}
          ${scansSectionHtml}
          ${originSectionHtml}
          ${priorTicketsHtml}
          <!-- TRIAGE SECTION: REPLY FOOTER -->
          <tr>
            <td style="padding:18px 28px 24px 28px;">
              <p style="margin:0;font-size:12px;line-height:19px;color:#9BA3B3;">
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
