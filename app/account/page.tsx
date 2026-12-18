import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PasswordForm } from "./password-form";
import { SignOutButton } from "./sign-out-button";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/account");

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-10 sm:px-0">
      <h1 className="text-2xl font-bold tracking-tight">Your account</h1>
      <p className="mt-2 text-sm text-muted">
        Signed in as {session.user.name} ({session.user.email})
      </p>
      <h2 className="mt-8 text-lg font-semibold">Change password</h2>
      <div className="mt-4">
        <PasswordForm />
      </div>
      <div className="mt-10 border-t border-border pt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
