"use client";

import React, { useEffect, useState } from "react";

// Live sites page: one camera, Sheraton Abuja Hotel (Webcam Galore), shown as a still
// picture that reloads every few seconds. Webcam Galore listed this camera as offline when it
// was added, so the tile shows "Offline" until the hotel's camera sends pictures again.
// To swap the camera, change `imageUrl`.

const CAM = {
  title: "Sheraton Abuja Hotel, gardens",
  city: "Abuja, Nigeria",
  operator: "Starwood Hotels, via Webcam Galore",
  imageUrl: "https://images.webcamgalore.com/25523-current-webcam-Abuja.jpg",
  pageUrl: "https://www.webcamgalore.com/webcam/Nigeria/Abuja/25523.html",
};

const REFRESH_SECONDS = 3;
const ZOOM = 1.1;
const DRIFT_SECONDS = 5;
// At 1.1x the picture overhangs its frame by 5% a side, so shifting by less than that never shows an edge.
const MAX_SHIFT_PERCENT = ((ZOOM - 1) / 2) * 100 * 0.9;

function randomShift() {
  const r = () => (Math.random() * 2 - 1) * MAX_SHIFT_PERCENT;
  return { x: r(), y: r() };
}

export default function LiveCameraFeeds() {
  const [shown, setShown] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [lastOk, setLastOk] = useState<Date | null>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [reduceMotion, setReduceMotion] = useState(false);

  // Load each new frame off screen and swap it in only once it has arrived, so the picture never flickers or blanks.
  useEffect(() => {
    let alive = true;
    const load = () => {
      const img = new Image();
      const url = `${CAM.imageUrl}?t=${Date.now()}`;
      img.referrerPolicy = "no-referrer";
      img.onload = () => {
        if (!alive) return;
        setShown(url);
        setStatus("ok");
        setLastOk(new Date());
      };
      img.onerror = () => {
        if (alive) setStatus("error");
      };
      img.src = url;
    };
    load();
    const id = window.setInterval(load, REFRESH_SECONDS * 1000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Slow random drift around the zoomed picture, only while real frames are arriving.
  useEffect(() => {
    if (status !== "ok" || reduceMotion) return;
    setShift(randomShift());
    const id = window.setInterval(() => setShift(randomShift()), DRIFT_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [status, reduceMotion]);

  return (
    <section aria-label="Live camera, Abuja" className="space-y-3">
      <figure className="overflow-hidden rounded-2xl border border-wave-line bg-wave-card shadow-sm">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-wave-ink sm:aspect-video">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shown}
              alt={`${CAM.title}, ${CAM.city}`}
              referrerPolicy="no-referrer"
              style={{
                transform: reduceMotion
                  ? undefined
                  : `translate(${shift.x}%, ${shift.y}%) scale(${ZOOM})`,
                transition: "transform 2.5s ease-in-out",
              }}
              className={`h-full w-full object-cover will-change-transform ${status === "error" ? "hidden" : ""}`}
            />
          ) : null}
          {status === "error" ? (
            <div className="flex h-full w-full items-center justify-center px-8 text-center text-sm text-white/90">
              This camera is offline right now. It checks again every few seconds.
            </div>
          ) : null}

          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-wave-ink/80 px-3 py-1 text-sm font-semibold text-white">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${status === "ok" ? "animate-pulse bg-red-500" : "bg-white/60"}`}
            />
            {status === "ok" ? "Live" : status === "error" ? "Offline" : "Connecting"}
          </span>
          {status === "ok" && lastOk ? (
            <span className="absolute right-3 top-3 rounded-full bg-wave-ink/80 px-3 py-1 text-sm tabular-nums text-white">
              {lastOk.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", second: "2-digit" })}
            </span>
          ) : null}

          {/* Name of the place, over the picture, so the eye lands on the view first. */}
          <div
            className="absolute inset-x-0 bottom-0 px-4 pb-4 pt-16 text-white"
            style={{ background: "linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0))" }}
          >
            <p className="text-lg font-bold leading-snug">{CAM.title}</p>
            <p className="text-sm text-white/85">{CAM.city}</p>
          </div>
        </div>

        <figcaption className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-wave-muted">
          <span className="min-w-0">Camera: {CAM.operator}</span>
          <a
            href={CAM.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-semibold text-wave-teal underline underline-offset-2"
          >
            Source page
          </a>
        </figcaption>
      </figure>
    </section>
  );
}
