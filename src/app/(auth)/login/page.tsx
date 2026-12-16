import { Suspense } from "react";
import { LoginFormClient } from "@/features/auth/LoginFormClient";
import { CardSkeleton } from "@/components/ui";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
          <div className="w-full max-w-md">
            <CardSkeleton />
          </div>
        </div>
      }
    >
      <LoginFormClient />
    </Suspense>
  );
}
