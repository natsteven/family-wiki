import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageForm } from "../../page-form";

export default async function EditPagePage(
  props: PageProps<"/pages/[slug]/edit">,
) {
  const { slug } = await props.params;
  const page = await prisma.page.findUnique({ where: { slug } });

  if (!page) {
    notFound();
  }

  return (
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <h1>Edit page</h1>
      <PageForm
        mode="edit"
        slug={page.slug}
        initialTitle={page.title}
        initialBody={page.bodyMarkdown}
      />
    </main>
  );
}
