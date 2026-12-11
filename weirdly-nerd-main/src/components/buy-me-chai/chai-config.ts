export const CHAI_CONFIG = {
  razorpayButtonId: "pl_UAdE98gTSZExiX",
  razorpayScriptSrc: "https://checkout.razorpay.com/v1/payment-button.js",
  emailStorageKey: "jay_portfolio_chai_email",
  submissionsStorageKey: "jay_portfolio_chai_submissions",
  /**
   * Backend verification + Gmail SMTP endpoint.
   * Defaults to same-origin `/api/chai-verify-and-send` (Vercel/Node serverless).
   */
  verifyEndpointUrl:
    (
      (import.meta as unknown as { env?: Record<string, string | undefined> })
        .env?.VITE_CHAI_VERIFY_URL ?? "/api/chai-verify-and-send"
    ).trim(),
} as const;

export interface ChaiEmailRecord {
  email: string;
  paymentButtonId: string;
  timestamp: string;
}

export interface VerifyPaymentResult {
  ok: boolean;
  status?: string;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAYMENT_ID_RE = /^pay_[A-Za-z0-9]{8,24}$/;

export function validateChaiEmail(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "Please enter your email address first.";
  if (trimmed.length > 254 || !EMAIL_RE.test(trimmed)) {
    return "Please enter a valid email address (e.g. name@domain.com).";
  }
  return null;
}

export function validateRazorpayPaymentId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "Enter your Razorpay Payment ID (starts with pay_).";
  if (!PAYMENT_ID_RE.test(trimmed)) {
    return "Invalid format — Razorpay Payment IDs look like pay_Q1abcXYZ123.";
  }
  return null;
}

export function loadStoredChaiEmail(): string {
  try {
    return window.localStorage.getItem(CHAI_CONFIG.emailStorageKey) ?? "";
  } catch {
    return "";
  }
}

export function storeChaiEmail(rawEmail: string): ChaiEmailRecord {
  const email = rawEmail.trim().toLowerCase();
  const record: ChaiEmailRecord = {
    email,
    paymentButtonId: CHAI_CONFIG.razorpayButtonId,
    timestamp: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(CHAI_CONFIG.emailStorageKey, email);
    const prevRaw = window.localStorage.getItem(
      CHAI_CONFIG.submissionsStorageKey
    );
    const prev: ChaiEmailRecord[] = prevRaw ? JSON.parse(prevRaw) : [];
    const next = [...prev.filter((item) => item.email !== email), record];
    window.localStorage.setItem(
      CHAI_CONFIG.submissionsStorageKey,
      JSON.stringify(next)
    );
  } catch {
    // Ignore storage errors cleanly
  }

  return record;
}

export async function checkRazorpayPaymentStatus(
  paymentId: string
): Promise<VerifyPaymentResult> {
  try {
    const sep = CHAI_CONFIG.verifyEndpointUrl.includes("?") ? "&" : "?";
    const res = await fetch(
      `${CHAI_CONFIG.verifyEndpointUrl}${sep}paymentId=${encodeURIComponent(
        paymentId.trim()
      )}`
    );

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      status?: string;
      message?: string;
      error?: string;
    } | null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        status: data?.status,
        message:
          data?.error ||
          data?.message ||
          "Payment is not confirmed yet. Complete payment first, then enter the pay_ ID.",
      };
    }

    return {
      ok: true,
      status: data.status ?? "captured",
      message: data.message || "Payment confirmed! Enter your email below.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Verification endpoint is unreachable right now. Deploy the /api function with your Razorpay & Gmail SMTP keys.",
    };
  }
}

export async function verifyPaymentAndSendCodeEmail(
  email: string,
  paymentId: string
): Promise<VerifyPaymentResult> {
  try {
    const res = await fetch(CHAI_CONFIG.verifyEndpointUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        paymentId: paymentId.trim(),
        paymentButtonId: CHAI_CONFIG.razorpayButtonId,
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      status?: string;
      message?: string;
      error?: string;
    } | null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        status: data?.status,
        message:
          data?.error ||
          data?.message ||
          "Could not verify payment status yet. Make sure the backend API and SMTP env vars are deployed.",
      };
    }

    return {
      ok: true,
      status: data.status ?? "captured",
      message:
        data.message || `Payment confirmed! Code files sent to ${email}.`,
    };
  } catch {
    return {
      ok: false,
      message:
        "Verification endpoint is unreachable right now. Deploy the /api function with your Gmail SMTP & Razorpay keys.",
    };
  }
}
