import { notFound } from "next/navigation";
import { findVisibleAlbum, requireViewer } from "@/lib/access";
import { AlbumForm } from "../../album-form";

export default async function EditAlbumPage(
  props: PageProps<"/albums/[slug]/edit">,
) {
  const { slug } = await props.params;
  const album = await findVisibleAlbum(await requireViewer(), slug);

  if (!album) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Edit album</h1>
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
