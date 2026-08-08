import { AlbumForm } from "../album-form";

export default function NewAlbumPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">New album</h1>
      <div className="mt-6">
        <AlbumForm mode="create" />
      </div>
    </main>
  );
}
