import type { InferenceSession, Tensor } from 'onnxruntime-common';

import { EMOTIONS, type Emotion, isEmotion } from '@/domain/emotions';

import { type FeaturizerSpec, TfidfFeaturizer } from './featurizer';

/** Shape of assets/model/manifest.json. */
export interface ModelManifest {
  schemaVersion: 1;
  modelVersion: string;
  dataset: string;
  labels: string[];
  featurizer: { type: string; file: string };
  classifier: { file: string; input: string; output: string };
  metrics: { macroF1: number; baselineMacroF1: number; accuracy: number } | null;
}

export interface Prediction {
  emotion: Emotion;
  confidence: number;
  /** Probability per emotion, in EMOTIONS order. */
  probabilities: Record<Emotion, number>;
}

type TensorConstructor = new (
  type: 'float32',
  data: Float32Array,
  dims: readonly number[],
) => Tensor;

/**
 * Text -> TF-IDF vector (TypeScript) -> logistic regression (ONNX).
 *
 * The ONNX runtime is injected so the same class runs on the phone
 * (onnxruntime-react-native) and in Jest (onnxruntime-node).
 * Version 2 of the model only needs a new classifier.onnx (+ featurizer).
 */
export class EmotionClassifier {
  private readonly featurizer: TfidfFeaturizer;
  private readonly labels: Emotion[];

  constructor(
    readonly manifest: ModelManifest,
    featurizerSpec: FeaturizerSpec,
    private readonly session: InferenceSession,
    private readonly TensorCtor: TensorConstructor,
  ) {
    if (manifest.schemaVersion !== 1) {
      throw new Error(`Unsupported model manifest version ${String(manifest.schemaVersion)}`);
    }
    if (!manifest.labels.every(isEmotion) || manifest.labels.length !== EMOTIONS.length) {
      throw new Error(`Model labels do not match the app: ${manifest.labels.join(', ')}`);
    }
    this.labels = manifest.labels;
    this.featurizer = new TfidfFeaturizer(featurizerSpec);
  }

  featurize(text: string): Float32Array {
    return this.featurizer.transform(text);
  }

  async probabilities(text: string): Promise<number[]> {
    const { input, output } = this.manifest.classifier;
    const features = this.featurize(text);
    const tensor = new this.TensorCtor('float32', features, [1, features.length]);
    // Fetch only the probabilities (skips the int64 "label" output).
    const result = await this.session.run({ [input]: tensor }, [output]);
    const out = result[output];
    if (!out) throw new Error(`Model has no output named "${output}"`);
    return Array.from(out.data as Float32Array, Number);
  }

  async predict(text: string): Promise<Prediction> {
    const probs = await this.probabilities(text);
    const probabilities = Object.fromEntries(EMOTIONS.map((e) => [e, 0])) as Record<
      Emotion,
      number
    >;
    let best = 0;
    probs.forEach((p, i) => {
      const label = this.labels[i];
      if (label) probabilities[label] = p;
      if (p > (probs[best] ?? -1)) best = i;
    });
    const emotion = this.labels[best] ?? 'other';
    return { emotion, confidence: probs[best] ?? 0, probabilities };
  }
}
