import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cancellationRequests, users } from "@/db/schema";
import { getClientIp } from "@/lib/auth/session";
import { sendCancellationConfirmationEmail } from "@/lib/billing/email";
import { cancellationRequestSchema } from "@/lib/billing/plans";
import { getStripeClient } from "@/lib/billing/stripe";
import { env } from "@/lib/env";
import { checkRateLimit } from "@/lib/redis";

/**
 * Mandatory German § 312k BGB 2-step subscription cancellation endpoint.
 * Accessible WITHOUT login; prevents user enumeration in HTTP responses while
 * scheduling Stripe cancellation (`cancel_at_period_end: true`) and dispatching
 * a durable timestamped confirmation email via Resend.
 */
export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = await checkRateLimit({
      key: `billing:cancel:ip:${clientIp}`,
      limit: 5,
      windowSeconds: 900,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Zu viele Kündigungsanfragen. Bitte warten Sie einige Minuten / Too many cancellation requests. Please try again shortly.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = cancellationRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Ungültige Kündigungsdaten / Invalid cancellation data.",
        },
        { status: 400 },
      );
    }

    const { email, reference, terminationType, requestedEndDate, reason } =
      parsed.data;

    const db = getDb();
    const [matchedUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let matchedSubId: string | null = matchedUser?.stripeSubscriptionId ?? null;
    let effectiveEndDate: Date | null =
      matchedUser?.subscriptionCurrentPeriodEnd ?? null;
    let status: "scheduled" | "flagged_extraordinary" | "recorded" =
      terminationType === "extraordinary" ? "flagged_extraordinary" : "recorded";

    // Safely resolve & cancel active Stripe subscriptions when Stripe is configured
    if (env.stripeSecretKey) {
      try {
        const stripe = getStripeClient();
        let targetSubId = matchedSubId;

        if (!targetSubId && reference.startsWith("sub_")) {
          // Verify referenced subscription belongs to the submitted email before touching it
          const candidateSub = await stripe.subscriptions
            .retrieve(reference)
            .catch(() => null);
          if (candidateSub && typeof candidateSub.customer === "string") {
            const customer = await stripe.customers
              .retrieve(candidateSub.customer)
              .catch(() => null);
            if (
              customer &&
              !customer.deleted &&
              customer.email?.toLowerCase() === email
            ) {
              targetSubId = candidateSub.id;
            }
          }
        }

        const cancellableStatuses = new Set(["active", "trialing", "past_due"]);

        if (!targetSubId && matchedUser?.stripeCustomerId) {
          const subs = await stripe.subscriptions.list({
            customer: matchedUser.stripeCustomerId,
            status: "all",
            limit: 5,
          });
          targetSubId =
            subs.data.find((sub) => cancellableStatuses.has(sub.status))?.id ??
            null;
        }

        if (!targetSubId) {
          const customers = await stripe.customers.list({ email, limit: 3 });
          for (const cust of customers.data) {
            const subs = await stripe.subscriptions.list({
              customer: cust.id,
              status: "all",
              limit: 5,
            });
            const match = subs.data.find((sub) =>
              cancellableStatuses.has(sub.status),
            );
            if (match) {
              targetSubId = match.id;
              break;
            }
          }
        }

        if (targetSubId) {
          matchedSubId = targetSubId;
          if (terminationType === "ordinary") {
            const updatedSub = await stripe.subscriptions.update(targetSubId, {
              cancel_at_period_end: true,
              metadata: {
                cancelled_via: "section_312k_bgb_flow",
                cancelled_at: new Date().toISOString(),
              },
            });
            const periodEndEpoch =
              updatedSub.items?.data?.[0]?.current_period_end ??
              (updatedSub as unknown as { current_period_end?: number })
                .current_period_end;
            if (typeof periodEndEpoch === "number" && periodEndEpoch > 0) {
              effectiveEndDate = new Date(periodEndEpoch * 1000);
            }
            status = "scheduled";

            if (matchedUser) {
              await db
                .update(users)
                .set({
                  cancelAtPeriodEnd: true,
                  ...(effectiveEndDate
                    ? { subscriptionCurrentPeriodEnd: effectiveEndDate }
                    : {}),
                })
                .where(eq(users.id, matchedUser.id));
            }
          }
        }
      } catch (stripeErr) {
        console.error(
          "[api/billing/cancel] Stripe lookup/update warning (continuing with durable log & receipt):",
          stripeErr,
        );
      }
    }

    const receivedAt = new Date();
    const [inserted] = await db
      .insert(cancellationRequests)
      .values({
        email,
        userId: matchedUser?.id ?? null,
        stripeSubscriptionId: matchedSubId,
        reference: reference || null,
        terminationType,
        requestedEndDate: requestedEndDate || null,
        reason: reason || null,
        status,
        effectiveEndDate,
        ipAddress: clientIp,
      })
      .returning({ id: cancellationRequests.id });

    const requestId = inserted!.id;

    try {
      await sendCancellationConfirmationEmail({
        email,
        requestId,
        receivedAtIso: receivedAt.toISOString(),
        terminationType,
        reference: reference || null,
        effectiveEndDateIso: effectiveEndDate?.toISOString() ?? null,
        status,
      });

      await db
        .update(cancellationRequests)
        .set({ confirmationEmailSentAt: new Date() })
        .where(eq(cancellationRequests.id, requestId));
    } catch (mailErr) {
      console.error("[api/billing/cancel] Confirmation email error:", mailErr);
    }

    // Anti-enumeration response: identical structure regardless of whether an account existed
    return NextResponse.json(
      {
        ok: true,
        requestId,
        receivedAt: receivedAt.toISOString(),
        terminationType,
        messageDe:
          "Ihre Kündigungserklärung ist eingegangen. Eine Eingangs- und Kündigungsbestätigung mit Zeitstempel wurde an die angegebene E-Mail-Adresse versandt.",
        messageEn:
          "Your cancellation notice has been received. A timestamped confirmation email has been dispatched to the address provided.",
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("[api/billing/cancel POST] Error:", err);
    return NextResponse.json(
      {
        error:
          "Die Kündigung konnte technisch nicht verarbeitet werden. Bitte senden Sie eine E-Mail an service@parsory.com / Unable to process cancellation; please email service@parsory.com.",
      },
      { status: 500 },
    );
  }
}
