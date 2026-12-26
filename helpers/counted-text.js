import { numberFrom } from '#helpers/parsed-number.js';

const DEFAULT_LANGUAGE = 'pt-BR';

export function countedText(count, one, many, language = DEFAULT_LANGUAGE) {
  return `${groupedNumber(count, language)} ${countForm(count, one, many)}`;
}

export function countForm(count, one, many) {
  return String(count === 1 ? one : many);
}

export function groupedNumber(count, language = DEFAULT_LANGUAGE) {
  return new Intl.NumberFormat(language).format(numberFrom(String(count)));
}
