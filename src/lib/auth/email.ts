import { Resend } from "resend";
import { env } from "@/lib/env";

function buildOtpHtmlEmail(code: string, email: string): string {
  const spacedDigits = code
    .split("")
    .map(
      (digit) =>
        `<span style="display:inline-block;width:44px;height:52px;line-height:52px;text-align:center;margin:0 4px;background:#1A1A2E;border:1px solid rgba(106,92,255,0.45);border-radius:10px;color:#E6E9F5;font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:24px;font-weight:700;">${digit}</span>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Your Parsory Sign-In Code</title>
</head>
<body style="margin:0;padding:0;background-color:#0B0B12;color:#E6E9F5;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0B0B12;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#131320;border:1px solid rgba(155,163,179,0.16);border-radius:16px;overflow:hidden;">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#6A5CFF 0%,#A855F7 55%,#FF8A3D 100%);"></td>
          </tr>
          <tr>
            <td style="padding:32px 32px 24px 32px;">
              <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#E6E9F5;margin-bottom:4px;">
                Parsory
              </div>
              <div style="font-size:12px;color:#9BA3B3;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:28px;">
                The Sensory Layer for the Agentic Web
              </div>

              <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:600;color:#E6E9F5;">
                Your 6-digit sign-in code
              </h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#9BA3B3;">
                Enter this verification code in Parsory to sign in as <strong style="color:#E6E9F5;">${email}</strong>, unlock your Fix-Pack ZIP downloads, and manage monitored domains.
              </p>

              <div style="text-align:center;margin:28px 0;">
                ${spacedDigits}
              </div>

              <p style="margin:24px 0 0 0;font-size:13px;line-height:1.5;color:#9BA3B3;">
                This code expires in <strong style="color:#34D399;">10 minutes</strong> and can only be used once. If you didn't request this code, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#0F0F1A;border-top:1px solid rgba(155,163,179,0.12);font-size:12px;color:#9BA3B3;">
              Parsory.com &mdash; An Orchspire Product &bull; Machine perception, made visible.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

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

  const resend = new Resend(env.resendApiKey);
  const { data, error } = await resend.emails.send({
    from: env.fromEmail,
    to: [email],
    subject: `${code} is your Parsory sign-in code`,
    html: buildOtpHtmlEmail(code, email),
    text: `Your Parsory sign-in code is: ${code}\n\nThis code expires in 10 minutes.\n\nParsory.com — An Orchspire Product`,
  });

  if (error) {
    throw new Error(`Resend delivery failed: ${error.message}`);
  }

  return { deliveredVia: "resend", messageId: data?.id };
}
