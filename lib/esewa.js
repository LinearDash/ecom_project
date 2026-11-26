import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
// eSewa ePay v2. Defaults are eSewa's public TEST (UAT) values; set env vars for production.
const secret = () => process.env.ESEWA_SECRET_KEY || "8gBm/:&EnhH.1/q";
export const productCode = () => process.env.ESEWA_PRODUCT_CODE || "EPAYTEST";
export const formUrl = () =>
  process.env.ESEWA_FORM_URL ||
  "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
const statusUrl = () =>
  process.env.ESEWA_STATUS_URL ||
  "https://rc.esewa.com.np/api/epay/transaction/status/";
const sign = (fields, names) =>
  createHmac("sha256", secret())
    .update(
      names
        .split(",")
        .map((n) => `${n}=${fields[n]}`)
        .join(","),
    )
    .digest("base64");

export function paymentFields(order, origin) {
  const f = {
    amount: String(order.total),
    tax_amount: "0",
    total_amount: String(order.total),
    transaction_uuid: order.id,
    product_code: productCode(),
    product_service_charge: "0",
    product_delivery_charge: "0",
    success_url: `${origin}/api/esewa/success`,
    failure_url: `${origin}/api/esewa/failure`,
    signed_field_names: "total_amount,transaction_uuid,product_code",
  };
  return { ...f, signature: sign(f, f.signed_field_names) };
}

// Returns the verified transaction_uuid, or null. Checks the callback signature, then asks eSewa directly.
export async function verifyPayment(data) {
  let d;
  try {
    d = JSON.parse(Buffer.from(String(data), "base64").toString("utf8"));
    const expected = Buffer.from(sign(d, d.signed_field_names));
    const got = Buffer.from(String(d.signature));
    if (expected.length !== got.length || !timingSafeEqual(expected, got))
      return null;
  } catch {
    return null;
  }
  if (d.status !== "COMPLETE" || d.product_code !== productCode()) return null;
  const q = new URLSearchParams({
    product_code: d.product_code,
    total_amount: d.total_amount.replaceAll(",", "").replace(/\.0+$/, ""),
    transaction_uuid: d.transaction_uuid,
  });
  const res = await fetch(`${statusUrl()}?${q}`, { cache: "no-store" });
  const s = res.ok && (await res.json());
  return s?.status === "COMPLETE"
    ? { id: d.transaction_uuid, ref: s.ref_id || d.transaction_code }
    : null;
}
