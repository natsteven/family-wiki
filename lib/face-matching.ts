import { prisma } from "@/lib/db";
import { euclideanDistance } from "@/lib/face-recognition";

// Standard threshold for this embedding model family (face-api.js's own
// FaceMatcher defaults to 0.6 Euclidean distance).
export const SUGGESTION_THRESHOLD = 0.6;
// Tighter than suggestion matching: clustering false-positives are cheap to
// fix via split, so we'd rather under-cluster than over-cluster.
export const CLUSTER_THRESHOLD = 0.5;

export function parseEmbedding(embedding: string): number[] {
  return JSON.parse(embedding) as number[];
}

export function serializeEmbedding(embedding: number[]): string {
  return JSON.stringify(embedding);
}

export interface PersonSuggestion {
  personId: string;
  personName: string;
  distance: number;
  confidence: number;
}

/**
 * Nearest-neighbor across every individually confirmed face example, not a
 * per-person centroid/average. Averaging a person's baby and adult
 * embeddings would produce a meaningless blended vector; nearest-neighbor
 * lets a new photo match any single close-enough confirmed example and
 * degrades gracefully to "no suggestion" rather than a wrong one.
 */
export async function suggestPerson(
  embedding: number[],
): Promise<PersonSuggestion | null> {
  const confirmedFaces = await prisma.detectedFace.findMany({
    where: { status: "CONFIRMED", personId: { not: null } },
    include: { person: true },
  });

  let best: PersonSuggestion | null = null;
  for (const face of confirmedFaces) {
    if (!face.person) continue;
    const distance = euclideanDistance(embedding, parseEmbedding(face.embedding));
    if (distance < SUGGESTION_THRESHOLD && (!best || distance < best.distance)) {
      best = {
        personId: face.person.id,
        personName: face.person.name,
        distance,
        confidence: 1 - distance / SUGGESTION_THRESHOLD,
      };
    }
  }
  return best;
}

function meanEmbedding(embeddings: number[][]): number[] {
  const length = embeddings[0].length;
  const sum = new Array(length).fill(0);
  for (const emb of embeddings) {
    for (let i = 0; i < length; i++) sum[i] += emb[i];
  }
  return sum.map((v) => v / embeddings.length);
}

/**
 * Assigns a new unconfirmed face to the nearest existing FaceCluster
 * (within threshold), or creates a new singleton cluster. Returns the
 * cluster id the face should be linked to.
 */
export async function assignToCluster(embedding: number[]): Promise<string> {
  const clusters = await prisma.faceCluster.findMany({
    where: { personId: null },
  });

  let bestClusterId: string | null = null;
  let bestDistance = Infinity;
  for (const cluster of clusters) {
    const distance = euclideanDistance(embedding, parseEmbedding(cluster.centroid));
    if (distance < CLUSTER_THRESHOLD && distance < bestDistance) {
      bestDistance = distance;
      bestClusterId = cluster.id;
    }
  }

  if (bestClusterId) {
    await recomputeClusterCentroid(bestClusterId, embedding);
    return bestClusterId;
  }

  const created = await prisma.faceCluster.create({
    data: { centroid: serializeEmbedding(embedding) },
  });
  return created.id;
}

async function recomputeClusterCentroid(
  clusterId: string,
  newEmbedding: number[],
): Promise<void> {
  const members = await prisma.detectedFace.findMany({
    where: { clusterId },
    select: { embedding: true },
  });
  const embeddings = [...members.map((m) => parseEmbedding(m.embedding)), newEmbedding];
  const centroid = meanEmbedding(embeddings);
  await prisma.faceCluster.update({
    where: { id: clusterId },
    data: { centroid: serializeEmbedding(centroid) },
  });
}

/**
 * Recomputes a cluster's centroid from its current member faces (used after
 * a face is removed/split out of a cluster). Deletes the cluster if it has
 * no members left.
 */
export async function refreshClusterCentroid(clusterId: string): Promise<void> {
  const members = await prisma.detectedFace.findMany({
    where: { clusterId },
    select: { embedding: true },
  });

  if (members.length === 0) {
    await prisma.faceCluster.delete({ where: { id: clusterId } }).catch(() => {
      // already deleted (e.g. concurrent cleanup) — ignore
    });
    return;
  }

  const centroid = meanEmbedding(members.map((m) => parseEmbedding(m.embedding)));
  await prisma.faceCluster.update({
    where: { id: clusterId },
    data: { centroid: serializeEmbedding(centroid) },
  });
}
