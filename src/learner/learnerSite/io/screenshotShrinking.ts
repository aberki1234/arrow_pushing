/**
 * Shrinking a screenshot for the feedback form (docs/SPEC.md §5, "Feedback form"): drawn on a
 * canvas with its long side at most SCREENSHOT_MAX_LONG_SIDE and encoded as JPEG; while the result
 * is over the server's limit (SCREENSHOT_MAX_BYTES), drawn again smaller.
 */
import {
  SCREENSHOT_MAX_BYTES,
  decodedByteCountOfBase64,
} from "../../../core/learnerReports/learnerReportCheck.js";
import {
  SCREENSHOT_MAX_LONG_SIDE,
  scaledScreenshotSize,
} from "../../learnerReportSending/learnerReportSending.js";

const JPEG_QUALITY = 0.85;
/** Each retry draws the long side this much smaller. */
const RETRY_SHRINK_FACTOR = 0.75;
const SMALLEST_LONG_SIDE = 400;

export class ScreenshotError extends Error {
  override readonly name = "ScreenshotError";
}

function encodedAt(image: ImageBitmap, maxLongSide: number): string {
  const { width, height } = scaledScreenshotSize(image.width, image.height, maxLongSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new ScreenshotError("This browser cannot attach pictures.");
  }
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

/** A JPEG data URL of `file` within the server's limit; throws ScreenshotError otherwise. */
export async function shrunkScreenshotOf(file: Blob): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new ScreenshotError("That file is not a picture.");
  }
  const image = await createImageBitmap(file).catch(() => {
    throw new ScreenshotError("That picture could not be read.");
  });
  for (
    let longSide = SCREENSHOT_MAX_LONG_SIDE;
    longSide >= SMALLEST_LONG_SIDE;
    longSide *= RETRY_SHRINK_FACTOR
  ) {
    const dataUrl = encodedAt(image, Math.round(longSide));
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    if (decodedByteCountOfBase64(base64) <= SCREENSHOT_MAX_BYTES) {
      return dataUrl;
    }
  }
  throw new ScreenshotError("That picture is too large to attach.");
}
