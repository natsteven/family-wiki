// Child process that runs face detection, started on demand by
// lib/face-recognition.ts. TensorFlow and the face models take ~270 MB that
// is never given back once loaded, so they live here instead of in the web
// server, and this process is stopped after it has been idle for a while.
//
// Plain JavaScript on purpose: it is run with `node` directly, not through
// Next.js or tsx.
//
// Protocol (IPC, "advanced" serialization so Buffers pass through):
//   parent -> { id, image: Buffer }   an already-downscaled, upright JPEG
//   child  -> { id, faces } | { id, error }
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
require("@tensorflow/tfjs-node");
const faceapi = require("@vladmandic/face-api");
const { Canvas, Image, ImageData, loadImage } = require("canvas");

// face-api expects a browser DOM; polyfill the pieces it needs.
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

const MODEL_DIR = path.join(process.cwd(), "models", "face-api");
const modelsLoaded = Promise.all([
  faceapi.nets.ssdMobilenetv1.loadFromDisk(MODEL_DIR),
  faceapi.nets.faceLandmark68Net.loadFromDisk(MODEL_DIR),
  faceapi.nets.faceRecognitionNet.loadFromDisk(MODEL_DIR),
]);

async function detect(image) {
  await modelsLoaded;
  const img = await loadImage(image);
  const results = await faceapi
    .detectAllFaces(img)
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

// One image at a time: running several at once only multiplies the peak.
let queue = Promise.resolve();

process.on("message", (msg) => {
  queue = queue.then(async () => {
    try {
      const faces = await detect(Buffer.from(msg.image));
      process.send({ id: msg.id, faces });
    } catch (err) {
      process.send({ id: msg.id, error: String(err?.stack ?? err) });
    }
  });
});

// Exit with the parent.
process.on("disconnect", () => process.exit(0));
