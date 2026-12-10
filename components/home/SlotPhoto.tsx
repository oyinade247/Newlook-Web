"use client";

import clsx from "clsx";
import Image from "next/image";
import { useState, type ReactNode } from "react";

import { LotusMark } from "@/components/LotusMark";
import { mediaUrl } from "@/lib/api";
import type { CmsSlot } from "@/lib/types";

/**
 * A CMS photo for the home page. Unlike CmsImage it also shows seeded sample artwork, because the
 * studio's seed slots ship with real pictures. While loading, the slot's blur placeholder fills the
 * frame; if the file is missing or fails, a designed lotus card (or `fallback`) takes its place.
 */
export function SlotPhoto({
  slot,
  sizes,
  priority = false,
  className,
  imgClassName,
  fallback,
  onFail,
}: {
  slot: Pick<CmsSlot, "media_url" | "alt_text" | "title" | "blur_data_url">;
  sizes: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  fallback?: ReactNode;
  onFail?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(slot.media_url);

  if (failed || !src) {
    return (
      <div className={clsx("relative overflow-hidden", className)}>
        {fallback ?? (
          <div
            role="img"
            aria-label={slot.alt_text ?? slot.title ?? "New Look Spa"}
            className="grid size-full place-items-center bg-[radial-gradient(120%_90%_at_70%_20%,rgb(255_30_138/0.32),transparent_60%),linear-gradient(160deg,#221f25,#0e0d0f)]"
          >
            <LotusMark size={64} className="opacity-60" title="" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={clsx("relative overflow-hidden bg-charcoal bg-cover bg-center", className)}
      style={slot.blur_data_url ? { backgroundImage: `url("${slot.blur_data_url}")` } : undefined}
    >
      <Image
        src={src}
        alt={slot.alt_text ?? slot.title ?? ""}
        fill
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : "lazy"}
        onError={() => {
          setFailed(true);
          onFail?.();
        }}
        className={clsx("object-cover", imgClassName)}
      />
    </div>
  );
}
