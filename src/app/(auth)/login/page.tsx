import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/auth-users";
import { loginAction } from "../actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const { error, reset } = await searchParams;
  return (
    <AuthForm mode="login" action={loginAction} googleEnabled={googleEnabled}
      googleError={error === "LinkGoogle" ? "link" : error ? "error" : undefined}
      resetSuccess={reset === "success"} />
  );
}
