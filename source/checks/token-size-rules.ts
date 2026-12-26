import type { Declaration } from 'postcss';
import { parse } from 'postcss';
import { numberFrom } from '#helpers/parsed-number.js';
import { startLineNumber } from '#source/checks/css-tree';

const MILLISECONDS_PER_SECOND = 1000;
const PIXELS_PER_REM = 16;
const TOKEN_PATTERN = /^--(?<kind>duration|font-size|radius|space)-(?<size>\d+)$/u;
const unitFactors = new Map<string, number>([
  ['ms', 1],
  ['px', 1],
  ['rem', PIXELS_PER_REM],
  ['s', MILLISECONDS_PER_SECOND],
]);
const VALUE_PATTERN = /^(?<amount>-?\d*\.?\d+)(?<unit>[a-z]*)$/u;

export function tokenSizeProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkDecls(TOKEN_PATTERN, (declaration) => {
    const size = sizeOf(declaration);
    if (size == null || Math.abs(size.named - size.written) < 1) {
      return;
    }
    const { prop, value } = declaration;
    problems.push(
      `${filePath}:${String(startLineNumber(declaration))} names ${prop} but gives it ${value}, which is ${String(size.written)}`,
    );
  });
  return problems;
}

function sizeOf({ prop, value }: Declaration): TokenSize | null {
  const named = numberFrom(TOKEN_PATTERN.exec(prop)?.groups?.size);
  const { amount, unit = '' } = VALUE_PATTERN.exec(value.trim())?.groups ?? {};
  const factor = unitFactors.get(unit);
  return amount == null || factor == null ? null : { named, written: numberFrom(amount) * factor };
}

type TokenSize = { named: number; written: number };
