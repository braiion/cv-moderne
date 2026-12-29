import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Unpacks the models, which are written with EXT_meshopt_compression (format of meshoptimizer, by Arseny Kapoulkine, MIT).
 * The decoder that comes with three is a WebAssembly module: a page whose security policy leaves out `wasm-unsafe-eval`
 * cannot start it. This one is plain JavaScript and reads what our files hold: attributes, triangles and packed normals.
 */

const zigzag = (value: number) => (value >>> 1) ^ -(value & 1);

/** Attributes: every byte of a vertex is a difference with the same byte of the previous one, stored in groups of 16. */
function decodeAttributes(target: Uint8Array, count: number, stride: number, source: Uint8Array) {
  const blockSize = Math.min((8192 / stride) & ~15, 256);
  const previous = source.slice(source.length - stride);
  let at = 1;
  for (let start = 0; start < count; start += blockSize) {
    const size = Math.min(count - start, blockSize);
    const groups = (size + 15) >> 4;
    for (let byte = 0; byte < stride; byte++) {
      const header = at;
      let value = previous[byte];
      let to = start * stride + byte;
      at += (groups + 3) >> 2;
      for (let group = 0; group < groups; group++) {
        const kept = Math.min(16, size - group * 16);
        const mode = (source[header + (group >> 2)] >> ((group & 3) << 1)) & 3;
        if (mode === 0) {
          for (let index = 0; index < kept; index++, to += stride) target[to] = value;
        } else if (mode === 3) {
          for (let index = 0; index < kept; index++, to += stride) target[to] = value = (value + zigzag(source[at + index])) & 255;
          at += 16;
        } else {
          // Two or four bits each; the highest value says that a whole byte follows.
          const bits = mode << 1;
          const full = (1 << bits) - 1;
          const packed = at;
          at += bits << 1;
          for (let index = 0; index < 16; index++) {
            const bit = index * bits;
            let delta = (source[packed + (bit >> 3)] >> (8 - bits - (bit & 7))) & full;
            if (delta === full) delta = source[at++];
            if (index >= kept) continue;
            target[to] = value = (value + zigzag(delta)) & 255;
            to += stride;
          }
        }
      }
      previous[byte] = value;
    }
  }
}

/** Triangles: each one reuses a recent edge or recent vertices, kept in two rings of 16. */
function decodeTriangles(target: Uint16Array | Uint32Array, count: number, source: Uint8Array) {
  const edges = new Uint32Array(32);
  const vertices = new Uint32Array(16);
  let edge = 0;
  let vertex = 0;
  let next = 0;
  let last = 0;
  let code = 1;
  let data = 1 + count / 3;
  const table = source.length - 16;
  const far = () => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = source[data++];
      value |= (byte & 127) << shift;
      if (byte < 128) return (last += zigzag(value));
    }
  };
  const keep = (index: number) => { vertices[vertex++ & 15] = index; return index; };
  const keepEdge = (from: number, to: number) => { edges[edge << 1] = from; edges[(edge << 1) | 1] = to; edge = (edge + 1) & 15; };

  for (let at = 0; at < count; at += 3) {
    const high = source[code] >> 4;
    const low = source[code++] & 15;
    let a: number;
    let b: number;
    let c: number;
    if (high < 15) {
      const recent = ((edge - 1 - high) & 15) << 1;
      a = edges[recent];
      b = edges[recent | 1];
      if (low === 0) c = keep(next++);
      else if (low < 13) c = vertices[(vertex - 1 - low) & 15];
      else c = keep(low === 15 ? far() : low === 13 ? --last : ++last);
      keepEdge(c, b);
      keepEdge(a, c);
    } else {
      const pair = low < 14 ? source[table + low] : source[data++];
      if (low >= 14 && pair === 0) next = 0;
      const second = pair >> 4;
      const third = pair & 15;
      const from = vertex;
      const read = (nibble: number) => (nibble === 0 ? next++ : nibble === 15 && low >= 14 ? far() : vertices[(from - nibble) & 15]);
      a = low === 15 ? far() : next++;
      b = read(second);
      c = read(third);
      keep(a);
      if (second === 0 || (second === 15 && low >= 14)) keep(b);
      if (third === 0 || (third === 15 && low >= 14)) keep(c);
      keepEdge(b, a);
      keepEdge(c, b);
      keepEdge(a, c);
    }
    target[at] = a;
    target[at + 1] = b;
    target[at + 2] = c;
  }
}

/** Normals and tangents: two coordinates on an octahedron, brought back to a unit vector. */
function unpackNormals(values: Int8Array | Int16Array, most: number) {
  for (let at = 0; at < values.length; at += 4) {
    const one = values[at + 2];
    let x = values[at] / one;
    let y = values[at + 1] / one;
    const z = 1 - Math.abs(x) - Math.abs(y);
    const fold = Math.max(-z, 0);
    x += x >= 0 ? -fold : fold;
    y += y >= 0 ? -fold : fold;
    const scale = most / Math.sqrt(x * x + y * y + z * z);
    values[at] = Math.round(x * scale);
    values[at + 1] = Math.round(y * scale);
    values[at + 2] = Math.round(z * scale);
  }
}

/** Takes the place of MeshoptDecoder in GLTFLoader, which only calls the function below: hence the type. */
export const modelDecoder = {
  supported: true,
  async decodeGltfBufferAsync(count: number, stride: number, source: Uint8Array, mode: string, filter?: string) {
    const target = new Uint8Array(count * stride);
    if (mode === "TRIANGLES") {
      decodeTriangles(stride === 2 ? new Uint16Array(target.buffer) : new Uint32Array(target.buffer), count, source);
      return target;
    }
    if (mode !== "ATTRIBUTES" || source[0] !== 0xa0) throw new Error(`Unknown model data: ${mode}`);
    decodeAttributes(target, count, stride, source);
    if (filter === "OCTAHEDRAL") {
      if (stride === 4) unpackNormals(new Int8Array(target.buffer), 127);
      else unpackNormals(new Int16Array(target.buffer), 32767);
    } else if (filter && filter !== "NONE") {
      throw new Error(`Unknown model filter: ${filter}`);
    }
    return target;
  },
} as unknown as Parameters<GLTFLoader["setMeshoptDecoder"]>[0];
