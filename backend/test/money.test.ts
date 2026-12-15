import { expect, test } from "vitest";
import { lineAmount, pesosToCentavos } from "../src/lib/money.js";

test.each([
  [0, 0], [0.1, 10], [19.99, 1999], [" 1234.50 ", 123450], [".05", 5],
  ["90071992547409.91", Number.MAX_SAFE_INTEGER],
])("converts %s pesos to exact centavos", (pesos, expected) => {
  expect(pesosToCentavos(pesos)).toBe(expected);
});

test.each([-1, "-0.01", "1.230", 1.001, "1e2", "1,000", "", NaN, Infinity, "90071992547409.92"])(
  "rejects invalid peso amount %s", (pesos) => {
    expect(() => pesosToCentavos(pesos)).toThrow(RangeError);
  },
);

test("multiplies and rounds half up in centavos", () => {
  expect(lineAmount("3.00", pesosToCentavos(0.1))).toBe(30);
  expect(lineAmount("0.49", 1)).toBe(0);
  expect(lineAmount("0.50", 1)).toBe(1);
  expect(lineAmount("0.5", 3)).toBe(2);
  expect(lineAmount(0.6, 100)).toBe(60);
  expect(lineAmount("0", 10)).toBe(0);
  expect(lineAmount("2.00", 0)).toBe(0);
  expect(lineAmount("0.99999999999999999999", Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
});

test("rejects invalid quantities, prices, and unsafe products", () => {
  expect(() => lineAmount("-0.1", 10)).toThrow(RangeError);
  expect(() => lineAmount("1.2.3", 10)).toThrow(RangeError);
  expect(() => lineAmount("2", -1)).toThrow(RangeError);
  expect(() => lineAmount("2", 1.5)).toThrow(RangeError);
  expect(() => lineAmount("2", Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
});
