let started = false;

type Idle = (fn: () => void, opts?: { timeout: number }) => number;

export function preloadExportLibs(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;

  const idle: Idle = (window as unknown as { requestIdleCallback?: Idle }).requestIdleCallback?.bind(window)
    ?? ((fn) => window.setTimeout(fn, 1200));

  const jobs: (() => Promise<unknown>)[] = [
    () => import("jspdf"),
    () => import("svg2pdf.js"),
  ];
  const next = () => {
    const job = jobs.shift();
    if (!job) return;
    idle(() => { job().catch(() => {}).finally(next); }, { timeout: 5000 });
  };
  next();
}
