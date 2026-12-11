import LoginForm from "@/components/LoginForm";
import { DEMO_MODE } from "@/lib/constants";
import { countRealUsers } from "@/lib/data/users";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const needsSetup = !DEMO_MODE && (await countRealUsers()) === 0;
  return <LoginForm needsSetup={needsSetup} />;
}
