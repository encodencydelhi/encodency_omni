"use client";
import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus } from "lucide-react";
import { Button, Card, Notice, x } from "@/features/admin/x/components/ui";
const FORMATS = [
  { id: "square", label: "Square", width: 1080, height: 1080 },
  { id: "portrait", label: "Portrait", width: 1080, height: 1350 },
  { id: "story", label: "Story", width: 1080, height: 1920 },
  { id: "landscape", label: "Landscape", width: 1200, height: 630 },
] as const;
type Format = (typeof FORMATS)[number];
async function decode(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Choose a PNG, JPEG or WebP image up to 10 MB.");
  const image = await createImageBitmap(file);
  if (image.width * image.height > 20000000) {
    image.close();
    throw new Error("Choose an image under 20 megapixels.");
  }
  return image;
}
function draw(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  logo: ImageBitmap | null,
  color: string,
  title: string,
  format: Format,
) {
  canvas.width = format.width;
  canvas.height = format.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser does not support canvas exports.");
  const { width: w, height: h } = format,
    scale = Math.max(w / image.width, h / image.height);
  ctx.drawImage(
    image,
    (w - image.width * scale) / 2,
    (h - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  const gradient = ctx.createLinearGradient(0, h * 0.45, 0, h);
  gradient.addColorStop(0, "transparent");
  gradient.addColorStop(1, "rgba(0,0,0,.82)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(0, h - 20, w, 20);
  const pad = 64;
  if (logo) {
    const size = 140,
      s = Math.min(size / logo.width, size / logo.height);
    ctx.fillStyle = "rgba(255,255,255,.94)";
    ctx.fillRect(w - pad - size, pad, size, size);
    ctx.drawImage(
      logo,
      w - pad - size + (size - logo.width * s) / 2,
      pad + (size - logo.height * s) / 2,
      logo.width * s,
      logo.height * s,
    );
  }
  ctx.font = `600 ${format.id === "landscape" ? 44 : 54}px Arial, sans-serif`;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "top";
  const lines: string[] = [];
  let line = "";
  for (const word of title.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > w - pad * 2 && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  lines
    .slice(0, 4)
    .forEach((value, i, array) =>
      ctx.fillText(value, pad, h - 64 - (array.length - i) * 70, w - pad * 2),
    );
}
export function CreativeVariations() {
  const [image, setImage] = useState<ImageBitmap | null>(null),
    [logo, setLogo] = useState<ImageBitmap | null>(null),
    [color, setColor] = useState("#2563eb"),
    [title, setTitle] = useState(""),
    [selected, setSelected] = useState<Format>(FORMATS[0]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    assets = useRef<{ image: ImageBitmap | null; logo: ImageBitmap | null }>({
      image: null,
      logo: null,
    }),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const currentAssets = assets.current;
    return () => {
      mounted.current = false;
      currentAssets.image?.close();
      currentAssets.logo?.close();
    };
  }, []);
  useEffect(() => {
    if (canvas.current && image)
      try {
        draw(canvas.current, image, logo, color, title, selected);
      } catch (cause) {
        queueMicrotask(() => {
          if (mounted.current)
            setError(
              cause instanceof Error ? cause.message : "Preview unavailable.",
            );
        });
      }
  }, [image, logo, color, title, selected]);
  const upload = async (file: File | undefined, kind: "image" | "logo") => {
    if (!file || busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await decode(file);
      if (!mounted.current) {
        result.close();
        return;
      }
      assets.current[kind]?.close();
      assets.current[kind] = result;
      if (kind === "image") setImage(result);
      else setLogo(result);
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error ? cause.message : "Image could not be opened.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const download = (format: Format) => {
    if (!image) return;
    try {
      const output = document.createElement("canvas");
      draw(output, image, logo, color, title, format);
      output.toBlob((blob) => {
        if (!blob || !mounted.current) return;
        const url = URL.createObjectURL(blob),
          a = document.createElement("a");
        a.href = url;
        a.download = `brand-${format.id}-${format.width}x${format.height}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Export failed.");
    }
  };
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-[#0F1B3D]">
        Brand creative variations
      </h2>
      <p className="mt-1 text-xs text-[#6B7890]">
        Make channel formats from your own image. Review cropping and text
        before using. Files stay in your browser; no AI credits are used.
      </p>
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(240px,1fr)_minmax(240px,1fr)]">
        <div className="space-y-4">
          <label className="block text-xs font-medium">
            Source image
            <input
              className={`${x.input} mt-1 !h-auto py-2`}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(e) => void upload(e.target.files?.[0], "image")}
            />
          </label>
          <label className="block text-xs font-medium">
            Logo (optional)
            <input
              className={`${x.input} mt-1 !h-auto py-2`}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(e) => void upload(e.target.files?.[0], "logo")}
            />
          </label>
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium" htmlFor="growth-color">
              Brand colour
            </label>
            <input
              id="growth-color"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <span className="text-xs text-[#6B7890]">{color}</span>
          </div>
          <label className="block text-xs font-medium">
            Headline
            <textarea
              className={`${x.textarea} mt-1`}
              rows={3}
              maxLength={180}
              aria-label="Headline"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add approved brand copy"
            />
          </label>
          <label className="block text-xs font-medium">
            Preview format
            <select
              className={`${x.input} mt-1`}
              value={selected.id}
              onChange={(e) =>
                setSelected(
                  FORMATS.find((f) => f.id === e.target.value) ?? FORMATS[0],
                )
              }
            >
              {FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} · {f.width} × {f.height}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            {FORMATS.map((f) => (
              <Button
                key={f.id}
                size="sm"
                icon={Download}
                disabled={!image || busy}
                onClick={() => download(f)}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="grid min-h-64 place-items-center rounded-lg border border-dashed border-[#DCE2EA] bg-[#F8FAFC] p-4">
          {image ? (
            <canvas
              ref={canvas}
              aria-label={`${selected.label} creative preview`}
              className="max-h-[500px] max-w-full object-contain"
            />
          ) : (
            <div className="text-center text-xs text-[#6B7890]">
              <ImagePlus className="mx-auto mb-2 size-8" />
              Upload an image to preview your formats.
            </div>
          )}
        </div>
      </div>
      {error && (
        <Notice className="mt-3" tone="red" title="Image could not be prepared">
          {error}
        </Notice>
      )}
    </Card>
  );
}
