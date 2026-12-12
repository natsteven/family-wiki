import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hit, isLimited } from "@/lib/rate-limit";

const CATEGORIES = ["BUG", "FEATURE_REQUEST", "GENERAL"] as const;
const MAX_MESSAGE = 5000;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 10;

// "Ask a question / report a concern". Stored with status NEW; routing to
// another system is decided later and would pick up NEW rows.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const key = `feedback:user:${session.user.id}`;
  if (isLimited(key, MAX_PER_HOUR)) {
    return NextResponse.json(
      { error: "You've sent a lot of messages in the last hour. Please try again later." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);
  const category = body?.category;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const pagePath =
    typeof body?.pagePath === "string" && body.pagePath.startsWith("/")
      ? body.pagePath.slice(0, 500)
      : null;

  if (!CATEGORIES.includes(category)) {
    return NextResponse.json({ error: "Pick what kind of message this is." }, { status: 400 });
  }
  if (!message) {
    return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE) {
    return NextResponse.json({ error: "That message is too long." }, { status: 400 });
  }

  hit(key, WINDOW_MS);
  const feedback = await prisma.feedback.create({
    data: {
      userId: session.user.id,
      category,
      message,
      pagePath,
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    },
    select: { id: true },
  });

  return NextResponse.json({ ok: true, id: feedback.id }, { status: 201 });
}
