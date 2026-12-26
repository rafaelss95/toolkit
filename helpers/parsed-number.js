const DECIMAL_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/u;
const HEXADECIMAL_BASE_NUMBER = 16;
const HEXADECIMAL_PATTERN = /^[\da-f]+$/iu;

export function hexadecimalFrom(text) {
  const number = hexadecimalOrNull(text);
  if (number == null) {
    throw new RangeError(`Expected a hexadecimal number and got "${String(text)}".`);
  }
  return number;
}

export function hexadecimalOrNull(text) {
  const digits = String(text ?? '');
  const number = HEXADECIMAL_PATTERN.test(digits)
    ? Number.parseInt(digits, HEXADECIMAL_BASE_NUMBER)
    : Number.NaN;
  return Number.isFinite(number) ? number : null;
}

export function numberFrom(text) {
  const number = numberOrNull(text);
  if (number == null) {
    throw new RangeError(`Expected a number and got "${String(text)}".`);
  }
  return number;
}

export function numberOrNull(text) {
  const digits = String(text ?? '');
  const number = DECIMAL_PATTERN.test(digits) ? Number(digits) : Number.NaN;
  return Number.isFinite(number) ? number : null;
}
