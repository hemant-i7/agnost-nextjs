import { NextResponse } from "next/server";
import { loadEventsForAnalytics } from "@/lib/load-events";

export async function GET() {
  const { events } = await loadEventsForAnalytics();
  const errors = events.filter((e) => !e.success);
  const tools = new Set(errors.map((e) => e.agentName));

  return NextResponse.json({
    success: true,
    totalErrors: errors.length,
    errorRate: events.length === 0 ? 0 : (errors.length / events.length) * 100,
    toolsAffected: tools.size,
    errors: errors.slice(0, 50),
  });
}
