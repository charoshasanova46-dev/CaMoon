import { NextResponse, type NextRequest } from "next/server";
import { getLocale, isLocale, localeCookie, localeParam, type Locale } from "@/lib/locale";
import { stored } from "@/lib/text";
import { AppError } from "@/lib/server/core";
import { rateLimit } from "@/lib/server/rate-limit";
import { supportAgentReply, type SupportMessage } from "@/lib/server/support-agent";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function language(request: NextRequest): Locale {
  const fromUrl = request.nextUrl.searchParams.get(localeParam);
  return isLocale(fromUrl) ? fromUrl : getLocale(request.cookies.get(localeCookie)?.value);
}

function failure(error: unknown, locale: Locale) {
  if (error instanceof AppError) {
    return NextResponse.json({ ok: false, message: stored(locale, error.message) }, { status: error.status });
  }
  console.error("Camoon support API:", error);
  return NextResponse.json({ ok: false, message: stored(locale, "So‘rov bajarilmadi. Iltimos, qaytadan urinib ko‘ring.") }, { status: 500 });
}

export async function POST(request: NextRequest) {
  const locale = language(request);
  try {
    rateLimit(request, "support", 24, 60_000);
    const body = await request.json().catch(() => null) as {
      message?: unknown;
      locale?: unknown;
      history?: unknown;
    } | null;

    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) {
      throw new AppError("Xabar bo‘sh bo‘lishi mumkin emas.", 400);
    }
    if (message.length > 1200) {
      throw new AppError("Xabar juda uzun. Qisqaroq yozing.", 400);
    }

    const replyLocale = isLocale(body?.locale) ? body.locale : locale;
    const history = Array.isArray(body?.history)
      ? body.history
        .filter((item): item is SupportMessage => !!item && typeof item === "object"
          && ((item as SupportMessage).role === "user" || (item as SupportMessage).role === "assistant")
          && typeof (item as SupportMessage).content === "string")
        .slice(-10)
      : [];

    const result = await supportAgentReply({ message, locale: replyLocale, history });
    return NextResponse.json(
      {
        ok: true,
        data: {
          reply: result.reply,
          source: result.source,
          ...(result.llmError ? { llmError: result.llmError } : {}),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error, locale);
  }
}
