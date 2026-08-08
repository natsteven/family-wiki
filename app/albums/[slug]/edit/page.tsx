import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { AlbumForm } from "../../album-form";

export default async function EditAlbumPage(
  props: PageProps<"/albums/[slug]/edit">,
) {
  const { slug } = await props.params;
  const album = await prisma.album.findUnique({ where: { slug } });

  if (!album) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">Edit album</h1>
      <div className="mt-6">
        <AlbumForm
          mode="edit"
          slug={album.slug}
          initialTitle={album.title}
          initialDescription={album.description ?? ""}
        />
      </div>
    </main>
  );
}
