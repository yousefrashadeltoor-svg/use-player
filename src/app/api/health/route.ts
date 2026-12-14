import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "USE PLAYER",
    developer: "Joseph MR",
    version: "1.0.0",
  });
}
