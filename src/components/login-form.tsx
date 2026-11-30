"use client";

/**
 * Two-step phone OTP login.
 * Step 1: phone -> POST /api/auth/otp/request
 * Step 2: code  -> POST /api/auth/otp/verify -> redirect to `next`
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, describeError } from "@/lib/api-client";
import { normalizeIndianPhone } from "@/lib/validation/schemas";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";

/** Only allow same-site relative redirects (prevents open-redirect attacks). */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Resend countdown timer.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendOtp(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!normalizeIndianPhone(phone)) {
      setError("Enter a valid 10-digit Indian mobile number");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ devCode?: string }>("/api/auth/otp/request", { body: { phone } });
      setStep("code");
      setCooldown(30);
      setInfo(res.devCode ? `Dev mode: your OTP is ${res.devCode}` : `We sent a 6-digit code to +91 ${phone.slice(-10)}`);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/auth/otp/verify", { body: { phone, code } });
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(describeError(err));
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <Alert>{error}</Alert>}
      {info && !error && <Alert tone="info">{info}</Alert>}

      {step === "phone" ? (
        <form onSubmit={sendOtp} className="space-y-4">
          <Field id="phone" label="Mobile number" hint="We'll send a one-time code by SMS.">
            <div className="flex">
              <span className="inline-flex items-center rounded-l-lg bg-slate-100 px-3 text-sm text-slate-600 ring-1 ring-inset ring-slate-300">
                +91
              </span>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-l-none"
                required
              />
            </div>
          </Field>
          <Button type="submit" loading={loading} className="w-full">
            Send OTP
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <Field id="code" label="Enter OTP">
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="tracking-[0.5em]"
              autoFocus
              required
            />
          </Field>
          <Button type="submit" loading={loading} disabled={code.length !== 6} className="w-full">
            Verify &amp; continue
          </Button>
          <div className="flex justify-between text-sm">
            <button type="button" className="text-slate-600 hover:underline" onClick={() => setStep("phone")}>
              Change number
            </button>
            <button
              type="button"
              className="text-indigo-600 hover:underline disabled:text-slate-400 disabled:no-underline"
              disabled={cooldown > 0 || loading}
              onClick={() => sendOtp()}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
