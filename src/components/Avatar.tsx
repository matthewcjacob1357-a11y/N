type AvatarProps = {
  name: string;
  emoji: string;
  color: string;
  url?: string | null;
  size?: "sm" | "md" | "lg";
};

export function Avatar({ name, emoji, color, url, size = "md" }: AvatarProps) {
  const className = `avatar avatar-${size}`;
  if (url) {
    return (
      // User-supplied https avatars are shown as-is; next/image cannot optimize arbitrary hosts.
      // eslint-disable-next-line @next/next/no-img-element
      <img className={className} src={url} alt="" />
    );
  }
  return (
    <span className={className} style={{ background: color }} aria-hidden="true" title={name}>
      {emoji || name.slice(0, 1)}
    </span>
  );
}
