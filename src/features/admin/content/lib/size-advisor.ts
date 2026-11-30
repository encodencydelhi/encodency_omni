/**
 * Size advice for the media of a post: for each chosen platform (and its content type) which shapes it accepts and the
 * size that looks best, whether each attached file fits, and, with several platforms, one shape that works for all.
 * Pure: reads the ratio table in config/platform-config.ts.
 */
import { PLATFORM_META, getRatiosForPlatform } from "../config/platform-config";
import type { ContentType, MediaRatio, Platform } from "../types/content.types";

const RATIO_VALUE: Record<Exclude<MediaRatio, "custom">, number> = { "1:1": 1, "4:5": 0.8, "9:16": 9 / 16, "16:9": 16 / 9, "1.91:1": 1.91, "2:3": 2 / 3 };
/** How far a file's shape may be from a ratio and still count as that ratio (5%). */
const TOLERANCE = 0.05;

export interface PlatformAdvice {
  platform: Platform;
  label: string;
  contentType: ContentType | undefined;
  /** The best-looking size, e.g. "1080 × 1350 (4:5 Portrait)". */
  recommended: string;
  accepted: MediaRatio[];
}

export interface FileAdvice {
  id: string;
  name: string;
  width: number;
  height: number;
  /** The nearest named ratio of the file. */
  ratio: MediaRatio;
  /** Platforms the file does not fit without cropping, with the shape each one wants. */
  misfits: Array<{ platform: Platform; label: string; wants: string }>;
  /** Shorter side under 1080 px (soft images on most platforms). */
  lowResolution: boolean;
}

export interface SizeAdvice {
  platforms: PlatformAdvice[];
  /** One shape every chosen platform accepts, best first; null when there is none. */
  common: { ratio: MediaRatio; size: string } | null;
  files: FileAdvice[];
}

const SIZE_FOR: Record<Exclude<MediaRatio, "custom">, string> = { "1:1": "1080 × 1080", "4:5": "1080 × 1350", "9:16": "1080 × 1920", "16:9": "1920 × 1080", "1.91:1": "1200 × 627", "2:3": "1000 × 1500" };

export function nearestRatio(width: number, height: number): MediaRatio {
  const value = width / height;
  let best: MediaRatio = "custom";
  let distance = Infinity;
  for (const [ratio, target] of Object.entries(RATIO_VALUE) as Array<[Exclude<MediaRatio, "custom">, number]>) {
    const d = Math.abs(value - target) / target;
    if (d < distance) {
      distance = d;
      best = ratio;
    }
  }
  return distance <= TOLERANCE ? best : "custom";
}

export function adviseSizes(
  platforms: Platform[],
  contentTypes: Partial<Record<Platform, ContentType>>,
  media: Array<{ id: string; name: string; width?: number; height?: number; type: string }>,
): SizeAdvice {
  const advice: PlatformAdvice[] = platforms.map((platform) => {
    const ratios = getRatiosForPlatform(platform, contentTypes[platform]);
    const best = ratios.find((r) => r.recommended) ?? ratios[0];
    return {
      platform,
      label: PLATFORM_META[platform]?.label ?? platform,
      contentType: contentTypes[platform],
      recommended: best ? `${best.resolution} (${best.ratio} ${best.label})` : "Any size",
      accepted: ratios.map((r) => r.ratio).filter((r) => r !== "custom"),
    };
  });

  // A shape all platforms accept; prefer the one most platforms recommend, then the more vertical (fills more of a phone).
  let common: SizeAdvice["common"] = null;
  if (advice.length) {
    const shared = advice.slice(1).reduce<MediaRatio[]>((acc, item) => acc.filter((r) => item.accepted.includes(r)), [...advice[0]!.accepted]);
    const score = (ratio: MediaRatio) => platforms.filter((p) => getRatiosForPlatform(p, contentTypes[p]).some((r) => r.ratio === ratio && r.recommended)).length;
    const ranked = shared.sort((a, b) => score(b) - score(a) || (RATIO_VALUE[a as Exclude<MediaRatio, "custom">] ?? 1) - (RATIO_VALUE[b as Exclude<MediaRatio, "custom">] ?? 1));
    const pick = ranked[0];
    if (pick && pick !== "custom") common = { ratio: pick, size: SIZE_FOR[pick] };
  }

  const files: FileAdvice[] = media
    .filter((item) => (item.type === "image" || item.type === "video") && item.width && item.height)
    .map((item) => {
      const ratio = nearestRatio(item.width!, item.height!);
      return {
        id: item.id,
        name: item.name,
        width: item.width!,
        height: item.height!,
        ratio,
        misfits: advice.filter((a) => !a.accepted.includes(ratio)).map((a) => ({ platform: a.platform, label: a.label, wants: a.recommended })),
        lowResolution: Math.min(item.width!, item.height!) < 1080,
      };
    });

  return { platforms: advice, common, files };
}
