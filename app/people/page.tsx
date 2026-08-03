import Link from "next/link";
import { FamilyTree } from "./tree";
import { buttonClass } from "@/lib/ui";

export default function PeoplePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Family Tree</h1>
        <Link href="/people/new" className={buttonClass}>
          + Add person
        </Link>
      </div>
      <div className="mt-6 rounded-lg border border-border bg-card p-4">
        <FamilyTree />
      </div>
    </main>
  );
}
