import "@tensorflow/tfjs-node";
import * as faceapi from "@vladmandic/face-api";
import { Canvas, Image, ImageData, loadImage } from "canvas";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { MEDIA_DIR } from "@/lib/storage";

// face-api.js expects a browser DOM; polyfill the pieces it needs to run in Node.
faceapi.env.monkeyPatch({
  Canvas: Canvas as unknown as typeof HTMLCanvasElement,
  Image: Image as unknown as typeof HTMLImageElement,
  ImageData: ImageData as unknown as typeof globalThis.ImageData,
});

const MODEL_DIR = path.join(process.cwd(), "models", "face-api");

let modelsLoaded: Promise<void> | null = null;

function ensureModelsLoaded(): Promise<void> {
  if (!modelsLoaded) {
    modelsLoaded = Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromDisk(MODEL_DIR),
      faceapi.nets.faceLandmark68Net.loadFromDisk(MODEL_DIR),
      faceapi.nets.faceRecognitionNet.loadFromDisk(MODEL_DIR),
    ]).then(() => undefined);
  }
  return modelsLoaded;
}

export interface DetectedFaceResult {
  box: { x: number; y: number; width: number; height: number };
  score: number;
  embedding: number[];
}

export async function detectFaces(
  imageBuffer: Buffer,
): Promise<DetectedFaceResult[]> {
  await ensureModelsLoaded();
  const img = await loadImage(imageBuffer);
  const results = await faceapi
    .detectAllFaces(img as unknown as faceapi.TNetInput)
    .withFaceLandmarks()
    .withFaceDescriptors();

  return results.map((r) => ({
    box: {
      x: r.detection.box.x,
      y: r.detection.box.y,
      width: r.detection.box.width,
      height: r.detection.box.height,
    },
    score: r.detection.score,
    embedding: Array.from(r.descriptor),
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

  // Normalize EXIF rotation up front. face-api's box coordinates come from
  // canvas's loadImage(), which auto-rotates per EXIF and reports the
  // *displayed* (rotated) dimensions. sharp's metadata() always reports the
  // raw pre-rotation size regardless of a queued .rotate() -- only the
  // actual pixel output is rotated -- so the displayed size has to be
  // derived by swapping width/height for the four 90°-rotated EXIF
  // orientations (5-8). Getting this wrong extracts against the wrong
  // frame and throws "bad extract area" for portrait photos.
  const metadata = await sharp(imageBuffer).metadata();
  const swapDimensions = (metadata.orientation ?? 1) >= 5;
  const imgWidth =
    (swapDimensions ? metadata.height : metadata.width) ?? box.x + box.width;
  const imgHeight =
    (swapDimensions ? metadata.width : metadata.height) ?? box.y + box.height;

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
