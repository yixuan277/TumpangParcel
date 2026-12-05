import Link from "next/link";
import ForgotPasswordForm from "./forgot-password-form";

export const metadata = { title: "Forgot password — TumpangParcel" };

export default function ForgotPasswordPage() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-4 py-10">
      <Link href="/login" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Forgot password</h1>
      <p className="text-sm text-gray-600">
        We&apos;ll email you a code to set a new password.
      </p>
      <ForgotPasswordForm />
    </main>
  );
}
