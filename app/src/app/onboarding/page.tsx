import OnboardingRules from "./onboarding-rules";
import TryDemoButton from "./try-demo-button";
import OnboardingForm from "./onboarding-form";

export const metadata = { title: "Welcome — TumpangParcel" };

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-6 py-10">
      <OnboardingRules>
        <div>
          <h1 className="text-2xl font-bold">Welcome</h1>
          <p className="mt-1 text-gray-600">
            Tell us who you are so blockmates know who to tumpang with.
          </p>
        </div>
        <OnboardingForm />
      </OnboardingRules>
      <TryDemoButton />
      <p className="text-center text-sm">
        Already have an account?{" "}
        <a href="/login" className="font-semibold text-teal-700 underline">
          Log in
        </a>
      </p>
    </main>
  );
}
