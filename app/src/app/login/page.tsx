import Link from "next/link";
import LoginForm from "./login-form";

export const metadata = { title: "Log in — TumpangParcel" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-6 py-10">
      <Link href="/onboarding" className="text-sm text-swoosh underline">
        ← Back
      </Link>
      <div>
        <h1 className="font-brand text-2xl tracking-tight">Log in</h1>
        <p className="mt-1 text-gray-600">
          Welcome back! Log in to see your parcels.
        </p>
      </div>
      <LoginForm />
    </main>
  );
}
