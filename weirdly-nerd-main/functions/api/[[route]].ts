import { Hono } from "hono";
import { WorkerMailer } from "worker-mailer";

export interface PagesEnv {
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  CHAI_CODE_DRIVE_LINK?: string;
  CHAI_PAYMENTS_KV?: KVNamespace;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAYMENT_ID_RE = /^pay_[A-Za-z0-9]{8,24}$/;

// Isolate fallback when optional KV namespace is not yet bound in Cloudflare Dashboard
const localRedeemedIds = new Set<string>();

async function isPaymentRedeemed(env: PagesEnv, paymentId: string): Promise<boolean> {
  if (localRedeemedIds.has(paymentId)) return true;
  if (env.CHAI_PAYMENTS_KV) {
    const stored = await env.CHAI_PAYMENTS_KV.get(`redeemed:${paymentId}`);
    if (stored !== null) return true;
  }
  return false;
}

async function markPaymentRedeemed(
  env: PagesEnv,
  paymentId: string,
  email: string
): Promise<void> {
  localRedeemedIds.add(paymentId);
  if (env.CHAI_PAYMENTS_KV) {
    await env.CHAI_PAYMENTS_KV.put(
      `redeemed:${paymentId}`,
      JSON.stringify({ email, redeemedAt: new Date().toISOString() })
    );
  }
}

async function fetchVerifiedRazorpayPayment(env: PagesEnv, paymentId: string) {
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error(
      "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured as Cloudflare Pages secrets."
    );
  }

  const credentials = btoa(`${keyId}:${keySecret}`);
  const resp = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: `Basic ${credentials}`,
      },
    }
  );

  const payload = (await resp.json().catch(() => null)) as {
    status?: string;
    error?: { description?: string };
  } | null;

  if (!resp.ok || !payload) {
    return {
      ok: false as const,
      status: "lookup_failed",
      error:
        payload?.error?.description ||
        "Unable to fetch payment details from Razorpay.",
    };
  }

  if (payload.status !== "captured") {
    return {
      ok: false as const,
      status: payload.status ?? "unknown",
      error: `Payment status is "${payload.status}". Code email is sent only after payment is captured.`,
    };
  }

  return { ok: true as const, status: "captured", payment: payload };
}

