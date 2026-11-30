/**
 * Media360's rules for a YouTube Short. YouTube itself accepts Shorts up to 3 minutes, but this workspace keeps Shorts
 * to 60 seconds (owner's rule) and only vertical or square files, which is what YouTube files as a Short.
 */
export const SHORT_MAX_SECONDS = 60;
export const SHORT_RECOMMENDED = { width: 1080, height: 1920, label: "1080 × 1920 (9:16)" } as const;

export interface ShortCheck {
  /** Reasons the file cannot be published as a Short. */
  blocking: string[];
  /** Advice that does not stop publishing. */
  advice: string[];
}

export function checkShort(durationSec: number | null, width: number | null, height: number | null): ShortCheck {
  const blocking: string[] = [];
  const advice: string[] = [];
  if (durationSec !== null && durationSec > SHORT_MAX_SECONDS) {
    blocking.push(`Shorts can be at most ${SHORT_MAX_SECONDS} seconds; this video is ${durationSec} s. Trim it, or upload it as a Video.`);
  }
  if (width && height) {
    if (width > height) {
      blocking.push(`Shorts must be vertical or square; this video is landscape (${width} × ${height}). Use ${SHORT_RECOMMENDED.label}, or upload it as a Video.`);
    } else {
      const ratio = width / height;
      if (width !== height && Math.abs(ratio - 9 / 16) > 0.02) advice.push(`This video is ${width} × ${height}. ${SHORT_RECOMMENDED.label} fills the whole phone screen; other shapes show with bars.`);
      if (Math.min(width, height) < 720) advice.push(`This video is low resolution (${width} × ${height}). ${SHORT_RECOMMENDED.label} looks sharpest.`);
    }
  }
  return { blocking, advice };
}
