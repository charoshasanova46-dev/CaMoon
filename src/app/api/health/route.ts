import { db } from "@/db";
import { sql } from "drizzle-orm";
import { supportLlmConfigured } from "@/lib/server/support-agent";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({
      ok: true,
      supportLlm: supportLlmConfigured(),
      provider: process.env.GROQ_API_KEY?.trim()
        ? "groq"
        : process.env.OPENAI_API_KEY?.trim()
          ? "openai"
          : "none",
    });
  } catch {
    return Response.json({ ok: false, supportLlm: supportLlmConfigured() }, { status: 500 });
  }
}
