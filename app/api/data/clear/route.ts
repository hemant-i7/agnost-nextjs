import { NextResponse } from "next/server";
import { clearAllData } from "@/lib/load-events";

export async function POST() {
  try {
    const result = await clearAllData();
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
