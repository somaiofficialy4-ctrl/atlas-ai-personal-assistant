export const regions = [
  "Display",
  "Left half",
  "Right half",
  "Top half",
  "Bottom half",
] as const;
export type Region = (typeof regions)[number];
export function crop(
  { width, height }: { width: number; height: number },
  region: Region,
) {
  const w = Math.floor(width / 2),
    h = Math.floor(height / 2);
  switch (region) {
    case "Left half":
      return { x: 0, y: 0, width: w, height };
    case "Right half":
      return { x: w, y: 0, width: width - w, height };
    case "Top half":
      return { x: 0, y: 0, width, height: h };
    case "Bottom half":
      return { x: 0, y: h, width, height: height - h };
    default:
      return { x: 0, y: 0, width, height };
  }
}
