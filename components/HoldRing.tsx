"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

import { useT } from "@/lib/i18n/client";

/**
 * LLD 07 §3: the 7-minute hold as a radial ring (SVG stroke-dashoffset) counting down to the moment the
 * reserved time and stock are released. Magenta while there's time, amber in the last minute.
 */
export function HoldRing({ expiresUtc, totalSeconds = 420, onExpire }: { expiresUtc: string; totalSeconds?: number; onExpire?: () => void }) {
  const end = new Date(expiresUtc).getTime();
  const [left, setLeft] = useState(() => Math.max(0, Math.round((end - Date.now()) / 1000)));
  const reduce = useReducedMotion();
  const { t } = useT();
  const m = t.booking.hold;

  useEffect(() => {
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) onExpire?.();
      return s;
    };
    if (tick() === 0) return;
    const id = window.setInterval(() => {
      if (tick() === 0) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end]);

  const R = 44;
  const C = 2 * Math.PI * R;
  const fraction = Math.min(1, left / totalSeconds);
  const urgent = left <= 60;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="mx-auto mt-8 flex w-fit items-center gap-4 text-left" role="timer" aria-live="off" aria-label={m.aria({ mm, ss })}>
      <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden className="-rotate-90">
        <circle cx="52" cy="52" r={R} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="6" />
        <circle
          cx="52"
          cy="52"
          r={R}
          fill="none"
          stroke={urgent ? "#FFB547" : "url(#hold-ring)"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - fraction)}
          style={{ transition: reduce ? "none" : "stroke-dashoffset 1s linear, stroke 0.6s ease" }}
        />
        <defs>
          <linearGradient id="hold-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF1E8A" />
            <stop offset="1" stopColor="#FF85C0" />
          </linearGradient>
        </defs>
      </svg>
      <div>
        <p className={`font-display text-display-s tabular-nums ${urgent ? "text-[#FFB547]" : "text-pearl"}`}>
          {mm}:{ss}
        </p>
        <p className="max-w-[22ch] text-small text-ash">
          {left === 0 ? m.ended : urgent ? m.urgent : m.held}
        </p>
      </div>
    </div>
  );
}
