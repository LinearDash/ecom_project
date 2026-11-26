import { redirect } from "next/navigation";
import { getStore } from "@/lib/db";
import { verifyPayment } from "@/lib/esewa";
export async function GET(request) {
  const paid = await verifyPayment(
    new URL(request.url).searchParams.get("data"),
  );
  if (!paid) redirect("/orders?payment=failed");
  await getStore().markPaid(paid.id, paid.ref);
  redirect(`/orders?payment=success&order=${paid.id}`);
}
