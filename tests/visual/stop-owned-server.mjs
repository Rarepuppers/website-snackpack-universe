export default async function stopOwnedServer(config) {
  const id = config.webServer?.env?.SP_TEST_SERVER_ID;
  if (!id) return;
  // The server accepts only its own per-run URL. A reused server returns 404.
  await fetch(new URL("/__playwright_shutdown__/" + id, config.webServer.url), {
    method: "POST", signal: AbortSignal.timeout(2000),
  }).catch(() => {}); // Already stopped.
}
