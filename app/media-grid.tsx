import Link from "next/link";

export interface MediaGridItem {
  id: string;
  filename: string;
  kind: "PHOTO" | "VIDEO";
  taggedPeople?: { id: string; slug: string; name: string }[];
}

export function MediaGrid({ items }: { items: MediaGridItem[] }) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">No photos yet.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item) => (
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
            {item.taggedPeople && item.taggedPeople.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {item.taggedPeople.map((p) => (
                  <Link
                    key={p.id}
                    href={`/people/${p.slug}`}
                    className="rounded-full bg-background px-2 py-0.5 text-[11px] text-muted hover:text-accent"
                  >
                    {p.name}
                  </Link>
                ))}
              </div>
            )}
            <a
              href={`/api/media/${item.id}/download`}
              className="mt-1 block text-xs text-accent hover:underline"
            >
              Download
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}
