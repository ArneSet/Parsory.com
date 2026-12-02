import { Resend } from "resend";
import { LEGAL_ENTITY } from "@/config/legal";
import {
  BRAND_MARK_CID,
  escapeHtml,
  loadBrandMark,
} from "@/lib/auth/email";
import { env } from "@/lib/env";

export interface CancellationEmailPayload {
  email: string;
  requestId: string;
  receivedAtIso: string;
  terminationType: "ordinary" | "extraordinary";
  reference?: string | null;
  effectiveEndDateIso?: string | null;
  status: "scheduled" | "flagged_extraordinary" | "recorded";
}

function formatDateGerman(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function buildCancellationConfirmationHtml(
  payload: CancellationEmailPayload,
  includeBrandMark = false,
): string {
  const safeEmail = escapeHtml(payload.email);
  const safeId = escapeHtml(payload.requestId);
  const safeReceived = escapeHtml(`${formatDateGerman(payload.receivedAtIso)} CET/CEST`);
  const safeTypeDe =
    payload.terminationType === "ordinary"
      ? "Ordentliche Kündigung zum Laufzeitende"
      : "Außerordentliche Kündigung (Prüfung mit Priorität)";
  const safeTypeEn =
    payload.terminationType === "ordinary"
      ? "Ordinary cancellation at period end"
      : "Extraordinary termination (priority review)";
  const safeEffective = payload.effectiveEndDateIso
    ? escapeHtml(formatDateGerman(payload.effectiveEndDateIso))
    : payload.terminationType === "ordinary"
      ? "Zum Ende des laufenden Abrechnungszeitraums (sofern ein aktives Abonnement besteht)"
      : "Nach unverzüglicher Prüfung durch den Anbieter";
  const safeRef = payload.reference ? escapeHtml(payload.reference) : "—";

  const brandMark = includeBrandMark
    ? `<img src="cid:${BRAND_MARK_CID}" width="32" height="32" alt="Parsory" style="display:block;width:32px;height:32px;border:0;border-radius:8px;" />`
    : `<span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:8px;background:#6A5CFF;color:#FFFFFF;font-weight:700;font-family:Inter,Arial,sans-serif;">P</span>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Eingangs- und Kündigungsbestätigung — Parsory</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#090910;color:#E6E9F5;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#131320;border:1px solid #26263D;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 0 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle">${brandMark}</td>
                  <td valign="middle" style="padding-left:10px;font-size:18px;font-weight:700;color:#F5F6FA;">Parsory</td>
                  <td align="right" valign="middle" style="font-family:monospace;font-size:10px;letter-spacing:0.12em;color:#C4BDFF;">§ 312k BGB</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 32px 0 32px;">
              <h1 style="margin:0 0 8px 0;font-size:21px;line-height:28px;color:#FFFFFF;">Eingangs- und Kündigungsbestätigung</h1>
              <p style="margin:0;font-size:13.5px;line-height:21px;color:#9BA3B3;">
                Hiermit bestätigen wir Ihnen auf einem dauerhaften Datenträger gemäß § 312k Abs. 4 BGB den Eingang Ihrer Kündigungserklärung für <strong>Parsory.com</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 0 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0D0E1A;border:1px solid #222338;border-radius:10px;font-size:13px;">
                <tr><td style="padding:10px 14px;color:#7D8597;font-family:monospace;font-size:11px;">VORGANGS-ID</td><td align="right" style="padding:10px 14px;color:#E6E9F5;font-family:monospace;">${safeId}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:monospace;font-size:11px;">EINGANG (DATUM/ZEIT)</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;">${safeReceived}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:monospace;font-size:11px;">KONTO / E-MAIL</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;">${safeEmail}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:monospace;font-size:11px;">KÜNDIGUNGSART</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;">${safeTypeDe}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:monospace;font-size:11px;">REFERENZ</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#E6E9F5;font-family:monospace;">${safeRef}</td></tr>
                <tr><td style="padding:10px 14px;border-top:1px solid #222338;color:#7D8597;font-family:monospace;font-size:11px;">WIRKSAMES ENDE</td><td align="right" style="padding:10px 14px;border-top:1px solid #222338;color:#34D399;font-weight:600;">${safeEffective}</td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 26px 32px;font-size:12.5px;line-height:20px;color:#9BA3B3;">
              <strong>English Summary:</strong> We confirm receipt of your subscription cancellation notice (${safeTypeEn}) on ${safeReceived} (Ref: ${safeId}). If an active Pro Continuous subscription matches this email address, recurring renewal has been disabled effective at the end of your current billing period. For questions, reply to <a href="mailto:${LEGAL_ENTITY.emailPrimary}" style="color:#E6E9F5;">${LEGAL_ENTITY.emailPrimary}</a>.
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background-color:#0D0E19;border-top:1px solid #222338;font-size:11.5px;line-height:18px;color:#7D8597;">
              <strong style="color:#C9CEDB;">${escapeHtml(LEGAL_ENTITY.productLine)}</strong><br />
              ${escapeHtml(LEGAL_ENTITY.ownerName)} (${escapeHtml(LEGAL_ENTITY.legalFormDe)}) &middot; ${escapeHtml(LEGAL_ENTITY.street)}, ${escapeHtml(LEGAL_ENTITY.postalCode)} ${escapeHtml(LEGAL_ENTITY.city)}, ${escapeHtml(LEGAL_ENTITY.countryDe)}<br />
              Tel: ${escapeHtml(LEGAL_ENTITY.phoneDisplay)} &middot; E-Mail: ${escapeHtml(LEGAL_ENTITY.emailPrimary)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildCancellationConfirmationText(
  payload: CancellationEmailPayload,
): string {
  return [
    "Eingangs- und Kündigungsbestätigung (§ 312k BGB) — Parsory.com",
    "================================================================",
    `Vorgangs-ID / Reference ID : ${payload.requestId}`,
    `Eingang / Received At      : ${formatDateGerman(payload.receivedAtIso)} (Europe/Berlin)`,
    `Konto / Account Email      : ${payload.email}`,
    `Kündigungsart / Type       : ${payload.terminationType === "ordinary" ? "Ordentliche Kündigung zum Laufzeitende" : "Außerordentliche Kündigung"}`,
    `Vertragsreferenz / Ref     : ${payload.reference || "—"}`,
    `Wirksames Ende / Effective : ${payload.effectiveEndDateIso ? formatDateGerman(payload.effectiveEndDateIso) : "Zum Ende des laufenden Abrechnungszeitraums / nach Prüfung"}`,
    "",
    "Diese E-Mail dient als Bestätigung auf einem dauerhaften Datenträger gemäß § 312k Abs. 4 BGB.",
    "",
    "--",
    LEGAL_ENTITY.productLine,
    `${LEGAL_ENTITY.ownerName} (${LEGAL_ENTITY.legalFormDe})`,
    `${LEGAL_ENTITY.street}, ${LEGAL_ENTITY.postalCode} ${LEGAL_ENTITY.city}, ${LEGAL_ENTITY.countryDe}`,
    `Tel: ${LEGAL_ENTITY.phoneDisplay} | E-Mail: ${LEGAL_ENTITY.emailPrimary}`,
  ].join("\n");
}

export async function sendCancellationConfirmationEmail(
  payload: CancellationEmailPayload,
): Promise<{ deliveredVia: "resend" | "dev-console"; messageId?: string }> {
  if (!env.resendApiKey) {
    if (env.nodeEnv === "development" || env.nodeEnv === "test") {
      console.log(
        `\n[PARSORY § 312k BGB CANCELLATION RECEIPT]\n${buildCancellationConfirmationText(payload)}\n`,
      );
      return { deliveredVia: "dev-console" };
    }
    throw new Error("RESEND_API_KEY is not configured for cancellation confirmation email.");
  }

  const brandMark = loadBrandMark();
  const resend = new Resend(env.resendApiKey);
  const { data, error } = await resend.emails.send({
    from: env.fromEmail,
    to: [payload.email],
    replyTo: LEGAL_ENTITY.emailPrimary,
    subject: `Eingangs- und Kündigungsbestätigung — Parsory (${payload.requestId.slice(0, 8)})`,
    html: buildCancellationConfirmationHtml(payload, brandMark !== null),
    text: buildCancellationConfirmationText(payload),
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
    throw new Error(`Resend cancellation confirmation failed: ${error.message}`);
  }

  return { deliveredVia: "resend", messageId: data?.id };
}
