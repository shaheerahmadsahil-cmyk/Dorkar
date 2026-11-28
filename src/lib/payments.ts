import { PaymentMethod } from "@prisma/client";

export interface GatewayAvailability {
  method: PaymentMethod;
  label: string;
  configured: boolean;
  viaSslCommerz?: boolean;
  description: string;
  requiredEnv?: string[];
}

export function isSslCommerzConfigured(): boolean {
  return Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
}

export function getSslCommerzBaseUrl(): string {
  const isSandbox = process.env.SSLCOMMERZ_SANDBOX !== "false";
  return isSandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
}

export function getPaymentGatewaysStatus(): GatewayAvailability[] {
  const sslConfigured = isSslCommerzConfigured();
  const bkashDirect = Boolean(
    process.env.BKASH_APP_KEY &&
      process.env.BKASH_APP_SECRET &&
      process.env.BKASH_USERNAME &&
      process.env.BKASH_PASSWORD
  );
  const nagadDirect = Boolean(
    process.env.NAGAD_MERCHANT_ID &&
      process.env.NAGAD_MERCHANT_PRIVATE_KEY &&
      process.env.NAGAD_PG_PUBLIC_KEY
  );
  const rocketDirect = Boolean(process.env.ROCKET_MERCHANT_ID && process.env.ROCKET_API_KEY);

  return [
    {
      method: PaymentMethod.COD,
      label: "Cash on Delivery (COD)",
      configured: true,
      description: "Pay with cash when your order arrives at your doorstep.",
    },
    {
      method: PaymentMethod.SSLCOMMERZ,
      label: "Online Payment (bKash, Nagad, Rocket, Upay, Visa/Mastercard, NetBanking)",
      configured: sslConfigured,
      viaSslCommerz: true,
      description: sslConfigured
        ? "Pay securely via SSLCOMMERZ (Cards, MFS & Internet Banking)."
        : "Requires SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD in environment variables.",
      requiredEnv: ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
    },
    {
      method: PaymentMethod.BKASH,
      label: "bKash",
      configured: bkashDirect || sslConfigured,
      viaSslCommerz: !bkashDirect && sslConfigured,
      description: bkashDirect
        ? "Direct bKash Tokenized Checkout."
        : sslConfigured
        ? "Processed securely via SSLCOMMERZ bKash."
        : "Requires bKash or SSLCOMMERZ credentials.",
      requiredEnv: ["SSLCOMMERZ_STORE_ID", "BKASH_APP_KEY"],
    },
    {
      method: PaymentMethod.NAGAD,
      label: "Nagad",
      configured: nagadDirect || sslConfigured,
      viaSslCommerz: !nagadDirect && sslConfigured,
      description: nagadDirect
        ? "Direct Nagad Checkout."
        : sslConfigured
        ? "Processed securely via SSLCOMMERZ Nagad."
        : "Requires Nagad or SSLCOMMERZ credentials.",
      requiredEnv: ["SSLCOMMERZ_STORE_ID", "NAGAD_MERCHANT_ID"],
    },
    {
      method: PaymentMethod.ROCKET,
      label: "Rocket (DBBL)",
      configured: rocketDirect || sslConfigured,
      viaSslCommerz: !rocketDirect && sslConfigured,
      description: rocketDirect
        ? "Direct Rocket Mobile Banking."
        : sslConfigured
        ? "Processed securely via SSLCOMMERZ Rocket."
        : "Requires Rocket or SSLCOMMERZ credentials.",
      requiredEnv: ["SSLCOMMERZ_STORE_ID", "ROCKET_MERCHANT_ID"],
    },
    {
      method: PaymentMethod.UPAY,
      label: "Upay",
      configured: sslConfigured,
      viaSslCommerz: sslConfigured,
      description: sslConfigured
        ? "Processed securely via SSLCOMMERZ Upay."
        : "Requires SSLCOMMERZ credentials.",
      requiredEnv: ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
    },
    {
      method: PaymentMethod.CARD,
      label: "Visa / Mastercard / Debit & Credit Card",
      configured: sslConfigured,
      viaSslCommerz: sslConfigured,
      description: sslConfigured
        ? "Pay with Visa, Mastercard, Amex & Internet Banking via SSLCOMMERZ."
        : "Requires SSLCOMMERZ credentials.",
      requiredEnv: ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
    },
  ];
}

