import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth/session";
import { ROLE_HOME_PATHS } from "@/lib/constants/navigation";

async function RootRedirector(): Promise<React.ReactNode> {
  const session = await getAuthSession();

  if (session.status === "authenticated") {
    redirect(ROLE_HOME_PATHS[session.user.role]);
  }

  if (session.status === "inactive") {
    redirect("/login?reason=inactive");
  }

  if (session.status === "misconfigured") {
    redirect("/login?reason=config_error");
  }

  redirect("/login");
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-text-secondary">
          Memeriksa sesi pengguna...
        </div>
      }
    >
      <RootRedirector />
    </Suspense>
  );
}
