// Constantes y utilidades de pagos compartidas entre cliente y servidor.

export type Frequency = "MENSUAL" | "TRIMESTRAL" | "UNICO";

export const FREQUENCIES: Frequency[] = ["MENSUAL", "TRIMESTRAL", "UNICO"];
export const FREQ_LABEL: Record<Frequency, string> = { MENSUAL: "Mensual", TRIMESTRAL: "Trimestral", UNICO: "Pago único" };
export const CURRENCIES = ["EUR", "USD", "COP", "MXN", "ARS", "CLP", "PEN", "BRL", "GBP", "CHF", "UYU"];

export const money = (amount: number | string, currency: string) => {
  try {
    return new Intl.NumberFormat("es-ES", { style: "currency", currency }).format(Number(amount));
  } catch {
    return `${Number(amount).toFixed(2)} ${currency}`;
  }
};

/** Normaliza y valida un importe y su moneda. */
export function parseMoney(amount: unknown, currency: unknown): { error: string } | { amount: string; currency: string } {
  const value = typeof amount === "string" ? Number(amount.replace(",", ".")) : Number(amount);
  const code = typeof currency === "string" ? currency.trim().toUpperCase() : "";
  if (!Number.isFinite(value) || value <= 0) return { error: "El monto debe ser un número mayor que 0" };
  if (!/^[A-Z]{3}$/.test(code)) return { error: "La moneda debe ser un código de 3 letras (EUR, USD, COP…)" };
  return { amount: value.toFixed(2), currency: code };
}
