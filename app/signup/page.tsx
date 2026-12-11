import { redirect } from "next/navigation";
import SignupForm from "@/components/SignupForm";
import { DEMO_MODE } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  if (DEMO_MODE) redirect("/");
  return <SignupForm />;
}
