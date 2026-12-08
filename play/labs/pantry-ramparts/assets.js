export function assetURL(path) {
  return new URL(path,document.baseURI).href;
}

export async function loadAsset(path,format='arrayBuffer') {
  const response=await fetch(assetURL(path));
  if (!response.ok) throw new Error(`Unable to load ${path} (${response.status})`);
  return response[format]();
}
