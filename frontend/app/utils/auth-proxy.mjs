// Keep transport failures out of Next's rewrite handler, which returns plain HTTP 500.
export async function proxyAuth(request, path, { fetchImpl = globalThis.fetch, backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000/api' } = {}) {
  try {
    const upstream = await fetchImpl(`${backendUrl.replace(/\/$/, '')}/${path}`, {
      method: request.method,
      // Do not reuse an idle socket from before a backend restart (node --watch).
      // A login cannot safely be replayed after such a socket drops its response.
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      ...(request.method === 'POST' ? { body: await request.text() } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
      redirect: 'error'
    });
    const body = await upstream.text();
    // Reject HTML/empty proxy errors instead of passing them to the login form.
    JSON.parse(body);
    return new Response(body, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
  } catch {
    // Never replay credentials: a lost response may already have committed a login.
    return Response.json({ message: 'Server login sedang tidak tersedia. Silakan coba lagi beberapa saat lagi, tanpa perlu refresh halaman.' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' }
    });
  }
}
