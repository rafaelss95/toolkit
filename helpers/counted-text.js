const defaultLanguage = 'pt-BR';

export function countedText(count, one, many, language = defaultLanguage) {
  return `${groupedNumber(count, language)} ${countForm(count, one, many)}`;
}

export function countForm(count, one, many) {
  return String(count === 1 ? one : many);
}

export function groupedNumber(count, language = defaultLanguage) {
  return new Intl.NumberFormat(language).format(Number(count));
}
