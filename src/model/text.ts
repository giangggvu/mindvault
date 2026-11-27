/**
 * 1:1 port of model/mindvault_model/text.py. Keep the two files in sync;
 * the parity test (src/model/__tests__/parity.test.ts) fails if they drift.
 */

const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]/gu;

/** NFC-normalise, lowercase, replace every non letter/digit with a space. */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(NOT_LETTER_OR_DIGIT, ' ')
    .split(' ')
    .filter(Boolean)
    .join(' ');
}

export function tokenize(text: string): string[] {
  const normalized = normalize(text);
  return normalized ? normalized.split(' ') : [];
}

/** Syllable n-grams (1..ngramMax): all unigrams first, then bigrams, … */
export function buildTerms(text: string, ngramMax = 2): string[] {
  const tokens = tokenize(text);
  const terms: string[] = [];
  for (let n = 1; n <= ngramMax; n++) {
    for (let i = 0; i + n <= tokens.length; i++) {
      terms.push(tokens.slice(i, i + n).join(' '));
    }
  }
  return terms;
}
