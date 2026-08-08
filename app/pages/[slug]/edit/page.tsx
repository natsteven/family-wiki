import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageForm } from "../../page-form";

export default async function EditPagePage(
  props: PageProps<"/pages/[slug]/edit">,
) {
  const { slug } = await props.params;
  const page = await prisma.page.findUnique({
    where: { slug },
    include: { person: true },
  });

  if (!page) {
    notFound();
  }

  if (page.person) {
    redirect(`/people/${page.person.slug}/edit`);
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">Edit page</h1>
      <div className="mt-6">
        <PageForm
          mode="edit"
          slug={page.slug}
          initialTitle={page.title}
          initialBody={page.bodyMarkdown}
        />
      </div>
    </main>
  );
}
