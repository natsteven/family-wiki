import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { prisma } from "@/lib/db";

export default async function PageViewPage(
  props: PageProps<"/pages/[slug]">,
) {
  const { slug } = await props.params;
  const page = await prisma.page.findUnique({
    where: { slug },
    include: { author: { select: { name: true } } },
  });

  if (!page) {
    notFound();
  }

  return (
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>{page.title}</h1>
        <Link href={`/pages/${page.slug}/edit`}>Edit</Link>
      </div>
      <p style={{ color: "#666" }}>
        By {page.author.name} — updated {page.updatedAt.toLocaleDateString()}
      </p>
      <article>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {page.bodyMarkdown}
        </ReactMarkdown>
      </article>
    </main>
  );
}