export async function initiateOnlinePayment(params: {
  method: PaymentMethod;
  orderNumber: string;
  amount: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  customerAddress: string;
  customerCity: string;
}): Promise<{ ok: true; redirectUrl: string; reference: string; gateway: string } | { ok: false; error: string }> {
  const gateways = getPaymentGatewaysStatus();
  const target = gateways.find((g) => g.method === params.method);

  if (!target || !target.configured) {
    return {
      ok: false,
      error: `${target?.label ?? params.method} is not configured with valid merchant credentials (${target?.requiredEnv?.join(", ") ?? "N/A"}). Please select Cash on Delivery or configure SSLCOMMERZ credentials.`,
    };
  }

  // Direct bKash if configured
  if (params.method === PaymentMethod.BKASH && process.env.BKASH_APP_KEY) {
    const baseUrl = process.env.BKASH_BASE_URL || "https://tokenized.sandbox.bka.sh/v1.2.0-beta";
    const tokenRes = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        username: process.env.BKASH_USERNAME!,
        password: process.env.BKASH_PASSWORD!,
      },
      body: JSON.stringify({
        app_key: process.env.BKASH_APP_KEY!,
        app_secret: process.env.BKASH_APP_SECRET!,
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenData?.id_token) {
      return { ok: false, error: "bKash token grant failed." };
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const createRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: tokenData.id_token,
        "X-APP-Key": process.env.BKASH_APP_KEY!,
      },
      body: JSON.stringify({
        mode: "0011",
        payerReference: params.customerPhone,
        callbackURL: `${appUrl}/api/payments/bkash/callback?order=${params.orderNumber}`,
        amount: params.amount.toFixed(2),
        currency: "BDT",
        intent: "sale",
        merchantInvoiceNumber: params.orderNumber,
      }),
    });
    const createData = await createRes.json();
    if (!createData?.bkashURL) {
      return { ok: false, error: createData?.statusMessage || "bKash payment initiation failed." };
    }
    return { ok: true, redirectUrl: createData.bkashURL, reference: createData.paymentID, gateway: "BKASH_DIRECT" };
  }

  // Primary Gateway: SSLCOMMERZ (covers SSLCOMMERZ, CARD, UPAY, and MFS fallbacks)
  if (!isSslCommerzConfigured()) {
    return { ok: false, error: "SSLCOMMERZ credentials are missing." };
  }

  const sslBase = getSslCommerzBaseUrl();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const multiCardMap: Partial<Record<PaymentMethod, string>> = {
    BKASH: "bkash",
    NAGAD: "nagad",
    ROCKET: "dbblmobilebanking",
    UPAY: "upay",
    CARD: "visa,master,amex",
  };

  const form = new URLSearchParams({
    store_id: process.env.SSLCOMMERZ_STORE_ID!,
    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD!,
    total_amount: params.amount.toFixed(2),
    currency: "BDT",
    tran_id: params.orderNumber,
    success_url: `${appUrl}/api/payments/sslcommerz/callback?status=success&order=${params.orderNumber}`,
    fail_url: `${appUrl}/api/payments/sslcommerz/callback?status=fail&order=${params.orderNumber}`,
    cancel_url: `${appUrl}/api/payments/sslcommerz/callback?status=cancel&order=${params.orderNumber}`,
    ipn_url: `${appUrl}/api/payments/sslcommerz/ipn`,
    cus_name: params.customerName,
    cus_email: params.customerEmail || "customer@dorkar.com.bd",
    cus_phone: params.customerPhone,
    cus_add1: params.customerAddress,
    cus_city: params.customerCity,
    cus_country: "Bangladesh",
    shipping_method: "Courier",
    product_name: `DORKAR Order ${params.orderNumber}`,
    product_category: "Superstore",
    product_profile: "general",
    ...(multiCardMap[params.method] ? { multi_card_name: multiCardMap[params.method]! } : {}),
  });

  const res = await fetch(`${sslBase}/gwprocess/v4/api.php`, { method: "POST", body: form });
  const data = await res.json();
  if (data?.status !== "SUCCESS" || !data?.GatewayPageURL) {
    return { ok: false, error: data?.failedreason || "SSLCOMMERZ session initiation failed." };
  }
  return {
    ok: true,
    redirectUrl: data.GatewayPageURL,
    reference: data.sessionkey || params.orderNumber,
    gateway: "SSLCOMMERZ",
  };
}

/**
 * Server-side SSLCOMMERZ transaction validation using val_id.
 * Never trust client redirects alone!
 */
export async function validateSslCommerzTransaction(valId: string) {
  if (!isSslCommerzConfigured()) {
    throw new Error("SSLCOMMERZ credentials not configured.");
  }
  const sslBase = getSslCommerzBaseUrl();
  const url = `${sslBase}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(
    valId
  )}&store_id=${encodeURIComponent(process.env.SSLCOMMERZ_STORE_ID!)}&store_passwd=${encodeURIComponent(
    process.env.SSLCOMMERZ_STORE_PASSWORD!
  )}&format=json`;

  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();
  return data as {
    status: string;
    tran_id: string;
    val_id: string;
    amount: string;
    store_amount: string;
    currency: string;
    bank_tran_id?: string;
    card_type?: string;
  };
}

/**
 * Server-side SSLCOMMERZ refund initiation using bank_tran_id.
 */
export async function refundSslCommerzTransaction(params: {
  bankTranId: string;
  refundAmount: number;
  refundRemarks: string;
  refeId: string;
}) {
  if (!isSslCommerzConfigured()) {
    return { ok: false as const, error: "SSLCOMMERZ credentials not configured." };
  }
  const sslBase = getSslCommerzBaseUrl();
  const url = `${sslBase}/validator/api/merchantTransIDvalidationAPI.php?refund_amount=${params.refundAmount.toFixed(
    2
  )}&refund_remarks=${encodeURIComponent(params.refundRemarks)}&bank_tran_id=${encodeURIComponent(
    params.bankTranId
  )}&store_id=${encodeURIComponent(process.env.SSLCOMMERZ_STORE_ID!)}&store_passwd=${encodeURIComponent(
    process.env.SSLCOMMERZ_STORE_PASSWORD!
  )}&refe_id=${encodeURIComponent(params.refeId)}&format=json`;

  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();
  if (data?.status === "success" || data?.APIConnect === "DONE") {
    return { ok: true as const, refundRefId: data.refund_ref_id || params.refeId, raw: data };
  }
  return { ok: false as const, error: data?.errorReason || "SSLCOMMERZ refund failed." };
}
