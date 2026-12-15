function decimalParts(value: string | number): [whole: string, fraction: string] {
  const match = /^(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(String(value).trim());
  if (!match) throw new RangeError("Expected a non-negative decimal");
  return [match[1] ?? "0", match[2] ?? match[3] ?? ""];
}

function safeCentavos(value: bigint): number {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) throw new RangeError("Amount exceeds the safe integer range");
  return amount;
}

export function pesosToCentavos(pesos: string | number): number {
  const [whole, fraction] = decimalParts(pesos);
  if (fraction.length > 2) throw new RangeError("Expected at most two decimal places");
  return safeCentavos(BigInt(whole + fraction.padEnd(2, "0")));
}

export function lineAmount(quantity: string | number, unitPriceCentavos: number): number {
  if (!Number.isSafeInteger(unitPriceCentavos) || unitPriceCentavos < 0) {
    throw new RangeError("Expected a non-negative integer unit price in centavos");
  }
  const [whole, fraction] = decimalParts(quantity);
  const divisor = 10n ** BigInt(fraction.length);
  const product = BigInt(whole + fraction) * BigInt(unitPriceCentavos);
  return safeCentavos((product + divisor / 2n) / divisor);
}