async function sendChaiCodeEmail(
  env: PagesEnv,
  { toEmail, paymentId }: { toEmail: string; paymentId: string }
): Promise<void> {
  const gmailUser = env.GMAIL_USER;
  const gmailAppPassword = env.GMAIL_APP_PASSWORD;
  if (!gmailUser || !gmailAppPassword) {
    throw new Error(
      "GMAIL_USER and GMAIL_APP_PASSWORD must be configured as Cloudflare Pages secrets."
    );
  }

  const driveLink = (env.CHAI_CODE_DRIVE_LINK || "").trim();
  const driveText = driveLink
    ? `\nGoogle Drive Code Bundle:\n${driveLink}\n`
    : "";
  const driveHtml = driveLink
    ? `<p style="margin:16px 0;"><a href="${driveLink}" style="display:inline-block;padding:12px 22px;background:#ff4a1c;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:700;">Download Code Files (Google Drive)</a></p>`
    : "";

  await WorkerMailer.send(
    {
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      authType: "plain",
      credentials: {
        username: gmailUser,
        password: gmailAppPassword,
      },
    },
    {
      from: { name: "Jay Suryawanshi", email: gmailUser },
      to: toEmail,
      subject: "Thanks for the Chai — Here are your Portfolio Code Files",
      text: `Hey! Thank you for supporting my work with a chai.\n\nVerified Payment ID: ${paymentId}${driveText}\nWarmly,\nJay Suryawanshi`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px;background:#f8f5ee;color:#14223b;border-radius:16px;border:2px solid #14223b;">
          <p style="margin:0 0 6px;color:#ff4a1c;font-size:14px;font-weight:700;">THANK YOU FOR THE CHAI</p>
          <h2 style="margin:0 0 12px;font-size:24px;">Your code bundle is ready</h2>
          <p style="margin:0 0 14px;line-height:1.55;">Thanks for supporting my portfolio build! Payment <strong>${paymentId}</strong> is verified.</p>
          ${driveHtml}
          <p style="margin:20px 0 0;font-size:13px;color:#525d73;">— Jay Suryawanshi</p>
        </div>
      `,
    }
  );
}

async function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string | undefined,
  secret: string
): Promise<boolean> {
  if (!signature) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (expectedHex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

const app = new Hono<{ Bindings: PagesEnv }>().basePath("/api");

app.get("/health", (c) => {
  return c.json({
    ok: true,
    service: "weirdly-nerd-pages",
    timestamp: new Date().toISOString(),
  });
});

app.get("/chai-verify-and-send", async (c) => {
  try {
    const paymentId = (c.req.query("paymentId") || "").trim();
    if (!PAYMENT_ID_RE.test(paymentId)) {
      return c.json(
        { ok: false, error: "Valid Razorpay Payment ID (pay_...) is required." },
        400
      );
    }

    if (await isPaymentRedeemed(c.env, paymentId)) {
      return c.json(
        {
          ok: false,
          status: "already_sent",
          error: `Code files for ${paymentId} were already dispatched.`,
        },
        409
      );
    }

    const check = await fetchVerifiedRazorpayPayment(c.env, paymentId);
    if (!check.ok) {
      return c.json({ ok: false, status: check.status, error: check.error }, 402);
    }

    return c.json({
      ok: true,
      status: "captured",
      message: "Payment confirmed! Enter your email below to receive the files.",
    });
  } catch (err) {
    return c.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to check Razorpay payment status.",
      },
      500
    );
  }
});

app.post("/chai-verify-and-send", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      email?: unknown;
      paymentId?: unknown;
    };
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const paymentId = String(body.paymentId || "").trim();

    if (!EMAIL_RE.test(email)) {
      return c.json({ ok: false, error: "Valid delivery email required." }, 400);
    }
    if (!PAYMENT_ID_RE.test(paymentId)) {
      return c.json(
        { ok: false, error: "Valid Razorpay Payment ID (pay_...) is required." },
        400
      );
    }

    if (await isPaymentRedeemed(c.env, paymentId)) {
      return c.json({
        ok: true,
        status: "captured",
        message: `Files for ${paymentId} were already dispatched to your email.`,
      });
    }

    const check = await fetchVerifiedRazorpayPayment(c.env, paymentId);
    if (!check.ok) {
      return c.json({ ok: false, status: check.status, error: check.error }, 402);
    }

    await sendChaiCodeEmail(c.env, { toEmail: email, paymentId });
    await markPaymentRedeemed(c.env, paymentId, email);

    return c.json({
      ok: true,
      status: "captured",
      message: `Payment verified! Sent code links to ${email}.`,
    });
  } catch (err) {
    return c.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Server failed to verify payment or send email.",
      },
      500
    );
  }
});

app.post("/razorpay-webhook", async (c) => {
  const webhookSecret = c.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return c.json(
      { ok: false, error: "RAZORPAY_WEBHOOK_SECRET not configured" },
      500
    );
  }

  const rawBody = await c.req.text();
  const signature = c.req.header("x-razorpay-signature");
  const valid = await verifyRazorpayWebhookSignature(
    rawBody,
    signature,
    webhookSecret
  );
  if (!valid) {
    return c.json({ ok: false, error: "Invalid Razorpay signature" }, 401);
  }

  const event = JSON.parse(rawBody) as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; email?: string; status?: string } } };
  };

  if (event?.event !== "payment.captured") {
    return c.json({ ok: true, ignored: event?.event ?? "unknown" });
  }

  const entity = event.payload?.payment?.entity;
  const paymentId = entity?.id;
  const email = entity?.email;

  if (!paymentId || !email) {
    return c.json({ ok: false, error: "Missing payment ID or email" }, 400);
  }

  if (entity.status === "captured" && !(await isPaymentRedeemed(c.env, paymentId))) {
    await sendChaiCodeEmail(c.env, { toEmail: email, paymentId });
    await markPaymentRedeemed(c.env, paymentId, email);
  }

  return c.json({ ok: true, dispatched: paymentId });
});

export const onRequest: PagesFunction<PagesEnv> = (context) => {
  return app.fetch(context.request as unknown as Request, context.env, {
    waitUntil: (promise) => context.waitUntil(promise),
    passThroughOnException: () => context.passThroughOnException(),
    props: {},
  });
};
