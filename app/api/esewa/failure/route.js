import { redirect } from "next/navigation";
export const GET = () => redirect("/orders?payment=failed");
