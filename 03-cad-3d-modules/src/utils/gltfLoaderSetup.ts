import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

let decoderReady: Promise<void> | null = null;

export async function createConfiguredGltfLoader(): Promise<GLTFLoader> {
  if (!decoderReady) {
    decoderReady = MeshoptDecoder.ready;
  }
  await decoderReady;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}
