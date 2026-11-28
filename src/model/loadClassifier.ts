import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import { EmotionClassifier, type ModelManifest } from './classifier';
import type { FeaturizerSpec } from './featurizer';

// To swap in a new model, replace the three files in assets/model/.
import featurizerSpec from '../../assets/model/featurizer.json';
import manifest from '../../assets/model/manifest.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ONNX_MODULE = require('../../assets/model/classifier.onnx') as number;

/** Load the bundled model. Everything is on-device; no network is used. */
export async function loadClassifier(): Promise<EmotionClassifier> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { InferenceSession, Tensor } =
    require('onnxruntime-react-native') as typeof import('onnxruntime-react-native');
  if ((globalThis as { OrtApi?: unknown }).OrtApi === undefined) {
    throw new Error('ONNX Runtime native module is not installed (OrtApi missing)');
  }
  const [asset] = await Asset.loadAsync(ONNX_MODULE);
  if (!asset?.localUri) throw new Error('Could not read the bundled model file');

  // Hand ONNX Runtime the bytes rather than a path, so file:// URI handling
  // differences between Android and iOS do not matter.
  const bytes = new Uint8Array(await new File(asset.localUri).arrayBuffer());
  const session = await InferenceSession.create(bytes);

  return new EmotionClassifier(
    manifest as ModelManifest,
    featurizerSpec as FeaturizerSpec,
    session,
    Tensor,
  );
}
