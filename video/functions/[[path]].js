/**
 * Cloudflare Pages Function for zhuangzi-videos.pages.dev
 *
 * Cloudflare Pages static assets return HTTP 200 even when a client sends a
 * `Range` header, which breaks iOS Safari <video> playback (Safari sends
 * `Range: bytes=0-1` and requires `206 Partial Content` + `Accept-Ranges: bytes`).
 *
 * Because `env.ASSETS.fetch()` streams bodies without exposing `Content-Length`
 * inside the Worker runtime, we look up exact byte lengths from `/sizes.json`
 * (cached per isolate) and stream-slice the requested range, cancelling the
 * upstream reader as soon as the range ends.
 */

let cachedSizes = null;

async function getSizes(env, origin) {
  if (cachedSizes) return cachedSizes;
  try {
    const r = await env.ASSETS.fetch(new Request(`${origin}/sizes.json`));
    if (r.ok) {
      const data = await r.json();
      if (data && typeof data === "object") {
        cachedSizes = data;
        return cachedSizes;
      }
    }
  } catch {
    // Fall through to empty map; do not cache failed/canceled lookups.
  }
  return {};
}

function matchesIfRange(ifRangeHeader, responseHeaders) {
  const value = ifRangeHeader.trim();
  if (!value) return false;
  if (value.startsWith("W/") || value.startsWith("w/")) {
    return false;
  }
  if (value.startsWith('"')) {
    const etag = responseHeaders.get("ETag")?.trim();
    return Boolean(etag && !etag.startsWith("W/") && !etag.startsWith("w/") && etag === value);
  }
  const lastModified = responseHeaders.get("Last-Modified");
  if (!lastModified) return false;
  const reqTime = Date.parse(value);
  const resTime = Date.parse(lastModified);
  return Number.isFinite(reqTime) && Number.isFinite(resTime) && reqTime === resTime;
}

function parseRange(rangeHeader, total) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;

  const [, startStr, endStr] = match;
  let start;
  let end;

  if (startStr === "" && endStr === "") return null;
  if (startStr === "") {
    const suffix = Number(endStr);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(startStr);
    end = endStr === "" ? total - 1 : Math.min(Number(endStr), total - 1);
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= total) {
    return { invalid: true };
  }
  return { start, end };
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  if (!url.pathname.toLowerCase().endsWith(".mp4")) {
    return env.ASSETS.fetch(request);
  }

  if (request.method === "HEAD") {
    const headRes = await env.ASSETS.fetch(request);
    const headers = new Headers(headRes.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    return new Response(null, { status: headRes.status, headers });
  }

  const rangeHeader = request.headers.get("Range");
  if (request.method !== "GET" || !rangeHeader) {
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    return new Response(res.body, { status: res.status, headers });
  }

  const assetRes = await env.ASSETS.fetch(new Request(request.url, { method: "GET" }));
  if (!assetRes.ok || !assetRes.body) {
    return assetRes;
  }

  const ifRangeHeader = request.headers.get("If-Range");
  if (ifRangeHeader && !matchesIfRange(ifRangeHeader, assetRes.headers)) {
    const headers = new Headers(assetRes.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    return new Response(assetRes.body, { status: assetRes.status, headers });
  }

  const fileName = url.pathname.replace(/^\/+/, "");
  let total = Number(assetRes.headers.get("Content-Length") || 0);
  if (!total) {
    const sizes = await getSizes(env, url.origin);
    total = Number(sizes[fileName] || 0);
  }

  // Fallback if file not yet listed in sizes.json
  if (!total) {
    const buf = new Uint8Array(await assetRes.arrayBuffer());
    total = buf.byteLength;
    const parsed = parseRange(rangeHeader, total);
    if (!parsed || parsed.invalid) {
      return new Response(null, {
        status: 416,
        headers: {
          "Content-Range": `bytes */${total}`,
          "Accept-Ranges": "bytes",
          "Access-Control-Allow-Origin": "*",
          "Cross-Origin-Resource-Policy": "cross-origin",
        },
      });
    }
    const slice = buf.subarray(parsed.start, parsed.end + 1);
    const headers = new Headers(assetRes.headers);
    headers.set("Content-Range", `bytes ${parsed.start}-${parsed.end}/${total}`);
    headers.set("Content-Length", String(slice.byteLength));
    headers.set("Accept-Ranges", "bytes");
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    return new Response(slice, { status: 206, headers });
  }

  const parsed = parseRange(rangeHeader, total);
  if (!parsed || parsed.invalid) {
    await assetRes.body.cancel();
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${total}`,
        "Accept-Ranges": "bytes",
        "Access-Control-Allow-Origin": "*",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    });
  }

  const { start, end } = parsed;
  const length = end - start + 1;
  const reader = assetRes.body.getReader();
  let offset = 0;

  const slicedStream = new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        const chunkStart = offset;
        const chunkEnd = offset + value.byteLength - 1;
        offset += value.byteLength;

        if (chunkEnd < start) {
          continue;
        }

        const sliceStart = Math.max(0, start - chunkStart);
        const sliceEnd = Math.min(value.byteLength, end - chunkStart + 1);
        controller.enqueue(value.subarray(sliceStart, sliceEnd));

        if (chunkEnd >= end) {
          await reader.cancel();
          controller.close();
        }
        return;
      }
    },
    async cancel() {
      await reader.cancel();
    },
  });

  const headers = new Headers(assetRes.headers);
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(length));
  headers.set("Accept-Ranges", "bytes");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");

  return new Response(slicedStream, { status: 206, headers });
}
