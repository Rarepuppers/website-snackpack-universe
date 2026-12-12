// The native game exporter supplies the packaged WebP bytes here.
const bundledWebp = {};
const artworkUrls = new Map();

export function artworkUrl(path) {
  const encoded = bundledWebp[path];
  if (!encoded) return path;
  if (!artworkUrls.has(path)) {
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    const image = new Blob([bytes], { type:'image/webp' });
    artworkUrls.set(path, URL.createObjectURL(image));
  }
  return artworkUrls.get(path);
}
