export function nazivBodova(broj: number): string {
  const n = Math.abs(Math.trunc(broj));
  if (n % 100 >= 11 && n % 100 <= 14) return 'bodova';
  if (n % 10 === 1) return 'bod';
  if (n % 10 >= 2 && n % 10 <= 4) return 'boda';
  return 'bodova';
}
