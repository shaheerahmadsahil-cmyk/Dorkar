import { NextResponse } from "next/server";
import { getPaymentGatewaysStatus } from "@/lib/payments";

export async function GET() {
  return NextResponse.json({ gateways: getPaymentGatewaysStatus() });
}
