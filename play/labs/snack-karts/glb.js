export function readGLB(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 ||
      view.getUint32(8, true) !== buffer.byteLength ||
      view.getUint32(16, true) !== 0x4e4f534a) throw new Error('Invalid glTF 2.0 GLB header');
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  const binHeader = 20 + jsonLength;
  if (view.getUint32(binHeader + 4, true) !== 0x004e4942 ||
      binHeader + 8 + view.getUint32(binHeader, true) !== buffer.byteLength) {
    throw new Error('Expected one embedded binary GLB chunk');
  }
  const components = {
    5121: [Uint8Array, 255], 5123: [Uint16Array, 65535],
    5125: [Uint32Array, 4294967295], 5126: [Float32Array, 1],
  };
  function accessor(id) {
    const a = json.accessors[id];
    const packed = json.bufferViews[a.bufferView];
    const [ArrayType, limit] = components[a.componentType];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    if (!size || a.sparse || packed.buffer !== 0 ||
        (packed.byteStride && packed.byteStride !== size * ArrayType.BYTES_PER_ELEMENT)) {
      throw new Error('Expected a tightly packed dense accessor');
    }
    const data = new ArrayType(buffer, binHeader + 8 + (packed.byteOffset ?? 0) + (a.byteOffset ?? 0),
      a.count * size);
    return { data, size, limit, normalized: !!a.normalized };
  }
  return { json, accessor };
}
