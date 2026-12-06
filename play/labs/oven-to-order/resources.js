export function asset(file) {
  return globalThis.OVEN_ASSETS?.[file] ?? new URL('./assets/' + file, import.meta.url).href;
}
