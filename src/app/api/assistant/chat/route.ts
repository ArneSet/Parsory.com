import { NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { checkRateLimit } from "@/lib/redis";
import {
  buildLocalConciergeReply,
  generateGroundedLlmText,
} from "@/lib/support/concierge";
import { matchSupportQuery } from "@/lib/support/knowledge";

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(500),
  pathname: z.string().trim().max(120).optional().default("/"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(600),
      }),
    )
    .max(8)
    .optional()
    .default([]),
});

/**
 * Hybrid Conversational Concierge endpoint (`POST /api/assistant/chat`).
 *
 * - Always produces an instant, warm, zero-cost bilingual EN/DE reply via
 *   `buildLocalConciergeReply()` grounded in all 24 verified Parsory playbooks.
 * - When optional `ASSISTANT_LLM_BASE_URL` + `ASSISTANT_LLM_MODEL` are configured
 *   (e.g. local Mac mini M4 Ollama for 0 € or an EU-hosted OpenAI-compatible API),
 *   enhances free-form replies with grounded natural language while preserving
 *   verified playbooks, exact PAngV prices, and automatic silent fallback.
 */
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
    const localReply = buildLocalConciergeReply(message, pathname);

    // Optional Layer 2: Grounded OpenAI-compatible LLM (e.g. local Mac mini Ollama or Mistral EU)
    if (env.assistantLlmBaseUrl && env.assistantLlmModel) {
      const retrieved = matchSupportQuery(message);
      const contextTopics = [
        ...(retrieved.bestMatch ? [retrieved.bestMatch] : []),
        ...retrieved.alternatives,
      ];

      const llmText = await generateGroundedLlmText({
        config: {
          baseUrl: env.assistantLlmBaseUrl,
          model: env.assistantLlmModel,
          apiKey: env.assistantLlmApiKey || undefined,
        },
        message,
        history,
        retrievedTopics: contextTopics,
        pathname,
      });

      if (llmText) {
        return NextResponse.json({
          ...localReply,
          text: llmText,
          source: "llm" as const,
        });
      }
    }

    return NextResponse.json(localReply);
  } catch (err) {
    console.error("[api/assistant/chat POST] Error:", err);
    return NextResponse.json(
      { error: "Assistant temporarily unavailable." },
      { status: 500 },
    );
  }
}
