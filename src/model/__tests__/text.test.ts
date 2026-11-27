import { TfidfFeaturizer } from '../featurizer';
import { buildTerms, normalize, tokenize } from '../text';

// Same cases as model/tests/test_text.py.
describe('text', () => {
  test('normalize lowercases and strips punctuation', () => {
    expect(normalize('  Hôm nay VUI quá!!! :))) ')).toBe('hôm nay vui quá');
  });

  test('normalize composes decomposed Vietnamese', () => {
    const decomposed = 'Buồn'.normalize('NFD');
    expect(decomposed).not.toBe('Buồn');
    expect(normalize(decomposed)).toBe('buồn');
  });

  test('keeps digits and drops emoji', () => {
    expect(tokenize('trễ 40 phút 😡😡')).toEqual(['trễ', '40', 'phút']);
  });

  test('empty text', () => {
    expect(tokenize('   ...!!! ')).toEqual([]);
    expect(buildTerms('')).toEqual([]);
  });

  test('unigrams then bigrams', () => {
    expect(buildTerms('lo lắng quá')).toEqual(['lo', 'lắng', 'quá', 'lo lắng', 'lắng quá']);
    expect(buildTerms('lo lắng quá', 1)).toEqual(['lo', 'lắng', 'quá']);
  });
});

describe('TfidfFeaturizer', () => {
  const spec = {
    type: 'tfidf-syllable-v1' as const,
    ngramMax: 2,
    sublinearTf: true,
    norm: 'l2' as const,
    terms: ['vui', 'buồn', 'vui quá', 'quá'],
    idf: [1.5, 2, 3, 1],
  };

  test('sublinear tf * idf, L2-normalised, unknown terms ignored', () => {
    const f = new TfidfFeaturizer(spec);
    const v = f.transformSparse('vui vui quá xyz');
    // vui: (1+ln2)*1.5, quá: 1*1, "vui quá": 1*3
    const raw = [(1 + Math.log(2)) * 1.5, 3, 1];
    const norm = Math.hypot(...raw);
    expect(v.indices).toEqual([0, 2, 3]);
    v.values.forEach((x, i) => expect(x).toBeCloseTo((raw[i] ?? 0) / norm, 12));
  });

  test('dense vector has vocabulary length; empty text is all zeros', () => {
    const f = new TfidfFeaturizer(spec);
    expect(f.transform('').length).toBe(4);
    expect(Array.from(f.transform(''))).toEqual([0, 0, 0, 0]);
  });

  test('rejects a mismatched spec', () => {
    expect(() => new TfidfFeaturizer({ ...spec, idf: [1] })).toThrow(/corrupt/);
  });
});
