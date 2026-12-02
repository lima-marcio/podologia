/**
 * Converte texto digitado em número aceitando o formato brasileiro ("1.234,56") e o ponto decimal ("2.5").
 * Retorna NaN para texto vazio ou inválido.
 */
export function parseDecimal(input: string | number): number {
  const s = String(input).trim().replace(/\s/g, '')
  if (!s) return NaN
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN
}

export const isValidDecimal = (input: string, { min = 0, allowZero = true } = {}) => {
  const n = parseDecimal(input)
  return Number.isFinite(n) && (allowZero ? n >= min : n > min)
}
