import { NextRequest, NextResponse } from "next/server";
import { loadEventsForAnalytics } from "@/lib/load-events";

export async function GET(req: NextRequest) {
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1");
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "25");
  const search = (req.nextUrl.searchParams.get("search") ?? "").toLowerCase();

  let { events } = await loadEventsForAnalytics();
  if (search) {
    events = events.filter(
      (e) =>
        e.input.toLowerCase().includes(search) ||
        e.output.toLowerCase().includes(search) ||
        e.conversationId.toLowerCase().includes(search)
    );
  }

  const total = events.length;
  const start = (page - 1) * limit;
  const items = events.slice(start, start + limit);

  return NextResponse.json({
    success: true,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit) || 1,
    items,
  });
}
