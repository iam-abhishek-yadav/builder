import Image from "next/image";
import { cn } from "@/lib/utils";

/** Avatar hosts served through the image optimizer (must match images.remotePatterns in next.config.ts). */
const OPTIMIZED_HOSTS = new Set(["img.clerk.com", "images.clerk.dev", "avatars.githubusercontent.com", "lh3.googleusercontent.com"]);

function isOptimizable(src: string) {
  try {
    const u = new URL(src);
    return u.protocol === "https:" && OPTIMIZED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Round avatar with initials underneath: if the image is missing or fails to load,
 * the initials show through. Decorative (alt=""), since the name is always shown beside it.
 * `px` is the largest rendered size, used to request a right-sized image.
 */
export function UserAvatar({ name, image, className, px = 32 }: { name: string; image: string | null; className?: string; px?: number }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-sm text-muted-foreground select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken dark:after:mix-blend-lighten",
        className,
      )}
    >
      <span aria-hidden>{initials}</span>
      {image ? (
        isOptimizable(image) ? (
          <Image src={image} alt="" fill sizes={`${px}px`} className="object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- unknown host: can't go through the optimizer
          <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
        )
      ) : null}
    </span>
  );
}
