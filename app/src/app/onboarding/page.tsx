import OnboardingForm from "./onboarding-form";

export const metadata = { title: "Welcome — TumpangParcel" };

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-6 py-10">
      <div>
        <h1 className="text-2xl font-bold">Welcome 👋</h1>
        <p className="mt-1 text-gray-600">
          Tell us who you are so blockmates know who to tumpang with.
        </p>
      </div>
      <OnboardingForm />
    </main>
  );
}
