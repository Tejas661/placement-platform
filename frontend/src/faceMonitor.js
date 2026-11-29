// Counts faces in the camera picture. The model files are in /public/models, so
// nothing is downloaded from the internet and no video ever leaves the browser.
let loading = null;

export function loadDetector() {
  if (!loading) {
    loading = (async () => {
      // Vite answers a missing file with an HTML page, so check that we really got JSON
      const check = await fetch("/models/ssd_mobilenetv1_model-weights_manifest.json");
      if (!check.ok || !(check.headers.get("content-type") || "").includes("json")) {
        throw new Error("model files not found in /models");
      }
      const faceapi = await import("@vladmandic/face-api");
      try {
        await faceapi.tf.setBackend("webgl");
      } catch {
        await faceapi.tf.setBackend("cpu");
      }
      await faceapi.tf.ready();
      await faceapi.nets.ssdMobilenetv1.loadFromUri("/models");
      return faceapi;
    })().catch((err) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

export async function countFaces(video) {
  const faceapi = await loadDetector();
  const found = await faceapi.detectAllFaces(
    video,
    new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 })
  );
  return found.length;
}

export const NO_FACE_CHECKS = 5; // about 5 seconds without a face
export const MULTI_FACE_CHECKS = 3; // about 3 seconds with 2 or more faces
const CLEAR_CHECKS = 2; // one face again for about 2 seconds

/**
 * Turns the face counts (one per second) into violations. Short blips are ignored,
 * and each problem is reported once until the picture is normal again.
 * push(count) returns { problem, fired }.
 */
export function createWatcher() {
  let none = 0;
  let many = 0;
  let one = 0;
  let problem = null;

  return (count) => {
    none = count === 0 ? none + 1 : 0;
    many = count >= 2 ? many + 1 : 0;
    one = count === 1 ? one + 1 : 0;

    let next = problem;
    if (many >= MULTI_FACE_CHECKS) next = "multiple_faces";
    else if (none >= NO_FACE_CHECKS) next = "no_face";
    else if (problem && one >= CLEAR_CHECKS) next = null;

    const fired = next && next !== problem ? next : null;
    problem = next;
    return { problem, fired };
  };
}
