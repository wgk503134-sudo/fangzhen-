import { WebIO, type Transform } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import {
  dedup,
  flatten,
  join,
  meshopt,
  prune,
  quantize,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

export interface GlbCompressResult {
  buffer: ArrayBuffer;
  ratioPercent: number;
  ratioOk: boolean;
  method: string;
}

let ioReady: Promise<WebIO> | null = null;

async function getIo(): Promise<WebIO> {
  if (!ioReady) {
    ioReady = (async () => {
      await MeshoptEncoder.ready;
      await MeshoptDecoder.ready;
      return new WebIO()
        .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression])
        .registerDependencies({
          'meshopt.encoder': MeshoptEncoder,
          'meshopt.decoder': MeshoptDecoder,
        });
    })();
  }
  return ioReady;
}

interface PipelineStep {
  name: string;
  transforms: Transform[];
}

function buildPipelines(): PipelineStep[] {
  const meshoptMedium = meshopt({
    encoder: MeshoptEncoder,
    level: 'medium',
    quantizePosition: 14,
    quantizeNormal: 10,
    quantizeTexcoord: 12,
    quantizeColor: 8,
  });
  const meshoptHigh = meshopt({
    encoder: MeshoptEncoder,
    level: 'high',
    quantizePosition: 14,
    quantizeNormal: 10,
    quantizeTexcoord: 12,
    quantizeColor: 8,
  });
  const quantizeHigh = quantize({
    quantizePosition: 14,
    quantizeNormal: 10,
    quantizeTexcoord: 12,
    quantizeColor: 8,
  });
  const quantizeMedium = quantize({
    quantizePosition: 13,
    quantizeNormal: 10,
    quantizeTexcoord: 11,
    quantizeColor: 8,
  });

  return [
    {
      name: 'meshopt-medium',
      transforms: [dedup(), weld(), prune(), flatten(), join({ keepNamed: true }), meshoptMedium],
    },
    {
      name: 'meshopt-high',
      transforms: [dedup(), weld(), prune(), flatten(), join({ keepNamed: true }), meshoptHigh],
    },
    {
      name: 'quantize+join',
      transforms: [dedup(), weld(), prune(), flatten(), join({ keepNamed: true }), quantizeHigh],
    },
    {
      name: 'quantize-aggressive',
      transforms: [dedup(), weld(), prune(), flatten(), join({ keepNamed: false }), quantizeMedium],
    },
    {
      name: 'dedup-weld-prune',
      transforms: [dedup(), weld(), prune()],
    },
  ];
}

/**
 * 对 GLB 二进制做 lossless-friendly 压缩，目标体积 ≤ originalSize * targetMaxRatio。
 * 优先 meshopt（KHR/EXT_meshopt_compression），小文件自动回退到量化与合并网格。
 */
export async function compressGlbBuffer(
  sourceBuffer: ArrayBuffer,
  targetMaxRatio = 0.8,
): Promise<GlbCompressResult> {
  const originalSize = sourceBuffer.byteLength;
  const targetSize = Math.floor(originalSize * targetMaxRatio);
  const io = await getIo();
  const sourceBytes = new Uint8Array(sourceBuffer);

  let best: { bytes: Uint8Array; name: string } | null = null;

  for (const pipeline of buildPipelines()) {
    let doc;
    try {
      doc = await io.readBinary(sourceBytes);
      await doc.transform(...pipeline.transforms);
      const out = await io.writeBinary(doc);
      if (out.byteLength <= targetSize) {
        const ratioPercent = Math.round((out.byteLength / originalSize) * 1000) / 10;
        return {
          buffer: out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer,
          ratioPercent,
          ratioOk: true,
          method: pipeline.name,
        };
      }
      if (!best || out.byteLength < best.bytes.byteLength) {
        best = { bytes: out, name: pipeline.name };
      }
    } catch {
      // 尝试下一套管线
    }
  }

  if (best) {
    const ratioPercent = Math.round((best.bytes.byteLength / originalSize) * 1000) / 10;
    return {
      buffer: best.bytes.buffer.slice(
        best.bytes.byteOffset,
        best.bytes.byteOffset + best.bytes.byteLength,
      ) as ArrayBuffer,
      ratioPercent,
      ratioOk: ratioPercent <= 80,
      method: best.name,
    };
  }

  return {
    buffer: sourceBuffer,
    ratioPercent: 100,
    ratioOk: false,
    method: 'none',
  };
}
