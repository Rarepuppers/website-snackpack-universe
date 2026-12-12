// One high-entropy, studio-managed reviewer credential. No player account or receipt.
export default {
  async fetch(request, env) {
    const headers = { 'Cache-Control': 'no-store' }
    const respond = status => new Response(null, {status, headers})
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/v1/session') return respond(404)
    if (!/^[0-9a-f]{64}$/.test(env.REVIEW_DIGEST ?? '')) return respond(503)
    if (request.headers.get('content-length') !== '32') return respond(403)
    const code = await request.text()
    if (!/^[a-f0-9]{32}$/.test(code)) return respond(403)
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code)))
    const expected = Uint8Array.from(env.REVIEW_DIGEST.match(/../g), byte=>parseInt(byte,16))
    let mismatch=0
    for (let i=0;i<32;i++) mismatch |= digest[i]^expected[i]
    return respond(mismatch===0 ? 204 : 403)
  },
}
