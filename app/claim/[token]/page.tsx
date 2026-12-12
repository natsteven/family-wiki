import { findUsableToken, isPlaceholderEmail } from "@/lib/account-tokens";
import { ClaimForm } from "./claim-form";

// Public page (see proxy.ts): landing page for an invite or reset link.
export default async function ClaimPage(props: PageProps<"/claim/[token]">) {
  const { token } = await props.params;
  const record = await findUsableToken(token);

  if (!record) {
    return (
      <main className="mx-auto w-full max-w-sm px-4 py-16 sm:px-0">
        <h1 className="text-2xl font-bold tracking-tight">Link not valid</h1>
        <p className="mt-4 text-sm text-muted">
          This link has expired or has already been used. Ask for a new one.
        </p>
      </main>
    );
  }

  const isInvite = record.kind === "INVITE";

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16 sm:px-0">
      <h1 className="text-2xl font-bold tracking-tight">
        {isInvite ? `Welcome, ${record.user.name}` : "Set a new password"}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {isInvite
          ? "Choose the email and password you'll use to sign in to the family wiki."
          : `For ${record.user.email}.`}
      </p>
      <div className="mt-6">
        <ClaimForm
          token={token}
          isInvite={isInvite}
          initialEmail={
            isInvite && !isPlaceholderEmail(record.user.email) ? record.user.email : ""
          }
        />
      </div>
    </main>
  );
}
