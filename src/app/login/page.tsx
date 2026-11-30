/** /login — phone OTP login. */
import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in with your mobile number to connect with other car buyers.",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Log in</h1>
        <p className="mt-1 text-sm text-slate-600">Use your mobile number. No password needed.</p>
        <div className="mt-6">
          {/* LoginForm reads ?next= via useSearchParams, which needs a Suspense boundary. */}
          <Suspense fallback={<Skeleton className="h-36 w-full" />}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
