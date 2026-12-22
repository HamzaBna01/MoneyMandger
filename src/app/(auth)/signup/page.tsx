import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/auth-users";
import { signupAction } from "../actions";

export default function SignupPage() {
  return <AuthForm mode="signup" action={signupAction} googleEnabled={googleEnabled} />;
}
