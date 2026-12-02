import { redirect } from "next/navigation";

// MACHINE_OPERATOR has no overview page — send them to their main page.
export default function Page() {
  redirect("/operator/batches");
}
