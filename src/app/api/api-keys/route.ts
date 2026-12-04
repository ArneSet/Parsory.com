import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { apiKeys } from "@/db/schema";
import { generateApiKey } from "@/lib/auth/crypto";
import { getCurrentUser } from "@/lib/auth/session";

const createKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Key name must be at least 2 characters.")
    .max(64, "Key name must be 64 characters or less."),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.userId, user.id))
      .orderBy(desc(apiKeys.createdAt));

    return NextResponse.json({
      apiKeys: rows.map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.keyPrefix,
        lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
        revokedAt: k.revokedAt ? k.revokedAt.toISOString() : null,
        createdAt: k.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[api/api-keys GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load API keys." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.plan !== "pro") {
      return NextResponse.json(
        {
          error:
            "Programmatic CI/CD API keys require Pro Continuous (18.95 €/month).",
          code: "PAYMENT_REQUIRED",
        },
        { status: 402 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = createKeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid key name." },
        { status: 400 },
      );
    }

    const generated = generateApiKey();
    const db = getDb();

    const inserted = await db
      .insert(apiKeys)
      .values({
        userId: user.id,
        name: parsed.data.name,
        keyPrefix: generated.prefix,
        keyHash: generated.hash,
      })
      .returning();

    const row = inserted[0]!;

    return NextResponse.json(
      {
        apiKey: {
          id: row.id,
          name: row.name,
          keyPrefix: row.keyPrefix,
          lastUsedAt: null,
          revokedAt: null,
          createdAt: row.createdAt.toISOString(),
        },
        // Plaintext secret is returned ONCE on creation and never stored raw
        plaintextKey: generated.plaintext,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[api/api-keys POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to create API key." },
      { status: 500 },
    );
  }
}
