/**
 * Google Business Profile media rules and the browser-side preparation of a file before it goes to Google.
 *
 * Google's own limits: photos JPG/PNG 10 KB-5 MB, at least 250 px; videos up to 30 seconds and 75 MB, at least 720p.
 * Media360 accepts photos up to 10 MB and shrinks them below 5 MB before upload, and videos up to 40 MB.
 */
export const GBP_MEDIA = {
  photoInputMaxBytes: 10 * 1024 * 1024,
  photoGoogleMaxBytes: 5 * 1024 * 1024,
  photoMinBytes: 10 * 1024,
  photoMinPx: 250,
  videoMaxBytes: 40 * 1024 * 1024,
  videoMaxSeconds: 30,
  videoMinHeight: 720,
  photoTypes: ["image/jpeg", "image/png", "image/webp"],
  videoTypes: ["video/mp4", "video/quicktime"],
  maxFilesPerBatch: 10,
} as const;

export type GbpMediaKind = "PHOTO" | "VIDEO";

export interface PreparedMedia {
  file: File;
  kind: GbpMediaKind;
  width: number;
  height: number;
  /** Seconds, for videos. */
  duration: number | null;
  /** True when the photo was shrunk to fit Google's 5 MB limit. */
  compressed: boolean;
  originalBytes: number;
}

/** The Client media library's largest accepted side. */
const MAX_SIDE_PX = 4096;

const mb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;

export function kindOf(file: File): GbpMediaKind | null {
  if ((GBP_MEDIA.photoTypes as readonly string[]).includes(file.type)) return "PHOTO";
  if ((GBP_MEDIA.videoTypes as readonly string[]).includes(file.type)) return "VIDEO";
  return null;
}

/** A quick size/type check before anything is read. Returns the problem in plain words, or null. */
export function precheck(file: File): string | null {
  const kind = kindOf(file);
  if (!kind) return "Use a JPG, PNG or WebP photo, or an MP4/MOV video.";
  if (kind === "PHOTO") {
    if (file.size > GBP_MEDIA.photoInputMaxBytes) return `Photos can be up to ${mb(GBP_MEDIA.photoInputMaxBytes)} (this one is ${mb(file.size)}).`;
    if (file.size < GBP_MEDIA.photoMinBytes) return "This photo is too small (Google needs at least 10 KB).";
  } else if (file.size > GBP_MEDIA.videoMaxBytes) {
    return `Videos can be up to ${mb(GBP_MEDIA.videoMaxBytes)} (this one is ${mb(file.size)}).`;
  }
  return null;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This photo could not be read.")); };
    image.src = url;
  });
}

function videoMeta(file: File): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve({ width: video.videoWidth, height: video.videoHeight, duration: video.duration }); };
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This video could not be read.")); };
    video.src = url;
  });
}

/**
 * Re-encodes a photo as JPEG until it is under Google's 5 MB, first lowering quality, then the size (never below
 * 1600 px on the long side). Small enough photos are returned untouched.
 */
export async function shrinkPhoto(file: File, image: HTMLImageElement, targetBytes: number = GBP_MEDIA.photoGoogleMaxBytes): Promise<File> {
  // The media library also refuses photos above 4096 px on a side, so those are resized even when small in bytes.
  if (file.size <= targetBytes && Math.max(image.naturalWidth, image.naturalHeight) <= MAX_SIDE_PX) return file;
  let longSide = Math.min(Math.max(image.naturalWidth, image.naturalHeight), MAX_SIDE_PX);
  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = longSide / Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#ffffff"; // PNG transparency becomes white in JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.9, 0.82, 0.74]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= targetBytes) return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" });
    }
    if (longSide <= 1600) break;
    longSide = Math.max(1600, Math.round(longSide * 0.8));
  }
  throw new Error(`This photo could not be made smaller than ${mb(targetBytes)}. Try a smaller photo.`);
}

/** Reads, checks and (for photos) shrinks a file so Google will accept it. Throws an Error with a plain message. */
export async function prepareForGoogle(file: File): Promise<PreparedMedia> {
  const problem = precheck(file);
  if (problem) throw new Error(problem);
  if (kindOf(file) === "VIDEO") {
    const meta = await videoMeta(file);
    if (meta.duration > GBP_MEDIA.videoMaxSeconds + 0.5) throw new Error(`Google accepts videos up to ${GBP_MEDIA.videoMaxSeconds} seconds (this one is ${Math.round(meta.duration)} s).`);
    if (Math.min(meta.width, meta.height) < GBP_MEDIA.videoMinHeight) throw new Error(`Google needs 720p or better (this video is ${meta.width} x ${meta.height}).`);
    return { file, kind: "VIDEO", width: meta.width, height: meta.height, duration: meta.duration, compressed: false, originalBytes: file.size };
  }
  const image = await loadImage(file);
  if (Math.min(image.naturalWidth, image.naturalHeight) < GBP_MEDIA.photoMinPx) throw new Error(`Google needs at least ${GBP_MEDIA.photoMinPx} px on the shortest side (this photo is ${image.naturalWidth} x ${image.naturalHeight}).`);
  const ready = await shrinkPhoto(file, image);
  const finalImage = ready === file ? image : await loadImage(ready);
  return { file: ready, kind: "PHOTO", width: finalImage.naturalWidth, height: finalImage.naturalHeight, duration: null, compressed: ready !== file, originalBytes: file.size };
}
