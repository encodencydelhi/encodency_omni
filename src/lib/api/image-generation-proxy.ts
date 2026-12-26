interface ProxyOptions {
  backendOrigin: string;
  appBaseUrl?: string;
  production: boolean;
  fetchImpl?: typeof fetch;
}

export const IMAGE_PROXY_MAX_BODY_BYTES = 256 * 1024;

async function readBoundedBody(request: Request): Promise<string | null> {
  const length = request.headers.get('content-length');
  if (
    length &&
    (!/^\d+$/.test(length) || Number(length) > IMAGE_PROXY_MAX_BODY_BYTES)
  )
    return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > IMAGE_PROXY_MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } finally {
    reader.releaseLock();
  }
}

/** Keep the caller's CSRF provenance; never manufacture a trusted Origin for forwarded cookies. */
export async function proxyImageGeneration(
  request: Request,
  options: ProxyOptions,
): Promise<Response> {
  let expectedOrigin: string;
  try {
    if (options.production && !options.appBaseUrl)
      throw new Error('APP_BASE_URL required');
    const configured = new URL(options.appBaseUrl || request.url);
    if (
      !['http:', 'https:'].includes(configured.protocol) ||
      configured.username ||
      configured.password
    )
      throw new Error('Invalid APP_BASE_URL');
    expectedOrigin = configured.origin;
  } catch {
    return Response.json(
      { message: 'Image generation proxy is not configured.' },
      { status: 503 },
    );
  }
  const originHeader = request.headers.get('origin');
  const source = originHeader ?? request.headers.get('referer');
  let sourceOrigin: string;
  try {
    if (!source) throw new Error('Missing source');
    const parsed = new URL(source);
    if (
      parsed.origin !== expectedOrigin ||
      parsed.username ||
      parsed.password ||
      (originHeader !== null && source !== parsed.origin)
    )
      throw new Error('Untrusted source');
    sourceOrigin = parsed.origin;
  } catch {
    return Response.json({ message: 'CSRF check failed' }, { status: 403 });
  }
  let body: unknown;
  try {
    const text = await readBoundedBody(request);
    if (text === null)
      return Response.json(
        { message: 'Request body is too large.' },
        { status: 413 },
      );
    body = JSON.parse(text);
  } catch {
    return Response.json({ message: 'Invalid JSON body.' }, { status: 400 });
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Origin: sourceOrigin,
  };
  for (const key of ['cookie', 'x-company-id', 'x-client-id']) {
    const value = request.headers.get(key);
    if (value) headers[key] = value;
  }
  try {
    const response = await (options.fetchImpl ?? fetch)(
      `${options.backendOrigin.replace(/\/$/, '')}/api/v1/ai/generate-image`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
        redirect: 'error',
      },
    );
    const payload: unknown = await response.json();
    return Response.json(payload, {
      status: response.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json(
      { message: 'The image service could not be reached. Try again later.' },
      { status: 502 },
    );
  }
}
