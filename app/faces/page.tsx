import { mediaWhere, requireViewer } from "@/lib/access";
import { prisma } from "@/lib/db";
import { FaceClusterCard } from "@/app/faces/face-cluster-card";
import { FaceReviewCard } from "@/app/face-review-card";

export default async function FacesPage() {
  const faces = await prisma.detectedFace.findMany({
    where: { status: "PENDING", media: { is: mediaWhere(await requireViewer()) } },
    orderBy: { createdAt: "asc" },
  });

  const clusters = new Map<string, typeof faces>();
  const unclustered: typeof faces = [];

  for (const face of faces) {
    if (face.clusterId) {
      const members = clusters.get(face.clusterId) ?? [];
      members.push(face);
      clusters.set(face.clusterId, members);
    } else {
      unclustered.push(face);
    }
  }

  const clusterEntries = Array.from(clusters.entries());
  const allClusterIds = clusterEntries.map(([id]) => id);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Unidentified faces</h1>
      <p className="mt-1 text-sm text-muted">
        Review faces the system detected but couldn&apos;t confidently match.
      </p>

      {clusterEntries.length === 0 && unclustered.length === 0 && (
        <p className="mt-6 text-sm text-muted">
          No unidentified faces right now.
        </p>
      )}

      {clusterEntries.length > 0 && (
        <div className="mt-6 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-muted">Grouped faces</h2>
          {clusterEntries.map(([clusterId, members]) => (
            <FaceClusterCard
              key={clusterId}
              clusterId={clusterId}
              faces={members.map((f) => ({ id: f.id, thumbnailPath: f.thumbnailPath }))}
              otherClusterIds={allClusterIds.filter((id) => id !== clusterId)}
            />
          ))}
        </div>
      )}

      {unclustered.length > 0 && (
        <div className="mt-8 flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-muted">Individual faces</h2>
          {unclustered.map((face) => (
            <FaceReviewCard
              key={face.id}
              face={{ id: face.id, thumbnailPath: face.thumbnailPath, suggestion: null }}
            />
          ))}
        </div>
      )}
    </main>
  );
}
