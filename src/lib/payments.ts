import { PaymentMethod } from "@prisma/client";

export interface GatewayAvailability {
  method: PaymentMethod;
  label: string;
  configured: boolean;
  description: string;
  requiredEnv?: string[];
}

export function getPaymentGatewaysStatus(): GatewayAvailability[] {
  const bkashConfigured = Boolean(
    process.env.BKASH_APP_KEY &&
      process.env.BKASH_APP_SECRET &&
      process.env.BKASH_USERNAME &&
      process.env.BKASH_PASSWORD
  );
  const nagadConfigured = Boolean(
    process.env.NAGAD_MERCHANT_ID &&
      process.env.NAGAD_MERCHANT_PRIVATE_KEY &&
      process.env.NAGAD_PG_PUBLIC_KEY
  );
  const rocketConfigured = Boolean(
    process.env.ROCKET_MERCHANT_ID && process.env.ROCKET_API_KEY
  );
  const cardConfigured = Boolean(
    process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD
  );

  return [
    {
      method: PaymentMethod.COD,
      label: "Cash on Delivery (COD)",
      configured: true,
      description: "Pay with cash when your order arrives at your doorstep.",
    },
    {
      method: PaymentMethod.BKASH,
      label: "bKash",
      configured: bkashConfigured,
      description: bkashConfigured
        ? "Pay securely via bKash Tokenized Checkout."
        : "Requires valid bKash merchant credentials in environment configuration.",
      requiredEnv: ["BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"],
    },
    {
      method: PaymentMethod.NAGAD,
      label: "Nagad",
      configured: nagadConfigured,
      description: nagadConfigured
        ? "Pay securely via Nagad Checkout."
        : "Requires valid Nagad merchant credentials in environment configuration.",
      requiredEnv: ["NAGAD_MERCHANT_ID", "NAGAD_MERCHANT_PRIVATE_KEY", "NAGAD_PG_PUBLIC_KEY"],
    },
    {
      method: PaymentMethod.ROCKET,
      label: "Rocket (DBBL)",
      configured: rocketConfigured,
      description: rocketConfigured
        ? "Pay securely via Rocket Mobile Banking."
        : "Requires valid Rocket merchant credentials in environment configuration.",
      requiredEnv: ["ROCKET_MERCHANT_ID", "ROCKET_API_KEY"],
    },
    {
      method: PaymentMethod.CARD,
      label: "Debit / Credit Card (SSLCommerz)",
      configured: cardConfigured,
      description: cardConfigured
        ? "Visa, Mastercard & Amex via SSLCommerz."
        : "Requires valid SSLCommerz merchant credentials in environment configuration.",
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
}): Promise<{ ok: true; redirectUrl: string; reference: string } | { ok: false; error: string }> {
  const gateways = getPaymentGatewaysStatus();
  const target = gateways.find((g) => g.method === params.method);

  if (!target || !target.configured) {
    return {
      ok: false,
      error: `${target?.label ?? params.method} is not configured with valid merchant credentials (${target?.requiredEnv?.join(", ") ?? "N/A"}). Please select Cash on Delivery or configure gateway credentials.`,
    };
  }

  if (params.method === PaymentMethod.BKASH) {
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
      return { ok: false, error: "bKash token grant failed. Check merchant credentials." };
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
    return { ok: true, redirectUrl: createData.bkashURL, reference: createData.paymentID };
  }

  if (params.method === PaymentMethod.CARD) {
    const isSandbox = process.env.SSLCOMMERZ_SANDBOX !== "false";
    const sslUrl = isSandbox
      ? "https://sandbox.sslcommerz.com/gwprocess/v4/api.php"
      : "https://securepay.sslcommerz.com/gwprocess/v4/api.php";
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const form = new URLSearchParams({
      store_id: process.env.SSLCOMMERZ_STORE_ID!,
      store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD!,
      total_amount: params.amount.toFixed(2),
      currency: "BDT",
      tran_id: params.orderNumber,
      success_url: `${appUrl}/api/payments/sslcommerz/callback?status=success&order=${params.orderNumber}`,
      fail_url: `${appUrl}/api/payments/sslcommerz/callback?status=fail&order=${params.orderNumber}`,
      cancel_url: `${appUrl}/api/payments/sslcommerz/callback?status=cancel&order=${params.orderNumber}`,
      cus_name: params.customerName,
      cus_email: params.customerEmail || "customer@dorkar.com.bd",
      cus_phone: params.customerPhone,
      cus_add1: "Dhaka, Bangladesh",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      shipping_method: "NO",
      product_name: `DORKAR Order ${params.orderNumber}`,
      product_category: "Grocery",
      product_profile: "general",
    });
    const res = await fetch(sslUrl, { method: "POST", body: form });
    const data = await res.json();
    if (data?.status !== "SUCCESS" || !data?.GatewayPageURL) {
      return { ok: false, error: data?.failedreason || "SSLCommerz initiation failed." };
    }
    return { ok: true, redirectUrl: data.GatewayPageURL, reference: params.orderNumber };
  }

  return {
    ok: false,
    error: `Gateway integration for ${params.method} requires live merchant SDK callback configuration.`,
  };
}
