const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const EMOJI = /^[\p{Emoji}\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D]{1,8}$/u;

export function clip(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, max);
}

export function parseAvatarColor(value: unknown): string {
  const color = clip(value, 7);
  return HEX_COLOR.test(color) ? color : "#c45c26";
}

export function parseAvatarEmoji(value: unknown): string {
  const emoji = clip(value, 8);
  return emoji !== "" && EMOJI.test(emoji) ? emoji : "✨";
}

export function parseAvatarUrl(value: unknown): string | null {
  const raw = clip(value, 500);
  if (raw === "") return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isSafeId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
