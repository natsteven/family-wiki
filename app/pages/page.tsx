import Link from "next/link";
import { prisma } from "@/lib/db";

export default async function PagesListPage() {
  const pages = await prisma.page.findMany({
    orderBy: { updatedAt: "desc" },
    include: { author: { select: { name: true } } },
  });

  return (
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Pages</h1>
        <Link href="/pages/new">+ New page</Link>
      </div>
      <ul>
        {pages.map((page) => (
          <li key={page.id}>
            <Link href={`/pages/${page.slug}`}>{page.title}</Link>
            {" — by "}
            {page.author.name}
          </li>
        ))}
        {pages.length === 0 && <p>No pages yet.</p>}
      </ul>
    </main>
  );
}
