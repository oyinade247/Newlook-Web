"use client";

import { SlotPhoto } from "@/components/home/SlotPhoto";
import { mediaUrl } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

import { isVideoUrl, type ReelItem } from "./reel";
import { ReelVideo } from "./ReelVideo";

/** One showcase item's photo or video, filling its frame. */
export function ReelMedia({
  item,
  sizes,
  active = true,
  className,
  imgClassName,
}: {
  item: ReelItem;
  sizes: string;
  active?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  const { t } = useT();
  const src = mediaUrl(item.media_url);
  if (src && isVideoUrl(item.media_url)) {
    return (
      <ReelVideo
        src={src}
        // Server placeholders for videos are a flat SVG gradient; a real first frame looks better, so only raster previews become the poster.
        poster={item.blur_data_url && !item.blur_data_url.startsWith("data:image/svg") ? item.blur_data_url : null}
        label={item.alt_text ?? item.title ?? t.home.reel.videoFallback}
        active={active}
        className={className}
      />
    );
  }
  return <SlotPhoto slot={item} sizes={sizes} className={className} imgClassName={imgClassName} />;
}
