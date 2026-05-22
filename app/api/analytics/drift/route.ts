import { NextResponse } from "next/server";
import { detectClusterDrift } from "@/lib/drift";
import { loadEventsForAnalytics } from "@/lib/load-events";

export async function GET() {
  const { events } = await loadEventsForAnalytics();
  const drift = detectClusterDrift(events);
  return NextResponse.json({ success: true, drift, eventCount: events.length });
}
