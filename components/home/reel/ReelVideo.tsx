"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

import { useT } from "@/lib/i18n/client";

import { autoplayAllowed } from "./reel";

/**
 * A short, silent showcase clip. It only loads once it is near the viewport, plays only while it is in
 * view (and `active`, for stacked layouts), and pauses as soon as it leaves. Visitors who prefer reduced
 * motion or have Save-Data on see the poster with a play button instead of autoplay. A small corner
 * control always lets anyone pause or play.
 */
export function ReelVideo({
  src,
  poster,
  label,
  active = true,
  className,
  controlClassName,
}: {
  src: string;
  poster?: string | null;
  label: string;
  active?: boolean;
  className?: string;
  controlClassName?: string;
}) {
  const { t } = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const userChoice = useRef<"play" | "pause" | null>(null);
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  const [canAuto, setCanAuto] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setCanAuto(autoplayAllowed());
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const nearIo = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          nearIo.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    const viewIo = new IntersectionObserver((entries) => setInView(entries[entries.length - 1]?.isIntersecting ?? false), { threshold: 0.45 });
    nearIo.observe(el);
    viewIo.observe(el);
    return () => {
      nearIo.disconnect();
      viewIo.disconnect();
    };
  }, []);

  // Leaving the view (or the front of the stack) forgets a manual choice, so the next visit starts fresh.
  useEffect(() => {
    if (!inView || !active) userChoice.current = null;
  }, [inView, active]);

  useEffect(() => {
    const v = video.current;
    if (!v || !near) return;
    const want = active && inView && (userChoice.current === "play" || (canAuto && userChoice.current !== "pause"));
    if (want) {
      v.muted = true;
      v.play().catch(() => setPlaying(false));
    } else if (!v.paused) {
      v.pause();
    }
  }, [active, inView, canAuto, near]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      userChoice.current = "play";
      v.muted = true;
      v.play().catch(() => setPlaying(false));
    } else {
      userChoice.current = "pause";
      v.pause();
    }
  };

  return (
    <div
      ref={wrap}
      className={clsx(
        "relative overflow-hidden bg-[radial-gradient(90%_70%_at_50%_35%,rgb(255_30_138/0.22),transparent_65%),linear-gradient(170deg,#221f25,#0e0d0f)]",
        className,
      )}
    >
      <video
        ref={video}
        src={near ? (poster ? src : `${src}#t=0.1`) : undefined}
        poster={poster ?? undefined}
        muted
        loop
        playsInline
        preload={near ? "metadata" : "none"}
        disablePictureInPicture
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="size-full object-cover"
      />
      {!playing && !canAuto ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={t.home.reel.play({ label })}
          className="absolute inset-0 grid place-items-center bg-obsidian/20 transition-colors hover:bg-obsidian/5"
        >
          <span className="grid size-16 place-items-center rounded-full border border-pearl/30 bg-obsidian/55 backdrop-blur-md">
            <PlayIcon className="size-6 translate-x-0.5" />
          </span>
        </button>
      ) : (
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? t.home.reel.pause({ label }) : t.home.reel.play({ label })}
        aria-pressed={playing}
        className={clsx(
          "absolute z-10 grid size-11 place-items-center rounded-full border border-pearl/20 bg-obsidian/60 text-pearl backdrop-blur-md transition-colors hover:border-magenta hover:text-rose",
          controlClassName ?? "right-3 bottom-3",
        )}
      >
        {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4 translate-x-px" />}
      </button>
      )}
    </div>
  );
}

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M4 2.6v10.8a.6.6 0 0 0 .9.5l8.6-5.4a.6.6 0 0 0 0-1L4.9 2.1a.6.6 0 0 0-.9.5Z" />
    </svg>
  );
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <rect x="3.5" y="2.5" width="3" height="11" rx="0.8" />
      <rect x="9.5" y="2.5" width="3" height="11" rx="0.8" />
    </svg>
  );
}
