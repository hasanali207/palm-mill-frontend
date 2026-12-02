import { redirect } from "next/navigation";

// SALES_REPRESENTATIVE has no overview dashboard — send them to their main page.
export default function Page() {
  redirect("/sales/orders");
}
