import { fork, type ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { MEDIA_DIR } from "@/lib/storage";

// Detection runs in a child process (lib/face-worker.mjs) so TensorFlow's
// ~270 MB never sits in the web server; the child exits once idle.
const WORKER_PATH = path.join(process.cwd(), "lib", "face-worker.mjs");
const WORKER_IDLE_MS = 60_000;
const DETECT_TIMEOUT_MS = 120_000;

// The detector scales every image to 512x512 internally, so giving it a
// 24-megapixel original only costs memory (~590 MB per photo vs ~260 MB at
// this size) without finding more faces. Boxes are scaled back afterwards.
const DETECT_MAX_DIMENSION = 1600;

export interface DetectedFaceResult {
  box: { x: number; y: number; width: number; height: number };
  score: number;
  embedding: number[];
}

type WorkerReply = { id: number; faces?: DetectedFaceResult[]; error?: string };

let worker: ChildProcess | null = null;
let idleTimer: NodeJS.Timeout | null = null;
let nextId = 1;
const pending = new Map<
  number,
  { resolve: (f: DetectedFaceResult[]) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }
>();

function getWorker(): ChildProcess {
  if (worker) return worker;
  // Run from disk as-is: the worker is plain JS that must not be bundled.
  const child = fork(/* turbopackIgnore: true */ WORKER_PATH, [], {
    serialization: "advanced",
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  });
  child.on("message", (msg: WorkerReply) => {
    const job = pending.get(msg.id);
    if (!job) return;
    pending.delete(msg.id);
    clearTimeout(job.timer);
    if (msg.error) job.reject(new Error(`Face detection failed: ${msg.error}`));
    else job.resolve(msg.faces ?? []);
    scheduleIdleExit();
  });
  child.on("exit", (code, signal) => {
    if (worker === child) worker = null;
    for (const [id, job] of pending) {
      clearTimeout(job.timer);
      job.reject(new Error(`Face detection worker exited (${signal ?? code})`));
      pending.delete(id);
    }
  });
  worker = child;
  return child;
}

function scheduleIdleExit() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  if (pending.size > 0) return;
  idleTimer = setTimeout(() => {
    if (pending.size === 0 && worker) {
      worker.disconnect();
      worker = null;
    }
  }, WORKER_IDLE_MS);
  // Don't keep scripts (the backfill) alive just for the idle timer.
  idleTimer.unref();
}

function runInWorker(image: Buffer): Promise<DetectedFaceResult[]> {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  const child = getWorker();
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Face detection timed out"));
      child.kill();
    }, DETECT_TIMEOUT_MS);
    pending.set(id, { resolve, reject, timer });
    child.send({ id, image });
  });
}

/** Width/height as displayed, i.e. after EXIF rotation. */
export async function displayedSize(imageBuffer: Buffer) {
  const metadata = await sharp(imageBuffer).metadata();
  const swap = (metadata.orientation ?? 1) >= 5;
  return {
    width: (swap ? metadata.height : metadata.width) ?? 0,
    height: (swap ? metadata.width : metadata.height) ?? 0,
  };
}

/**
 * Finds faces in a photo. Boxes are in the coordinates of the original
 * image as displayed (EXIF rotation applied), which is what saveFaceCrop
 * expects.
 */
export async function detectFaces(
  imageBuffer: Buffer,
): Promise<DetectedFaceResult[]> {
  const original = await displayedSize(imageBuffer);
  const { data, info } = await sharp(imageBuffer)
    .rotate()
    .resize(DETECT_MAX_DIMENSION, DETECT_MAX_DIMENSION, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });

  const scale = original.width > 0 ? original.width / info.width : 1;
  const faces = await runInWorker(data);
  return faces.map((f) => ({
    ...f,
    box: {
      x: f.box.x * scale,
      y: f.box.y * scale,
      width: f.box.width * scale,
      height: f.box.height * scale,
    },
  }));
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

const FACE_CROP_PADDING_RATIO = 0.25;
const FACE_CROP_SIZE = 120;

export async function saveFaceCrop(
  imageBuffer: Buffer,
  box: { x: number; y: number; width: number; height: number },
  faceId: string,
): Promise<string> {
  await mkdir(MEDIA_DIR, { recursive: true });

  // Boxes are in displayed (EXIF-rotated) coordinates. sharp's metadata()
  // reports the raw pre-rotation size even with .rotate() queued, so
  // displayedSize() swaps width/height for the 90°-rotated orientations
  // (5-8). Getting this wrong extracts against the wrong frame and throws
  // "bad extract area" for portrait photos.
  const displayed = await displayedSize(imageBuffer);
  const imgWidth = displayed.width || box.x + box.width;
  const imgHeight = displayed.height || box.y + box.height;

  const padX = box.width * FACE_CROP_PADDING_RATIO;
  const padY = box.height * FACE_CROP_PADDING_RATIO;

  const left = Math.max(0, Math.round(box.x - padX));
  const top = Math.max(0, Math.round(box.y - padY));
  const right = Math.min(imgWidth, Math.round(box.x + box.width + padX));
  const bottom = Math.min(imgHeight, Math.round(box.y + box.height + padY));

  const filename = `${faceId}.face.webp`;
  const fullPath = path.join(MEDIA_DIR, filename);

  await sharp(imageBuffer)
    .rotate()
    .extract({
      left,
      top,
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top),
    })
    .resize(FACE_CROP_SIZE, FACE_CROP_SIZE, { fit: "cover" })
    .webp({ quality: 80 })
    .toFile(fullPath);

  return filename;
}
