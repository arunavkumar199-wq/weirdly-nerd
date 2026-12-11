import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { generatePaperGrainDataUrl } from "../../lib/paperTear";
import {
  CHAI_CONFIG,
  checkRazorpayPaymentStatus,
  loadStoredChaiEmail,
  storeChaiEmail,
  validateChaiEmail,
  validateRazorpayPaymentId,
  verifyPaymentAndSendCodeEmail,
} from "./chai-config";
import "./BuyMeChaiNav.css";

export function BuyMeChaiNav() {
  const rzpFormRef = useRef<HTMLFormElement | null>(null);

  const [grainUrl, setGrainUrl] = useState("");
  const [open, setOpen] = useState(false);

  const [showClaimInput, setShowClaimInput] = useState(false);
  const [paymentIdInput, setPaymentIdInput] = useState("");
  const [checkState, setCheckState] = useState<
    "idle" | "checking" | "verified" | "error"
  >("idle");
  const [checkMsg, setCheckMsg] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sendState, setSendState] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [sendMsg, setSendMsg] = useState<string | null>(null);

  const runPaymentStatusCheck = useCallback(async (rawId: string) => {
    const idErr = validateRazorpayPaymentId(rawId);
    if (idErr) {
      setCheckState("error");
      setCheckMsg(idErr);
      return;
    }
    setCheckState("checking");
    setCheckMsg("Checking payment status with Razorpay...");
    const result = await checkRazorpayPaymentStatus(rawId);
    if (result.ok) {
      setCheckState("verified");
      setCheckMsg(result.message);
    } else {
      setCheckState("error");
      setCheckMsg(result.message);
    }
  }, []);

  // Paper grain + hydrate stored email + auto-transition on Razorpay redirect or message
  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
    const saved = loadStoredChaiEmail();
    if (saved) setEmailInput(saved);

    const params = new URLSearchParams(window.location.search);
    const redirectedId =
      params.get("razorpay_payment_id") ||
      params.get("payment_id") ||
      params.get("rzp_payment_id");
    const paidFlag =
      params.get("chai") === "paid" ||
      window.location.hash === "#chai-claim";

    if (redirectedId && /^pay_[A-Za-z0-9]{8,24}$/.test(redirectedId.trim())) {
      const cleanId = redirectedId.trim();
      setPaymentIdInput(cleanId);
      setShowClaimInput(true);
      setOpen(true);
      void runPaymentStatusCheck(cleanId);
    } else if (paidFlag) {
      setShowClaimInput(true);
      setOpen(true);
    }
  }, [runPaymentStatusCheck]);

  // Listen for Razorpay cross-window payment completion messages while modal is open
  useEffect(() => {
    if (!open) return;

    const onMessage = (event: MessageEvent) => {
      if (!event.origin.endsWith("razorpay.com")) return;
      const payload =
        typeof event.data === "string"
          ? (() => {
              try {
                return JSON.parse(event.data);
              } catch {
                return null;
              }
            })()
          : event.data;
      if (!payload || typeof payload !== "object") return;

      const rawId =
        payload.razorpay_payment_id ||
        payload.payment_id ||
        payload?.data?.razorpay_payment_id ||
        payload?.payload?.payment?.entity?.id;

      if (typeof rawId === "string" && /^pay_[A-Za-z0-9]{8,24}$/.test(rawId)) {
        setPaymentIdInput(rawId);
        setShowClaimInput(true);
        void runPaymentStatusCheck(rawId);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [open, runPaymentStatusCheck]);

  // Lock page scroll + close cleanly on Escape when modal is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Inject Razorpay payment-button.js directly inside the modal checkout form
  useEffect(() => {
    const formEl = rzpFormRef.current;
    if (!open || checkState === "verified" || !formEl) return;

    formEl.innerHTML = "";
    const script = document.createElement("script");
    script.src = CHAI_CONFIG.razorpayScriptSrc;
    script.dataset.payment_button_id = CHAI_CONFIG.razorpayButtonId;
    script.async = true;
    formEl.appendChild(script);

    return () => {
      formEl.innerHTML = "";
    };
  }, [open, checkState]);

  const handleCheckPaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runPaymentStatusCheck(paymentIdInput);
  };

  const handleSendCodeEmail = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateChaiEmail(emailInput);
    if (err) {
      setEmailError(err);
      return;
    }

    setEmailError(null);
    const saved = storeChaiEmail(emailInput);
    setEmailInput(saved.email);
    setSendState("sending");
    setSendMsg("Sending code files via Gmail...");

    const result = await verifyPaymentAndSendCodeEmail(
      saved.email,
      paymentIdInput
    );
    setSendState(result.ok ? "sent" : "error");
    setSendMsg(result.message);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="font-zeyada chai-nav-btn"
      >
        {grainUrl && (
          <span
            className="chai-nav-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
            aria-hidden="true"
          />
        )}
        <svg
          viewBox="0 0 24 24"
          className="chai-cup-icon"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 10h10v6a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4v-6Z" />
          <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
          <path d="M9 4c0 1.2 1.2 1.8 1.2 3" />
          <path d="M13 3.5c0 1.2 1.2 1.8 1.2 3" />
        </svg>
        <span className="chai-nav-label">BUY ME A CHAI</span>
      </button>

      {open &&
        createPortal(
          <div
            className="chai-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chai-modal-title"
            onClick={() => setOpen(false)}
          >
            <div
              className="chai-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              {grainUrl && (
                <div
                  className="chai-modal-grain"
                  style={{ backgroundImage: `url(${grainUrl})` }}
                  aria-hidden="true"
                />
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Buy Me a Chai dialog"
                className="chai-modal-close"
              >
                ✕
              </button>

              <div className="chai-modal-content">
                <p className="font-zeyada chai-modal-kicker">
                  sip &amp; ship · portfolio source files
                </p>
                <h2
                  id="chai-modal-title"
                  className="font-zeyada chai-modal-title"
                >
                  BUY ME A CHAI
                </h2>

                {checkState !== "verified" ? (
                  <>
                    <p className="chai-modal-desc">
                      Support the build via Razorpay below. Once payment
                      completes, enter your Payment ID to unlock email delivery
                      of the code files.
                    </p>

                    <div className="chai-razorpay-wrap">
                      <form ref={rzpFormRef} className="chai-razorpay-form" />
                    </div>

                    {!showClaimInput ? (
                      <button
                        type="button"
                        onClick={() => setShowClaimInput(true)}
                        className="chai-completed-toggle"
                      >
                        Completed payment? Enter Payment ID →
                      </button>
                    ) : (
                      <form
                        onSubmit={handleCheckPaymentSubmit}
                        className="chai-verify-form"
                        noValidate
                      >
                        <label
                          htmlFor="chai-payment-id"
                          className="chai-verify-label"
                        >
                          Razorpay Payment ID (from receipt)
                        </label>
                        <div className="chai-verify-row">
                          <input
                            id="chai-payment-id"
                            type="text"
                            autoFocus
                            value={paymentIdInput}
                            onChange={(e) => {
                              setPaymentIdInput(e.target.value);
                              if (checkState === "error") {
                                setCheckState("idle");
                                setCheckMsg(null);
                              }
                            }}
                            placeholder="pay_XXXXXXXXXXXXXX"
                            className="chai-verify-input"
                          />
                          <button
                            type="submit"
                            disabled={checkState === "checking"}
                            className="chai-verify-btn"
                          >
                            {checkState === "checking"
                              ? "Checking..."
                              : "Check Status"}
                          </button>
                        </div>
                        {checkMsg && (
                          <p
                            role={checkState === "error" ? "alert" : "status"}
                            className={`chai-verify-status is-${checkState}`}
                          >
                            {checkMsg}
                          </p>
                        )}
                      </form>
                    )}
                  </>
                ) : (
                  <div className="chai-checkout-box">
                    <div className="chai-verified-row">
                      <div className="chai-verified-text">
                        <span className="chai-verified-badge">
                          Payment completed
                        </span>
                        <span className="chai-verified-addr">
                          {paymentIdInput}
                        </span>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSendCodeEmail}
                      className="chai-email-form"
                      noValidate
                    >
                      <label
                        htmlFor="chai-supporter-email"
                        className="chai-email-label"
                      >
                        Enter Email to Receive Code Files
                      </label>
                      <input
                        id="chai-supporter-email"
                        type="email"
                        required
                        autoFocus
                        autoComplete="email"
                        value={emailInput}
                        onChange={(e) => {
                          setEmailInput(e.target.value);
                          if (emailError) setEmailError(null);
                        }}
                        placeholder="you@example.com"
                        className={`chai-email-input ${
                          emailError ? "has-error" : ""
                        }`}
                      />
                      {emailError && (
                        <p role="alert" className="chai-email-error">
                          {emailError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={
                          sendState === "sending" || sendState === "sent"
                        }
                        className="chai-submit-btn"
                      >
                        {sendState === "sending"
                          ? "Sending email..."
                          : sendState === "sent"
                          ? "Code Files Sent ✓"
                          : "Send Code Files to Email"}
                      </button>
                      {sendMsg && (
                        <p
                          role={sendState === "error" ? "alert" : "status"}
                          className={`chai-verify-status is-${
                            sendState === "sending" ? "checking" : sendState
                          }`}
                        >
                          {sendMsg}
                        </p>
                      )}
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
