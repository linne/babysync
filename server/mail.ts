import { Resend } from "resend";
import { Problem, base } from "./http";

type Letter = { to: string; subject: string; text: string };
// Only the in-process integration harness supplies a transport.
let transport: ((letter: Letter) => Promise<void>) | undefined;
export function useTestMailbox(send: typeof transport) {
  if (process.env.NODE_ENV !== "test")
    throw new Error("Test transport unavailable");
  transport = send;
}
export function hasMail() {
  return Boolean(
    transport || (process.env.RESEND_API_KEY && process.env.MAIL_FROM),
  );
}
export async function deliver(
  to: string,
  subject: string,
  path: string,
  body: string,
) {
  const letter = { to, subject, text: body + "\n\n" + base() + path };
  if (transport) return transport(letter);
  if (!hasMail())
    throw new Problem(503, "Email delivery is not configured on this server.");
  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      ...letter,
      from: process.env.MAIL_FROM!,
    });
    if (!error) return;
  } catch {
    /* Never log provider payloads or links. */
  }
  throw new Problem(502, "The email could not be sent. Please try again.");
}
