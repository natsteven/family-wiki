import { notFound, redirect } from "next/navigation";
import { pageWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { PageForm } from "../../page-form";

export default async function EditPagePage(
  props: PageProps<"/pages/[slug]/edit">,
) {
  const { slug } = await props.params;
  const page = await prisma.page.findFirst({
    where: { AND: [{ slug }, pageWhere(await requireViewer())] },
    include: { person: true },
  });

  if (!page) {
    notFound();
  }

  if (page.person) {
    redirect(`/people/${page.person.slug}/edit`);
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Edit page</h1>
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
