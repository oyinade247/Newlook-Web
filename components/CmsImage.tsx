"use client";

import clsx from "clsx";
import { useState } from "react";

import { LotusMark } from "@/components/LotusMark";
import { mediaUrl } from "@/lib/api";
import type { CmsSlot } from "@/lib/types";

/**
 * Admin-managed image (studio upload or bundled sample artwork). If the photo is missing or fails to
 * load, it renders a deliberate petal-framed placeholder instead of a broken image.
 */
export function CmsImage({
  slot,
  className,
  priority = false,
}: {
  slot: Pick<CmsSlot, "media_url" | "alt_text" | "title"> & { is_placeholder_seed?: boolean };
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(slot.media_url);
  // Seeded slots now ship real sample artwork (served at /seed-media/), so they render like any photo;
  // the petal placeholder is only for a missing or broken image.
  const placeholder = failed || !src;

  if (placeholder) {
    return (
      <div
        role="img"
        aria-label={slot.alt_text ?? slot.title ?? "New Look Spa"}
        className={clsx(
          "relative grid place-items-center overflow-hidden bg-[radial-gradient(120%_90%_at_70%_20%,rgb(255_30_138/0.32),transparent_60%),linear-gradient(160deg,#221f25,#0e0d0f)]",
          className,
        )}
      >
        <LotusMark size={72} className="opacity-70" />
        {slot.title ? (
          <span className="absolute inset-x-5 bottom-4 font-display text-lg text-pearl/90">{slot.title}</span>
        ) : null}
      </div>
    );
  }

  return (
    // Plain <img>: media lives on the API / R2 CDN, so no image-optimizer config is needed per environment.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={slot.alt_text ?? slot.title ?? ""}
      loading={priority ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      className={clsx("object-cover", className)}
    />
  );
}
