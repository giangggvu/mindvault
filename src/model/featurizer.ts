import { buildTerms } from './text';

/** Shape of assets/model/featurizer.json, written by model/mindvault_model/pipeline.py. */
export interface FeaturizerSpec {
  type: 'tfidf-syllable-v1';
  ngramMax: number;
  sublinearTf: boolean;
  norm: 'l2';
  terms: string[];
  idf: number[];
}

export interface SparseVector {
  /** Sorted ascending. */
  indices: number[];
  values: number[];
  size: number;
}

/**
 * Re-implementation of scikit-learn's TfidfVectorizer.transform for the exact
 * settings we train with: sublinear tf (1 + ln count), smooth idf, L2 norm.
 */
export class TfidfFeaturizer {
  private readonly index: Map<string, number>;

  constructor(private readonly spec: FeaturizerSpec) {
    if (spec.type !== 'tfidf-syllable-v1') {
      throw new Error(`Unsupported featurizer type: ${String(spec.type)}`);
    }
    if (spec.terms.length !== spec.idf.length) {
      throw new Error('featurizer.json is corrupt: terms and idf lengths differ');
    }
    this.index = new Map(spec.terms.map((term, i) => [term, i]));
  }

  get size(): number {
    return this.spec.terms.length;
  }

  transformSparse(text: string): SparseVector {
    const counts = new Map<number, number>();
    for (const term of buildTerms(text, this.spec.ngramMax)) {
      const i = this.index.get(term);
      if (i !== undefined) counts.set(i, (counts.get(i) ?? 0) + 1);
    }

    const indices = [...counts.keys()].sort((a, b) => a - b);
    const values = indices.map((i) => {
      const count = counts.get(i) ?? 0;
      const tf = this.spec.sublinearTf ? 1 + Math.log(count) : count;
      return tf * (this.spec.idf[i] ?? 0);
    });

    const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0));
    return {
      indices,
      values: norm > 0 ? values.map((v) => v / norm) : values,
      size: this.size,
    };
  }

  /** Dense float32 vector, ready to be wrapped in an ONNX tensor. */
  transform(text: string): Float32Array {
    const { indices, values } = this.transformSparse(text);
    const dense = new Float32Array(this.size);
    indices.forEach((i, k) => {
      dense[i] = values[k] ?? 0;
    });
    return dense;
  }
}
