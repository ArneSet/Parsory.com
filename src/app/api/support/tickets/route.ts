import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { LEGAL_ENTITY } from "@/config/legal";
import { getDb } from "@/db";
import {
  supportTickets,
  users,
  type SupportAccountTier,
} from "@/db/schema";
import { getClientIp, getCurrentUser } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/redis";
import {
  sendSupportTicketCustomerAckEmail,
  sendSupportTicketFounderAlertEmail,
  type SupportTicketEmailPayload,
} from "@/lib/support/email";
import {
  generateSupportTicketCode,
  resolveAccountTierFromUser,
  resolveSupportPriority,
  supportTicketSchema,
} from "@/lib/support/validation";

function hashRateLimitEmail(email: string): string {
  return createHash("sha256")
    .update(`support-ticket:${email.trim().toLowerCase()}`, "utf8")
    .digest("hex")
    .slice(0, 24);
}

/**
 * Automated Support Ticket Escalation endpoint (`POST /api/support/tickets`).
 *
 * Security & Compliance invariants:
 * - Dual sliding-window Redis rate limit (per IP + per hashed email)
 * - Silent anti-spam honeypot absorption (`website` field)
 * - Strict Zod schema validation + CR/LF email header sanitization
 * - Explicit GDPR Art. 6(1)(b)/(f) transparency acknowledgement
 * - Anti-enumeration HTTP response (never reveals whether an unauthenticated
 *   email matches an existing account; account tier context is used only in
 *   the internal founder triage alert and database audit record)
 * - Durable PostgreSQL write before dual Resend dispatch (Customer Ack + Founder Alert)
 */
export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const ipRate = await checkRateLimit({
      key: `support:ticket:ip:${clientIp}`,
      limit: 5,
      windowSeconds: 900,
    });

    if (!ipRate.allowed) {
      return NextResponse.json(
        {
          error: `Too many support requests from your network. Please wait a few minutes or email ${LEGAL_ENTITY.emailPrimary} directly.`,
          retryAfterSeconds: ipRate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
        },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = supportTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please check your support request fields and try again.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;

    // Silent honeypot absorption: bots filling the hidden `website` input get a
    // synthetic 200 without touching PostgreSQL or consuming Resend quota.
    if (data.website && data.website.trim().length > 0) {
      return NextResponse.json(
        {
          ok: true,
          ticketCode: generateSupportTicketCode(),
          createdAt: new Date().toISOString(),
          emailAckDelivered: true,
          message:
            "Your support request has been received. A confirmation email with your ticket reference has been dispatched.",
        },
        { status: 200 },
      );
    }

    const emailRate = await checkRateLimit({
      key: `support:ticket:email:${hashRateLimitEmail(data.email)}`,
      limit: 3,
      windowSeconds: 900,
    });

    if (!emailRate.allowed) {
      return NextResponse.json(
        {
          error: `You recently submitted multiple support requests for this address. Please wait a few minutes or reply to your existing ticket email.`,
          retryAfterSeconds: emailRate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailRate.retryAfterSeconds) },
        },
      );
    }

    const db = getDb();

    // Resolve signed-in session (if any) without failing unauthenticated submissions
    let sessionUser = null;
    try {
      sessionUser = await getCurrentUser();
    } catch {
      sessionUser = null;
    }

    // Internal triage context: match account tier for founder alert & DB record
    // without EVER leaking account existence in the HTTP response.
    let matchedUser = sessionUser;
    if (!matchedUser) {
      const [byEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, data.email))
        .limit(1);
      matchedUser = byEmail ?? null;
    }

    const accountTier: SupportAccountTier = resolveAccountTierFromUser(matchedUser);
    const priority = resolveSupportPriority(data.category, accountTier);
    const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 512) || null;
    const now = new Date();

    // Collision-safe insert for unique `PRS-YYYYMMDD-XXXX` ticket code
    let ticketId = "";
    let ticketCode = generateSupportTicketCode(now);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const [inserted] = await db
          .insert(supportTickets)
          .values({
            ticketCode,
            email: data.email,
            userId: sessionUser?.id ?? matchedUser?.id ?? null,
            accountTier,
            category: data.category,
            priority,
            subject: data.subject,
            message: data.message,
            domainOrUrl: data.domainOrUrl ?? null,
            scanId: data.scanId ?? null,
            assistantTopicId: data.assistantTopicId ?? null,
            locale: data.locale,
            status: "open",
            ipAddress: clientIp,
            userAgent,
          })
          .returning({
            id: supportTickets.id,
            ticketCode: supportTickets.ticketCode,
          });

        ticketId = inserted!.id;
        ticketCode = inserted!.ticketCode;
        break;
      } catch (insertErr) {
        const pgCode = (insertErr as { code?: string })?.code;
        if (pgCode === "23505" && attempt < 2) {
          ticketCode = generateSupportTicketCode(now);
          continue;
        }
        throw insertErr;
      }
    }

    const emailPayload: SupportTicketEmailPayload = {
      ticketCode,
      email: data.email,
      category: data.category,
      priority,
      accountTier,
      auditPassCredits: matchedUser?.auditPassCredits ?? 0,
      subject: data.subject,
      message: data.message,
      domainOrUrl: data.domainOrUrl ?? null,
      scanId: data.scanId ?? null,
      assistantTopicId: data.assistantTopicId ?? null,
      locale: data.locale,
      createdAtIso: now.toISOString(),
    };

    const [ackResult, alertResult] = await Promise.allSettled([
      sendSupportTicketCustomerAckEmail(emailPayload),
      sendSupportTicketFounderAlertEmail(emailPayload),
    ]);

    const ackSentAt = ackResult.status === "fulfilled" ? new Date() : null;
    const alertSentAt = alertResult.status === "fulfilled" ? new Date() : null;

    if (ackResult.status === "rejected") {
      console.error("[api/support/tickets] Customer ack email error:", ackResult.reason);
    }
    if (alertResult.status === "rejected") {
      console.error("[api/support/tickets] Founder alert email error:", alertResult.reason);
    }

    if (ticketId && (ackSentAt || alertSentAt)) {
      await db
        .update(supportTickets)
        .set({
          ...(ackSentAt ? { customerAckSentAt: ackSentAt } : {}),
          ...(alertSentAt ? { founderAlertSentAt: alertSentAt } : {}),
        })
        .where(eq(supportTickets.id, ticketId));
    }

    return NextResponse.json(
      {
        ok: true,
        ticketCode,
        createdAt: now.toISOString(),
        emailAckDelivered: ackSentAt !== null,
        message:
          data.locale === "de"
            ? `Ihre Support-Anfrage (${ticketCode}) ist eingegangen. Eine Bestätigung wurde an ${data.email} versandt.`
            : `Your support request (${ticketCode}) has been logged. A confirmation email has been sent to ${data.email}.`,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/support/tickets POST] Error:", err);
    return NextResponse.json(
      {
        error: `Unable to submit your support ticket right now. Please email ${LEGAL_ENTITY.emailPrimary} directly.`,
      },
      { status: 500 },
    );
  }
}
