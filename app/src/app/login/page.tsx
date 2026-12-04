import Link from "next/link";
import LoginForm from "./login-form";
import { LogoFull } from "@/components/logo";

export const metadata = { title: "Log in — TumpangParcel" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-6 py-10">
      <Link href="/onboarding" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <div className="flex justify-center">
        <LogoFull height={64} />
      </div>
      <div>
        <h1 className="text-2xl font-bold">Log in</h1>
        <p className="mt-1 text-gray-600">
          Welcome back! Log in to see your parcels.
        </p>
      </div>
      <LoginForm />
    </main>
  );
}
