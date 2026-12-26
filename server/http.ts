import { z } from "zod";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const email = z.string().trim().toLowerCase().max(254).email();
export const password = z
  .string()
  .min(8)
  .refine(
    (s) => Buffer.byteLength(s) <= 72,
    "Use a password of at most 72 bytes.",
  );
export const name = z.string().trim().min(1).max(120);
export const date = z.iso.date();

export function fields(input: unknown) {
  const obj = z.record(z.string(), z.unknown()).parse(input);
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [
      key === "use_24h_format"
        ? "use24hFormat"
        : key.replace(/_([a-z])/g, (_, l) => l.toUpperCase()),
      value,
    ]),
  );
}
export const base = () =>
  new URL(process.env.BASE_URL || "http://localhost:5000").origin;
