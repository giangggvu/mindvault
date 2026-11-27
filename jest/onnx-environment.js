/**
 * Node test environment that shares typed-array constructors with the host
 * realm. onnxruntime-node creates output tensors with the host's Float32Array,
 * while code inside Jest's sandbox would otherwise see a different
 * Float32Array, so `instanceof` checks in onnxruntime-common fail.
 */
const { TestEnvironment } = require('jest-environment-node');

const SHARED = [
  'ArrayBuffer',
  'Int8Array',
  'Uint8Array',
  'Int16Array',
  'Uint16Array',
  'Int32Array',
  'Uint32Array',
  'Float32Array',
  'Float64Array',
  'BigInt64Array',
  'BigUint64Array',
];

class OnnxEnvironment extends TestEnvironment {
  constructor(config, context) {
    super(config, context);
    for (const name of SHARED) this.global[name] = globalThis[name];
  }
}

module.exports = OnnxEnvironment;
