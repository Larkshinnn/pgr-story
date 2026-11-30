import Image from "next/image";
import { assetUrl } from "@/lib/api";

/** Game artwork from the asset CDN in a fixed-ratio frame (no layout shift). */
export function GameImage({
  path,
  alt,
  ratio = "16 / 9",
  className = "",
  sizes = "(max-width: 768px) 100vw, 720px",
  preload = false,
}: {
  path: string;
  alt: string;
  ratio?: string;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden bg-surface-2 ${className}`} style={{ aspectRatio: ratio }}>
      <Image
        src={assetUrl(path)}
        alt={alt}
        fill
        sizes={sizes}
        preload={preload}
        loading={preload ? undefined : "lazy"}
        className="object-cover"
      />
    </div>
  );
}
