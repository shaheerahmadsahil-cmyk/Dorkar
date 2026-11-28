import { CourierProvider } from "@prisma/client";

export interface CourierProviderStatus {
  provider: CourierProvider;
  label: string;
  configured: boolean;
  requiredEnv: string[];
}

export function getCourierProvidersStatus(): CourierProviderStatus[] {
  return [
    {
      provider: CourierProvider.PATHAO,
      label: "Pathao Courier",
      configured: Boolean(
        process.env.PATHAO_CLIENT_ID &&
          process.env.PATHAO_CLIENT_SECRET &&
          process.env.PATHAO_USERNAME &&
          process.env.PATHAO_PASSWORD &&
          process.env.PATHAO_STORE_ID
      ),
      requiredEnv: ["PATHAO_CLIENT_ID", "PATHAO_CLIENT_SECRET", "PATHAO_USERNAME", "PATHAO_PASSWORD", "PATHAO_STORE_ID"],
    },
    {
      provider: CourierProvider.STEADFAST,
      label: "Steadfast Courier",
      configured: Boolean(process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY),
      requiredEnv: ["STEADFAST_API_KEY", "STEADFAST_SECRET_KEY"],
    },
    {
      provider: CourierProvider.REDX,
      label: "RedX Courier",
      configured: Boolean(process.env.REDX_API_TOKEN),
      requiredEnv: ["REDX_API_TOKEN"],
    },
  ];
}

export async function createCourierParcel(params: {
  provider: CourierProvider;
  orderNumber: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  district: string;
  area: string;
  codAmount: number;
  itemWeightKg?: number;
}): Promise<
  | { ok: true; trackingNumber: string; consignmentId: string; deliveryFee: number; raw: unknown }
  | { ok: false; error: string }
> {
  const providers = getCourierProvidersStatus();
  const target = providers.find((p) => p.provider === params.provider);

  if (!target || !target.configured) {
    return {
      ok: false,
      error: `${target?.label ?? params.provider} credentials are not configured (${target?.requiredEnv.join(", ")}). Add merchant credentials in environment variables.`,
    };
  }

  if (params.provider === CourierProvider.STEADFAST) {
    const baseUrl = process.env.STEADFAST_BASE_URL || "https://portal.packzy.com/api/v1";
    const res = await fetch(`${baseUrl}/create_order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Api-Key": process.env.STEADFAST_API_KEY!,
        "Secret-Key": process.env.STEADFAST_SECRET_KEY!,
      },
      body: JSON.stringify({
        invoice: params.orderNumber,
        recipient_name: params.recipientName,
        recipient_phone: params.recipientPhone,
        recipient_address: `${params.recipientAddress}, ${params.area}, ${params.district}`,
        cod_amount: Math.round(params.codAmount),
        note: `DORKAR Order ${params.orderNumber}`,
      }),
    });
    const data = await res.json();
    if (!res.ok || data?.status !== 200 || !data?.consignment) {
      return { ok: false, error: data?.message || "Steadfast parcel creation failed." };
    }
    return {
      ok: true,
      trackingNumber: data.consignment.tracking_code,
      consignmentId: String(data.consignment.consignment_id),
      deliveryFee: Number(data.consignment.delivery_charge || 60),
      raw: data,
    };
  }

  if (params.provider === CourierProvider.PATHAO) {
    const baseUrl = process.env.PATHAO_BASE_URL || "https://api-hermes.pathao.com";
    const tokenRes = await fetch(`${baseUrl}/aladdin/api/v1/issue-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.PATHAO_CLIENT_ID!,
        client_secret: process.env.PATHAO_CLIENT_SECRET!,
        username: process.env.PATHAO_USERNAME!,
        password: process.env.PATHAO_PASSWORD!,
        grant_type: "password",
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenData?.access_token) {
      return { ok: false, error: "Pathao authentication failed. Check merchant credentials." };
    }

    const orderRes = await fetch(`${baseUrl}/aladdin/api/v1/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenData.access_token}`,
      },
      body: JSON.stringify({
        store_id: Number(process.env.PATHAO_STORE_ID!),
        merchant_order_id: params.orderNumber,
        recipient_name: params.recipientName,
        recipient_phone: params.recipientPhone,
        recipient_address: `${params.recipientAddress}, ${params.area}, ${params.district}`,
        delivery_type: 48,
        item_type: 2,
        item_quantity: 1,
        item_weight: params.itemWeightKg ?? 1,
        amount_to_collect: Math.round(params.codAmount),
      }),
    });
    const data = await orderRes.json();
    if (!orderRes.ok || !data?.data?.consignment_id) {
      return { ok: false, error: data?.message || "Pathao parcel creation failed." };
    }
    return {
      ok: true,
      trackingNumber: data.data.consignment_id,
      consignmentId: data.data.consignment_id,
      deliveryFee: Number(data.data.delivery_fee || 60),
      raw: data,
    };
  }

  // RedX
  const redxBase = process.env.REDX_BASE_URL || "https://openapi.redx.com.bd/v1.0.0-beta";
  const redxRes = await fetch(`${redxBase}/parcel`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "API-ACCESS-TOKEN": `Bearer ${process.env.REDX_API_TOKEN!}`,
    },
    body: JSON.stringify({
      customer_name: params.recipientName,
      customer_phone: params.recipientPhone,
      delivery_area: params.area,
      delivery_area_id: 1,
      customer_address: `${params.recipientAddress}, ${params.area}, ${params.district}`,
      merchant_invoice_id: params.orderNumber,
      cash_collection_amount: Math.round(params.codAmount),
      parcel_weight: Math.round((params.itemWeightKg ?? 1) * 1000),
    }),
  });
  const redxData = await redxRes.json();
  if (!redxRes.ok || !redxData?.tracking_id) {
    return { ok: false, error: redxData?.message || "RedX parcel creation failed." };
  }
  return {
    ok: true,
    trackingNumber: redxData.tracking_id,
    consignmentId: redxData.tracking_id,
    deliveryFee: 60,
    raw: redxData,
  };
}

export async function fetchCourierTrackingStatus(provider: CourierProvider, trackingNumber: string) {
  if (provider === CourierProvider.STEADFAST && process.env.STEADFAST_API_KEY) {
    const baseUrl = process.env.STEADFAST_BASE_URL || "https://portal.packzy.com/api/v1";
    const res = await fetch(`${baseUrl}/status_by_trackingcode/${encodeURIComponent(trackingNumber)}`, {
      headers: {
        "Api-Key": process.env.STEADFAST_API_KEY!,
        "Secret-Key": process.env.STEADFAST_SECRET_KEY!,
      },
    });
    const data = await res.json();
    return { status: String(data?.delivery_status || "IN_TRANSIT").toUpperCase(), raw: data };
  }

  if (provider === CourierProvider.REDX && process.env.REDX_API_TOKEN) {
    const redxBase = process.env.REDX_BASE_URL || "https://openapi.redx.com.bd/v1.0.0-beta";
    const res = await fetch(`${redxBase}/parcel/track/${encodeURIComponent(trackingNumber)}`, {
      headers: { "API-ACCESS-TOKEN": `Bearer ${process.env.REDX_API_TOKEN!}` },
    });
    const data = await res.json();
    return { status: String(data?.tracking?.[0]?.message_en || "IN_TRANSIT"), raw: data };
  }

  return null;
}
