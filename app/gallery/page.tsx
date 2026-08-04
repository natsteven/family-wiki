import Link from "next/link";
import { prisma } from "@/lib/db";
import { buttonClass } from "@/lib/ui";
import { PersonTagPicker } from "@/app/person-tag-picker";

export default async function GalleryPage() {
  const media = await prisma.media.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      uploader: { select: { name: true } },
      tags: { include: { person: true } },
    },
  });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Gallery</h1>
        <Link href="/media/upload" className={buttonClass}>
          + Upload
        </Link>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {media.map((item) => (
          <div
            key={item.id}
            className="overflow-hidden rounded-lg border border-border bg-card"
          >
            {item.kind === "PHOTO" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/media/${item.id}/thumbnail`}
                alt={item.filename}
                className="h-40 w-full object-cover"
              />
            ) : (
              <div className="flex h-40 w-full items-center justify-center bg-background text-sm text-muted">
                Video
              </div>
            )}
            <div className="p-2">
              <div className="truncate text-xs text-muted">{item.filename}</div>
              {item.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {item.tags.map((tag) => (
                    <Link
                      key={tag.id}
                      href={`/people/${tag.person.slug}`}
                      className="rounded-full bg-background px-2 py-0.5 text-[11px] text-muted hover:text-accent"
                    >
                      {tag.person.name}
                    </Link>
                  ))}
                </div>
              )}
              <div className="mt-2">
                <PersonTagPicker
                  tagEndpoint={`/api/media/${item.id}/tags`}
                  excludeIds={item.tags.map((t) => t.personId)}
                />
              </div>
              <a
                href={`/api/media/${item.id}/download`}
                className="mt-2 block text-xs text-accent hover:underline"
              >
                Download
              </a>
            </div>
          </div>
        ))}
        {media.length === 0 && (
          <p className="col-span-full text-sm text-muted">
            No media uploaded yet.
          </p>
        )}
      </div>
    </main>
  );
}
