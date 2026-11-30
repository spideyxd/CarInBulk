/**
 * SMS delivery abstraction.
 *
 * - "console": logs the message (development only — OTPs appear in server logs).
 * - "twilio":  sends via Twilio's REST API.
 *
 * To add MSG91 / Gupshup / AWS SNS, implement `SmsProvider` and register it in
 * `getSmsProvider()`. Callers never depend on a concrete provider.
 */
import "server-only";
import { env } from "@/server/env";
import { AppError } from "@/server/errors";
import { maskPhone } from "@/lib/format";
import { getLogger } from "@/server/observability/logger";
import { withSpan } from "@/server/observability/tracing";

const log = getLogger("sms");

export interface SmsProvider {
  readonly name: string;
  send(to: string, body: string): Promise<void>;
}

/** Development provider: prints messages to the server log. */
class ConsoleSmsProvider implements SmsProvider {
  readonly name = "console";
  async send(to: string, body: string) {
    // Intentionally logs the body so developers can read OTPs locally.
    log.info({ to: maskPhone(to), smsBody: body }, "[DEV SMS] message not actually sent");
  }
}

/** Twilio provider (https://www.twilio.com/docs/sms/api/message-resource). */
class TwilioSmsProvider implements SmsProvider {
  readonly name = "twilio";
  constructor(
    private accountSid: string,
    private authToken: string,
    private from: string,
  ) {}

  async send(to: string, body: string) {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: this.from, Body: body }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      log.error({ status: res.status, response: text.slice(0, 500), to: maskPhone(to) }, "twilio send failed");
      throw new AppError("INTERNAL_ERROR", "Could not send SMS. Please try again.");
    }
  }
}

let provider: SmsProvider | undefined;

/** Returns the configured SMS provider (singleton). */
export function getSmsProvider(): SmsProvider {
  if (provider) return provider;
  const e = env();
  provider =
    e.SMS_PROVIDER === "twilio"
      ? new TwilioSmsProvider(e.TWILIO_ACCOUNT_SID!, e.TWILIO_AUTH_TOKEN!, e.TWILIO_FROM_NUMBER!)
      : new ConsoleSmsProvider();
  return provider;
}

/** Sends an SMS inside a tracing span. */
export async function sendSms(to: string, body: string): Promise<void> {
  const p = getSmsProvider();
  await withSpan("sms.send", { "sms.provider": p.name }, () => p.send(to, body));
}
