import { beforeEach, describe, expect, it, vi } from "vitest";

const sendMock = vi.hoisted(() => vi.fn());

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
  },
}));

vi.mock("@/lib/env", () => ({
  env: {
    nodeEnv: "test",
    resendApiKey: "re_test_key",
    fromEmail: "Parsory <noreply@parsory.com>",
    appOrigin: "https://parsory.com",
  },
}));

import {
  BRAND_MARK_CID,
  buildOtpHtmlEmail,
  buildOtpTextEmail,
  escapeHtml,
  loadBrandMark,
  sendOtpEmail,
} from "../email";

describe("OTP email template", () => {
  const code = "568760";
  const email = "arne.setkewitz@gmail.com";

  it("renders the code as ONE contiguous, select-all string (no per-digit boxes)", () => {
    const html = buildOtpHtmlEmail(code, email);
    expect(html).toContain(`>${code}</div>`);
    expect(html).toMatch(/user-select:all/);
    expect(html).toMatch(/-webkit-user-select:all/);
    for (const digit of code.split("")) {
      expect(html).not.toContain(`>${digit}</span>`);
    }
    expect(html).toContain("Click or double-click code to copy");
  });

  it("references the inline CID mark only when requested", () => {
    expect(buildOtpHtmlEmail(code, email, { includeBrandMark: true })).toContain(
      `src="cid:${BRAND_MARK_CID}"`,
    );
    const fallback = buildOtpHtmlEmail(code, email, { includeBrandMark: false });
    expect(fallback).not.toContain("cid:");
    expect(fallback).toContain(">P</td>");
  });

  it("escapes HTML and prevents email auto-linking", () => {
    const html = buildOtpHtmlEmail("<b>1</b>", `x"<script>@evil.io`);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>1</b>");
    expect(html).toContain("&lt;b&gt;1&lt;/b&gt;");
    expect(html).toContain("x&quot;&lt;script&gt;&#8203;@evil&#8203;.io");
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });

  it("renders a non-collapsing 3-stop energy beam", () => {
    const html = buildOtpHtmlEmail(code, email);
    for (const color of ["#6A5CFF", "#A855F7", "#FF8A3D"]) {
      expect(html).toMatch(
        new RegExp(`height="3" bgcolor="${color}"[^>]*>&nbsp;</td>`),
      );
    }
  });

  it("includes preheader, mandatory footer and a safe CTA without the OTP", () => {
    const html = buildOtpHtmlEmail(code, email, {
      appOrigin: "https://staging.parsory.com/",
    });
    expect(html).toContain(
      `Your Parsory verification code is ${code}. Valid for 10 minutes.`,
    );
    expect(html).toContain(
      "Enter this verification code in Parsory to continue to your workspace.",
    );
    expect(html).not.toContain("unlocks your Fix-Pack");
    expect(html).toContain("Parsory.com &mdash; An Orchspire Product");
    expect(html).toContain("Machine perception, made visible.");
    expect(html).toContain('href="https://staging.parsory.com"');
    expect(html).not.toMatch(new RegExp(`href="[^"]*${code}`));
  });

  it("falls back to parsory.com for non-http origins", () => {
    const html = buildOtpHtmlEmail(code, email, { appOrigin: "javascript:alert(1)" });
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="https://parsory.com"');
  });

  it("builds a scannable plain-text body", () => {
    const text = buildOtpTextEmail(code, email);
    expect(text).toContain(`Your verification code is: ${code}`);
    expect(text).toContain("expires in 10 minutes");
    expect(text).toContain("Parsory.com — An Orchspire Product");
  });
});

describe("brand mark + Resend delivery", () => {
  beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue({ data: { id: "msg_123" }, error: null });
  });

  it("loads the 64px PNG brand mark from public/", () => {
    const mark = loadBrandMark();
    expect(mark).not.toBeNull();
    expect(mark!.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });

  it("sends the inline CID attachment alongside HTML + text", async () => {
    const result = await sendOtpEmail({ email: "a@b.co", code: "123456" });
    expect(result).toEqual({ deliveredVia: "resend", messageId: "msg_123" });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const payload = sendMock.mock.calls[0]?.[0];
    expect(payload.subject).toBe("123456 is your Parsory sign-in code");
    expect(payload.html).toContain(`cid:${BRAND_MARK_CID}`);
    expect(payload.text).toContain("123456");
    expect(payload.attachments).toEqual([
      expect.objectContaining({
        filename: "parsory-mark.png",
        contentType: "image/png",
        contentId: BRAND_MARK_CID,
      }),
    ]);
  });

  it("throws on Resend errors", async () => {
    sendMock.mockResolvedValue({ data: null, error: { message: "boom" } });
    await expect(sendOtpEmail({ email: "a@b.co", code: "123456" })).rejects.toThrow(
      "Resend delivery failed: boom",
    );
  });
});
