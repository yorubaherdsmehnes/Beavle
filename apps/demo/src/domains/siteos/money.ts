/** All SiteOS money is whole kobo (1 naira = 100 kobo), held as integers. Never floats. */

export function nairaToKobo(naira: number): number {
  if (!Number.isFinite(naira) || naira < 0) throw new Error('Enter an amount of zero or more.');
  const kobo = Math.round(naira * 100);
  if (!Number.isSafeInteger(kobo)) throw new Error('That amount is too large.');
  return kobo;
}

export function isWholeKobo(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function formatKobo(kobo: number): string {
  const sign = kobo < 0 ? '-' : '';
  const abs = Math.abs(kobo);
  const naira = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}₦${naira.toLocaleString('en-NG')}.${rest}`;
}
