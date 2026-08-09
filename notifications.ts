import { prisma } from "./prisma";

/**
 * Sends a notification to a customer (or agent). Always writes an in-app notification.
 * Also calls sendSms() as a best-effort — if you plug in a provider (Termii, Africa's
 * Talking, WhatsApp Cloud API) below, customers get pinged even if they don't have the
 * app open. Until then this just logs, so nothing breaks without API keys.
 */
export async function notify(userId: string, title: string, body: string, phone?: string | null) {
  await prisma.notification.create({
    data: { userId, title, body },
  });

  if (phone) {
    await sendSms(phone, `${title}: ${body}`);
  }
}

async function sendSms(phone: string, message: string) {
  // TODO: plug in a real provider. Example with Termii (popular for Nigerian numbers):
  //
  // await fetch("https://api.ng.termii.com/api/sms/send", {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify({
  //     to: phone,
  //     from: "AjoApp",
  //     sms: message,
  //     type: "plain",
  //     channel: "generic",
  //     api_key: process.env.TERMII_API_KEY,
  //   }),
  // });
  //
  // Until a key is set, this just logs so the reminder flow still works end-to-end.
  console.log(`[SMS stub] to ${phone}: ${message}`);
}
