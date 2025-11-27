/**
 * Calcula el dígito verificador para un EAN-13 a partir de 12 dígitos base.
 * @param base12 Cadena de 12 dígitos (0-9)
 * @returns Dígito verificador (0-9) como string
 */
export function ean13Checksum(base12: string): string {
  if (!/^\d{12}$/.test(base12)) {
    throw new Error('base12 must be exactly 12 digits (0-9)');
  }
  const digits = base12.split('').map(Number);
  const sum = digits.reduce((acc, d, idx) => {
    // idx 0-based desde la izquierda: pares => peso 1, impares => peso 3
    const weight = (idx % 2 === 0) ? 1 : 3;
    return acc + d * weight;
  }, 0);
  const mod = sum % 10;
  const check = (10 - mod) % 10;
  return String(check);
}

/**
 * Genera un EAN-13 interno: prefijo "200" (uso interno) + 9 dígitos aleatorios + checksum.
 * @returns Cadena EAN-13 de 13 dígitos.
 */
export function makeInternalEAN13(): string {
  const rand9 = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
  const base12 = `200${rand9}`;
  return base12 + ean13Checksum(base12);
}

/**
 * Valida que una cadena sea un EAN-13 correcto (13 dígitos + checksum válido).
 */
export function isValidEAN13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  const base12 = code.slice(0, 12);
  const check = code.slice(12);
  return ean13Checksum(base12) === check;
}
