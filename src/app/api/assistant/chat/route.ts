import { NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/redis";
import { resolveConciergeReply } from "@/lib/support/concierge";
import { CONVERSATION_PROMPTS } from "@/lib/support/sales-conversation";

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(500),
  pathname: z.string().trim().max(120).optional().default("/"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(600),
        topicId: z.string().max(80).optional(),
        guideStep: z.number().int().nonnegative().max(100).optional(),
        locale: z.enum(["en", "de"]).optional(),
        nextPrompt: z.enum(CONVERSATION_PROMPTS).optional(),
        candidateTopicId: z.string().max(80).optional(),
      }),
    )
    .max(8)
    .optional()
    .default([]),
});

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = await checkRateLimit({
      key: `assistant:chat:ip:${clientIp}`,
      limit: 30,
      windowSeconds: 900,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many messages right now. Please wait a moment and try again.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a short message (1–500 characters)." },
        { status: 400 },
      );
    }

    const { message, pathname, history } = parsed.data;
    return NextResponse.json(await resolveConciergeReply(message, pathname, history));
  } catch (err) {
    console.error("[api/assistant/chat POST] Error:", err);
    return NextResponse.json(
      { error: "Assistant temporarily unavailable." },
      { status: 500 },
    );
  }
}
