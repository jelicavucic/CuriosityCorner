/** 83.4 -> "1:23"; 3725 -> "1:02:05". */
export function formatirajVrijeme(sekunde: number): string {
  const ukupno = Math.max(0, Math.floor(Number.isFinite(sekunde) ? sekunde : 0));
  const sati = Math.floor(ukupno / 3600);
  const minute = Math.floor((ukupno % 3600) / 60);
  const sek = String(ukupno % 60).padStart(2, '0');
  return sati > 0 ? `${sati}:${String(minute).padStart(2, '0')}:${sek}` : `${minute}:${sek}`;
}
