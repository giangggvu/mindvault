/**
 * @jest-environment ./jest/onnx-environment.js
 *
 * "Prediction in the app matches Python on 20 sample sentences."
 *
 * Runs the app's own TypeScript featurizer and EmotionClassifier, with the
 * exact classifier.onnx shipped in assets/, through onnxruntime-node (same
 * ONNX Runtime core as onnxruntime-react-native), and compares against the
 * outputs Python wrote in fixtures/parity_cases.json during training.
 */
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { InferenceSession, Tensor } from 'onnxruntime-node';

import featurizerSpec from '../../../assets/model/featurizer.json';
import manifest from '../../../assets/model/manifest.json';
import { EmotionClassifier, type ModelManifest } from '../classifier';
import type { FeaturizerSpec } from '../featurizer';
import { TfidfFeaturizer } from '../featurizer';
import parity from './fixtures/parity_cases.json';

interface ParityCase {
  text: string;
  featureIndices: number[];
  featureValues: number[];
  sklearnProbabilities: number[];
  onnxProbabilities: number[];
  label: string;
}

const cases = parity.cases as ParityCase[];
const ONNX_PATH = join(__dirname, '../../../assets/model/classifier.onnx');

let classifier: EmotionClassifier;

beforeAll(async () => {
  const session = await InferenceSession.create(readFileSync(ONNX_PATH));
  classifier = new EmotionClassifier(
    manifest as ModelManifest,
    featurizerSpec as FeaturizerSpec,
    session,
    Tensor,
  );
});

test('there are exactly 20 parity sentences', () => {
  expect(cases).toHaveLength(20);
});

describe.each(cases.map((c, i) => [i + 1, c] as const))('sentence %i', (_n, c) => {
  test('TF-IDF features match scikit-learn', () => {
    const vec = new TfidfFeaturizer(featurizerSpec as FeaturizerSpec).transformSparse(c.text);
    expect(vec.indices).toEqual(c.featureIndices);
    vec.values.forEach((v, k) => expect(v).toBeCloseTo(c.featureValues[k] ?? NaN, 10));
  });

  test('probabilities and label match Python', async () => {
    const prediction = await classifier.predict(c.text);
    const probs = await classifier.probabilities(c.text);
    expect(prediction.emotion).toBe(c.label);
    probs.forEach((p, k) => {
      // float32 ONNX vs float64 scikit-learn
      expect(Math.abs(p - (c.sklearnProbabilities[k] ?? NaN))).toBeLessThan(1e-4);
      expect(Math.abs(p - (c.onnxProbabilities[k] ?? NaN))).toBeLessThan(1e-5);
    });
  });
});
