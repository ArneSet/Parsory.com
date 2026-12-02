import { readFileSync } from "node:fs";
import path from "node:path";
import { Resend } from "resend";
import { env } from "@/lib/env";

/* -------------------------------------------------------------------------- */
/*  Brand mark (inline CID attachment)                                        */
/* -------------------------------------------------------------------------- */

export const BRAND_MARK_CID = "parsory-mark";
const BRAND_MARK_PATH = path.join(
  process.cwd(),
  "public",
  "brand",
  "icons",
  "favicon-64.png",
);

let cachedBrandMark: Buffer | null | undefined;

/**
 * Loads the 64×64 liquid-glass Ribbon-P squircle (~4 KB) once per process.
 * Returns `null` when the asset is unavailable (e.g. isolated test runners),
 * in which case the template falls back to a pure-HTML monogram tile.
 */
export function loadBrandMark(): Buffer | null {
  if (cachedBrandMark !== undefined) return cachedBrandMark;
  try {
    cachedBrandMark = readFileSync(BRAND_MARK_PATH);
  } catch {
    cachedBrandMark = null;
  }
  return cachedBrandMark;
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Prevents Outlook / Apple Mail / Gmail from auto-linking the address. */
function antiAutoLink(escaped: string): string {
  return escaped.replace(/@/g, "&#8203;@").replace(/\./g, "&#8203;.");
}

function resolveAppHref(origin: string | undefined): string {
  const candidate = (origin ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(candidate) ? candidate : "https://parsory.com";
}

const FONT_SANS =
  "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const FONT_MONO =
  "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace";

export interface OtpEmailOptions {
  /** Render `<img src="cid:parsory-mark">` (only when the attachment is sent). */
  includeBrandMark?: boolean;
  /** Origin used for the "Return to Parsory" CTA. Never contains the OTP. */
  appOrigin?: string;
  /** Switches copy between standard workspace sign-in and private preview access gate. */
  purpose?: "sign-in" | "private-preview";
}

/* -------------------------------------------------------------------------- */
/*  HTML template                                                             */
/* -------------------------------------------------------------------------- */

export function buildOtpHtmlEmail(
  code: string,
  email: string,
  options: OtpEmailOptions = {},
): string {
  const safeCode = escapeHtml(code);
  const safeEmail = antiAutoLink(escapeHtml(email));
  const href = escapeHtml(resolveAppHref(options.appOrigin ?? env.appOrigin));
  const preheaderPadding = "&zwnj;&nbsp;".repeat(64);

  const brandMark = options.includeBrandMark
    ? `<img src="cid:${BRAND_MARK_CID}" width="36" height="36" alt="Parsory" style="display:block;width:36px;height:36px;border:0;outline:none;text-decoration:none;border-radius:9px;" />`
    : `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td width="36" height="36" align="center" valign="middle" bgcolor="#6A5CFF" style="width:36px;height:36px;border-radius:9px;background-color:#6A5CFF;background-image:linear-gradient(135deg,#6A5CFF 0%,#A855F7 55%,#FF8A3D 100%);font-family:${FONT_SANS};font-size:18px;line-height:36px;font-weight:800;color:#FFFFFF;mso-line-height-rule:exactly;">P</td></tr></table>`;

  const isPreview = options.purpose === "private-preview";
  const badgeLabel = isPreview ? "PRIVATE PREVIEW" : "SIGN-IN CODE";
  const titleText = isPreview ? "Your Parsory private preview code" : "Your Parsory sign-in code";
  const headingText = isPreview ? "Your private preview code" : "Your sign-in code";
  const introText = isPreview
    ? "Enter this 6-digit access code on Parsory to unlock the invite-only production preview."
    : "Enter this verification code in Parsory to continue to your workspace.";
  const footerReason = isPreview
    ? "You received this email because private preview access was requested for your whitelisted address on Parsory."
    : "You received this email because a sign-in was requested for this address on Parsory.";

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no" />
  <meta name="color-scheme" content="dark light" />
  <meta name="supported-color-schemes" content="dark light" />
  <title>${titleText}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <style>table,td,div,p,a,span{font-family:'Segoe UI',Arial,sans-serif !important;}</style>
  <![endif]-->
  <style>
    :root { color-scheme: dark light; supported-color-schemes: dark light; }
    body { margin:0 !important; padding:0 !important; width:100% !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
    table, td { border-collapse:separate; mso-table-lspace:0pt; mso-table-rspace:0pt; }
    img { -ms-interpolation-mode:bicubic; }
    a[x-apple-data-detectors], .no-link a, u + #body a {
      color:inherit !important; text-decoration:none !important;
      font-size:inherit !important; font-family:inherit !important;
      font-weight:inherit !important; line-height:inherit !important;
    }
    .otp-code { -webkit-user-select:all; -moz-user-select:all; -ms-user-select:all; user-select:all; }
    @media (prefers-color-scheme: dark) {
      .p-shell { background-color:#090910 !important; }
      .p-card { background-color:#131320 !important; }
      .p-mist { color:#E6E9F5 !important; }
    }
    [data-ogsc] .p-mist { color:#E6E9F5 !important; }
    [data-ogsc] .p-graphite { color:#9BA3B3 !important; }
    [data-ogsb] .p-shell { background-color:#090910 !important; }
    [data-ogsb] .p-card { background-color:#131320 !important; }
    @media only screen and (max-width:560px) {
      .p-shell-pad { padding:28px 12px !important; }
      .p-px { padding-left:22px !important; padding-right:22px !important; }
      .otp-code { font-size:30px !important; line-height:38px !important; letter-spacing:0.24em !important; padding-left:0.24em !important; }
      .p-stack { display:block !important; width:100% !important; text-align:left !important; }
      .p-stack-gap { padding-top:8px !important; }
      .p-h1 { font-size:22px !important; line-height:28px !important; }
    }
  </style>
</head>
<body id="body" style="margin:0;padding:0;width:100%;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">Your Parsory verification code is ${safeCode}. Valid for 10 minutes.${preheaderPadding}</div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" style="padding:24px 8px;">
        <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" align="center"><tr><td><![endif]-->
        <table role="presentation" class="p-shell" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#090910" style="max-width:600px;background-color:#090910;background-image:radial-gradient(120% 70% at 50% 0%,rgba(106,92,255,0.16) 0%,rgba(9,9,16,0) 60%);border-radius:20px;">
          <tr>
            <td class="p-shell-pad" align="center" style="padding:36px 16px;">

              <!--[if mso]><table role="presentation" width="520" cellspacing="0" cellpadding="0" border="0" align="center"><tr><td><![endif]-->
              <table role="presentation" class="p-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#131320" style="max-width:520px;background-color:#131320;border:1px solid #26263D;border-color:rgba(155,163,179,0.16);border-radius:16px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.45);">

                <!-- Energy beam: Indigo -> Aurora -> Ember -->
                <tr>
                  <td style="padding:0;font-size:0;line-height:0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td width="38%" height="3" bgcolor="#6A5CFF" style="height:3px;line-height:3px;font-size:1px;mso-line-height-rule:exactly;background-color:#6A5CFF;background-image:linear-gradient(90deg,#6A5CFF 0%,#8F59FB 100%);">&nbsp;</td>
                        <td width="34%" height="3" bgcolor="#A855F7" style="height:3px;line-height:3px;font-size:1px;mso-line-height-rule:exactly;background-color:#A855F7;background-image:linear-gradient(90deg,#8F59FB 0%,#A855F7 45%,#C964B0 100%);">&nbsp;</td>
                        <td width="28%" height="3" bgcolor="#FF8A3D" style="height:3px;line-height:3px;font-size:1px;mso-line-height-rule:exactly;background-color:#FF8A3D;background-image:linear-gradient(90deg,#C964B0 0%,#FF8A3D 100%);">&nbsp;</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Header: mark + wordmark | SIGN-IN CODE pill -->
                <tr>
                  <td class="p-px" style="padding:28px 32px 0 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" align="left">
                          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                              <td valign="middle" width="36" style="width:36px;">${brandMark}</td>
                              <td width="11" style="width:11px;font-size:1px;line-height:1px;">&nbsp;</td>
                              <td valign="middle" class="p-mist" style="font-family:${FONT_SANS};font-size:19px;line-height:24px;font-weight:700;letter-spacing:-0.02em;color:#E6E9F5;">Parsory</td>
                            </tr>
                          </table>
                        </td>
                        <td valign="middle" align="right">
                          <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="right">
                            <tr>
                              <td bgcolor="#1A1A2E" style="padding:5px 11px;background-color:#1A1A2E;border:1px solid #3B347A;border-color:rgba(106,92,255,0.45);border-radius:999px;font-family:${FONT_MONO};font-size:10px;line-height:14px;font-weight:700;letter-spacing:0.14em;color:#C4BDFF;white-space:nowrap;mso-line-height-rule:exactly;">${badgeLabel}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Headline + intro -->
                <tr>
                  <td class="p-px" style="padding:30px 32px 0 32px;">
                    <h1 class="p-h1 p-mist" style="margin:0 0 10px 0;font-family:${FONT_SANS};font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.025em;color:#FFFFFF;">${headingText}</h1>
                    <p class="p-graphite" style="margin:0;font-family:${FONT_SANS};font-size:14px;line-height:22px;color:#9BA3B3;">${introText}</p>
                  </td>
                </tr>

                <!-- Obsidian code vault -->
                <tr>
                  <td class="p-px" style="padding:24px 32px 0 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#0D0E1B" style="padding:26px 16px 18px 16px;background-color:#0D0E1B;background-image:radial-gradient(90% 120% at 50% 0%,rgba(106,92,255,0.14) 0%,rgba(13,14,27,0) 70%);border:1px solid #3B347A;border-color:rgba(106,92,255,0.42);border-radius:14px;box-shadow:0 0 0 4px rgba(106,92,255,0.06),0 12px 32px rgba(106,92,255,0.12);">
                          <div class="otp-code no-link" style="margin:0;font-family:${FONT_MONO};font-size:36px;line-height:44px;font-weight:700;color:#FFFFFF;letter-spacing:0.34em;padding-left:0.34em;user-select:all;-webkit-user-select:all;-moz-user-select:all;-ms-user-select:all;cursor:text;mso-line-height-rule:exactly;">${safeCode}</div>
                          <div class="p-graphite" style="margin:14px 0 0 0;font-family:${FONT_SANS};font-size:11px;line-height:16px;letter-spacing:0.03em;color:#7E8699;">Click or double-click code to copy &bull; Single use</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Security telemetry strip -->
                <tr>
                  <td class="p-px" style="padding:16px 32px 0 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0E0F1A" style="background-color:#0E0F1A;border:1px solid #222338;border-radius:10px;">
                      <tr>
                        <td class="p-stack" width="38%" valign="middle" style="padding:12px 16px;font-family:${FONT_MONO};font-size:10px;line-height:14px;font-weight:700;letter-spacing:0.14em;color:#7E8699;">ACCOUNT</td>
                        <td class="p-stack p-stack-gap no-link" valign="middle" align="right" style="padding:12px 16px;font-family:${FONT_SANS};font-size:13px;line-height:18px;font-weight:500;color:#E6E9F5;word-break:break-all;"><span class="p-mist" style="color:#E6E9F5;text-decoration:none;">${safeEmail}</span></td>
                      </tr>
                      <tr>
                        <td class="p-stack" width="38%" valign="middle" style="padding:12px 16px;border-top:1px solid #222338;font-family:${FONT_MONO};font-size:10px;line-height:14px;font-weight:700;letter-spacing:0.14em;color:#7E8699;">EXPIRES IN</td>
                        <td class="p-stack p-stack-gap" valign="middle" align="right" style="padding:12px 16px;border-top:1px solid #222338;font-family:${FONT_SANS};font-size:13px;line-height:18px;color:#9BA3B3;"><strong style="color:#34D399;font-weight:600;">10 minutes</strong> &bull; Single-use only</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- CTA (never carries the OTP) -->
                <tr>
                  <td class="p-px" style="padding:24px 32px 0 32px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#6A5CFF" style="border-radius:10px;background-color:#6A5CFF;background-image:linear-gradient(135deg,#6A5CFF 0%,#8B5CF6 55%,#A855F7 100%);box-shadow:0 8px 24px rgba(106,92,255,0.35),inset 0 1px 0 rgba(255,255,255,0.18);">
                          <a href="${href}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-family:${FONT_SANS};font-size:14px;line-height:18px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;mso-line-height-rule:exactly;">Return to Parsory &rarr;</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Security note -->
                <tr>
                  <td class="p-px" style="padding:22px 32px 30px 32px;">
                    <p class="p-graphite" style="margin:0;font-family:${FONT_SANS};font-size:12.5px;line-height:20px;color:#8A92A3;">Didn&#39;t request this? You can safely ignore this email &mdash; nobody can sign in without this code. Parsory will never ask you to share it.</p>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td class="p-px" bgcolor="#0E0F19" style="padding:18px 32px;background-color:#0E0F19;border-top:1px solid #222338;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td class="p-stack" valign="middle" align="left" style="font-family:${FONT_SANS};font-size:12px;line-height:18px;color:#9BA3B3;">
                          <span class="p-mist" style="color:#C9CEDB;font-weight:600;">Parsory.com &mdash; An Orchspire Product</span><br />
                          <span>Machine perception, made visible.</span>
                        </td>
                        <td class="p-stack p-stack-gap" valign="middle" align="right" style="font-family:${FONT_SANS};font-size:12px;line-height:18px;">
                          <a href="https://parsory.com" target="_blank" rel="noopener noreferrer" style="color:#A99FFF;text-decoration:none;font-weight:600;">parsory.com</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <!--[if mso]></td></tr></table><![endif]-->

              <p style="margin:18px 0 0 0;font-family:${FONT_SANS};font-size:11px;line-height:16px;color:#5D6475;text-align:center;">${footerReason}</p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/*  Plain-text fallback (optimised for native "Copy code" detection)          */
/* -------------------------------------------------------------------------- */

export function buildOtpTextEmail(
  code: string,
  email: string,
  options: Pick<OtpEmailOptions, "appOrigin" | "purpose"> = {},
): string {
  const href = resolveAppHref(options.appOrigin ?? env.appOrigin);
  const isPreview = options.purpose === "private-preview";
  return [
    isPreview ? "Your Parsory private preview code" : "Your Parsory sign-in code",
    "",
    `Your verification code is: ${code}`,
    "",
    isPreview
      ? `Enter this code on Parsory to unlock the private preview as ${email}.`
      : `Enter this code in Parsory to sign in as ${email}.`,
    "It expires in 10 minutes and can only be used once.",
    "",
    `Return to Parsory: ${href}`,
    "",
    "Didn't request this? You can safely ignore this email - nobody can sign in without this code.",
    "",
    "--",
    "Parsory.com — An Orchspire Product",
    "Machine perception, made visible.",
  ].join("\n");
}

/* -------------------------------------------------------------------------- */
/*  Delivery                                                                  */
/* -------------------------------------------------------------------------- */

export async function sendOtpEmail(params: {
  email: string;
  code: string;
}): Promise<{ deliveredVia: "resend" | "dev-console"; messageId?: string }> {
  const { email, code } = params;

  if (!env.resendApiKey) {
    if (env.nodeEnv === "development" || env.nodeEnv === "test") {
      const border = "═".repeat(58);
      console.log(
        [
          "",
          `╔${border}╗`,
          `║  PARSORY DEV OTP CODE (RESEND_API_KEY not configured)    ║`,
          `╠${border}╣`,
          `║  Recipient : ${email.padEnd(43).slice(0, 43)} ║`,
          `║  Code      : ${code}                                      ║`,
          `║  Expires   : 10 minutes                                  ║`,
          `╚${border}╝`,
          "",
        ].join("\n"),
      );
      return { deliveredVia: "dev-console" };
    }
    throw new Error(
      "RESEND_API_KEY is not configured in this environment. Unable to deliver OTP email.",
    );
  }

  const brandMark = loadBrandMark();
  const resend = new Resend(env.resendApiKey);
  const { data, error } = await resend.emails.send({
    from: env.fromEmail,
    to: [email],
    subject: `${code} is your Parsory sign-in code`,
    html: buildOtpHtmlEmail(code, email, { includeBrandMark: brandMark !== null }),
    text: buildOtpTextEmail(code, email),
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
    throw new Error(`Resend delivery failed: ${error.message}`);
  }

  return { deliveredVia: "resend", messageId: data?.id };
}

export async function sendPreviewAccessCodeEmail(params: {
  email: string;
  code: string;
}): Promise<{ deliveredVia: "resend" | "dev-console"; messageId?: string }> {
  const { email, code } = params;

  if (!env.resendApiKey) {
    if (env.nodeEnv === "development" || env.nodeEnv === "test") {
      const border = "═".repeat(58);
      console.log(
        [
          "",
          `╔${border}╗`,
          `║  PARSORY PRIVATE PREVIEW CODE (dev console fallback)     ║`,
          `╠${border}╣`,
          `║  Recipient : ${email.padEnd(43).slice(0, 43)} ║`,
          `║  Code      : ${code}                                      ║`,
          `║  Expires   : 10 minutes                                  ║`,
          `╚${border}╝`,
          "",
        ].join("\n"),
      );
      return { deliveredVia: "dev-console" };
    }
    throw new Error(
      "RESEND_API_KEY is not configured in this environment. Unable to deliver private preview code.",
    );
  }

  const brandMark = loadBrandMark();
  const resend = new Resend(env.resendApiKey);
  const { data, error } = await resend.emails.send({
    from: env.fromEmail,
    to: [email],
    subject: `${code} is your Parsory Private Preview code`,
    html: buildOtpHtmlEmail(code, email, {
      includeBrandMark: brandMark !== null,
      purpose: "private-preview",
    }),
    text: buildOtpTextEmail(code, email, { purpose: "private-preview" }),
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
    throw new Error(`Resend delivery failed: ${error.message}`);
  }

  return { deliveredVia: "resend", messageId: data?.id };
}

