import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAccount, getSessionHash } from "@/lib/auth";
import { getStore } from "@/lib/db";
import { formUrl, paymentFields } from "@/lib/esewa";
import EsewaRedirect from "@/components/esewa-redirect";
export const metadata = { title: "Pay with eSewa" };
export default async function Pay({ params }) {
  const { user } = await getAccount();
  if (!user) redirect("/login?next=/orders");
  const { id } = await params;
  const order = (await getStore().orders(await getSessionHash(), true)).find(
    (o) => o.id === id,
  );
  if (!order) notFound();
  if (order.status !== "pending" || order.payment_status === "paid")
    redirect("/orders");
  const h = await headers();
  const origin =
    process.env.SITE_URL ||
    `${h.get("x-forwarded-proto") || "http"}://${h.get("host")}`;
  return (
    <div className="container page-space narrow">
      <p className="eyebrow">SECURE PAYMENT</p>
      <h1 className="page-title">Pay with eSewa.</h1>
      <EsewaRedirect action={formUrl()} fields={paymentFields(order, origin)} />
    </div>
  );
}
