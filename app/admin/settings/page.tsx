import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SETTING_FEATURED_PERSON, getSetting } from "@/lib/settings";
import { AdminTabs } from "../admin-tabs";
import { FeaturedPersonForm } from "./featured-person-form";

export default async function AdminSettingsPage() {
  if (!(await getAdminSession())) notFound();

  const [featuredId, people] = await Promise.all([
    getSetting(SETTING_FEATURED_PERSON),
    prisma.person.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <AdminTabs current="/admin/settings" />
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <section className="mt-6 max-w-md">
        <h2 className="text-lg font-semibold">Example page in the welcome tour</h2>
        <p className="mt-1 text-sm text-muted">
          New members see this page as an example of a filled-in page. Pick
          &ldquo;None&rdquo; to skip that screen.
        </p>
        <div className="mt-3">
          <FeaturedPersonForm people={people} initial={featuredId ?? ""} />
        </div>
      </section>
    </main>
  );
}
