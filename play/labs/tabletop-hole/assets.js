const bundled = globalThis.TabletopHoleBundle;
export const assets = bundled ? Promise.resolve(bundled.manifest) :
  fetch(new URL("models.json",import.meta.url)).then(response => {
    if (!response.ok) throw new Error("Asset manifest: " + response.status);
    return response.json();
  });
export const assetURL = file => bundled?.files[file] || new URL(file,import.meta.url).href;
