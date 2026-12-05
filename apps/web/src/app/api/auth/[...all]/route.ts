import { createSellSquadAuth } from "@sellsquad/auth";
import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured yet." },
      { status: 503 },
    );
  }
  const auth = createSellSquadAuth();
  return auth.handler(request);
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured yet." },
      { status: 503 },
    );
  }
  const auth = createSellSquadAuth();
  return auth.handler(request);
}
