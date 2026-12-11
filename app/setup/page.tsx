import { redirect } from "next/navigation";
import SetupForm from "@/components/SetupForm";
import { DEMO_MODE } from "@/lib/constants";
import { countRealUsers } from "@/lib/data/users";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (DEMO_MODE || (await countRealUsers()) > 0) {
    redirect("/login");
  }
  return <SetupForm />;
}
