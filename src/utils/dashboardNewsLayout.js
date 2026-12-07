// Keep compact news density tied to the lead card, without extra feed requests.
export function compactSecondaryCount(height, desktop) {
  if (!desktop || !Number.isFinite(height) || height <= 0) return 3;
  return Math.max(3, Math.min(9, Math.floor(height / 96)));
}
