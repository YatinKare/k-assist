import { handleApiRequest, type ApiDependencies } from './api.ts';
import {
  applySecurityHeaders,
  getAuthenticatedSession,
  LoginRateLimiter,
  validateAdminConfig,
} from './auth.ts';
import type { AdminEnv, WorkerExecutionContext } from './types.ts';
import { renderDashboardHtml, renderLoginHtml, renderUnconfiguredHtml } from './ui.ts';

function htmlResponse(html: string, status = 200): Response {
  const headers = applySecurityHeaders(
    new Headers({ 'Content-Type': 'text/html; charset=utf-8' }),
    { isHtml: true },
  );
  return new Response(html, { status, headers });
}

const TILE_ROUTE_RE = /^\/tiles\/voyager\/(\d{1,2})\/(\d+)\/(\d+)(@2x)?\.png$/;
const CARTO_SUBDOMAINS = ['a', 'b', 'c', 'd'] as const;

async function handleCartoTileProxy(request: Request, env: AdminEnv, pathname: string): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const match = pathname.match(TILE_ROUTE_RE);
  if (!match) {
    return new Response('Not Found', { status: 404 });
  }

  const z = Number.parseInt(match[1], 10);
  const x = Number.parseInt(match[2], 10);
  const y = Number.parseInt(match[3], 10);
  const retina = match[4] ?? '';

  if (!Number.isInteger(z) || z < 4 || z > 18) {
    return new Response('Invalid zoom level', { status: 400 });
  }
  const maxIndex = 2 ** z - 1;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > maxIndex || y > maxIndex) {
    return new Response('Invalid tile coordinates', { status: 400 });
  }

  const apiKey = env.CARTO_BASEMAP_API_KEY?.trim();
  if (!apiKey) {
    return new Response('Tile service not configured', { status: 503 });
  }

  const subdomain = CARTO_SUBDOMAINS[(x + y) % CARTO_SUBDOMAINS.length];
  const upstreamUrl = `https://${subdomain}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}${retina}.png?key=${encodeURIComponent(apiKey)}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: { Accept: 'image/png' },
      // @ts-expect-error Cloudflare Workers fetch cache options
      cf: { cacheTtl: 86_400, cacheEverything: true },
    });

    if (!upstream.ok) {
      return new Response('Upstream tile unavailable', { status: 502 });
    }

    const headers = new Headers({
      'Content-Type': upstream.headers.get('Content-Type') || 'image/png',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    });

    return new Response(method === 'HEAD' ? null : upstream.body, {
      status: 200,
      headers,
    });
  } catch {
    return new Response('Upstream tile error', { status: 502 });
  }
}

export function createAdminHandler(partialDeps?: Partial<ApiDependencies>) {
  const deps: ApiDependencies = {
    rateLimiter: partialDeps?.rateLimiter ?? new LoginRateLimiter(),
    now: partialDeps?.now ?? (() => Date.now()),
    createSupabase: partialDeps?.createSupabase,
  };

  return async function handleRequest(
    request: Request,
    env: AdminEnv,
    _ctx?: WorkerExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    if (pathname.startsWith('/tiles/voyager/')) {
      return handleCartoTileProxy(request, env, pathname);
    }

    if (pathname === '/healthz' || pathname.startsWith('/api/')) {
      return handleApiRequest(request, env, deps);
    }

    if ((pathname === '/' || pathname === '/login') && (method === 'GET' || method === 'HEAD')) {
      const config = validateAdminConfig(env);
      if (!config.ok) {
        return htmlResponse(renderUnconfiguredHtml(), 503);
      }

      const session = await getAuthenticatedSession(request, env, deps.now());
      if (!session) {
        return htmlResponse(renderLoginHtml(), 200);
      }
      return htmlResponse(renderDashboardHtml(session.username), 200);
    }

    return new Response('Not Found', {
      status: 404,
      headers: applySecurityHeaders(new Headers({ 'Content-Type': 'text/plain; charset=utf-8' })),
    });
  };
}

const defaultHandler = createAdminHandler();

export default {
  fetch(request: Request, env: AdminEnv, ctx: WorkerExecutionContext): Promise<Response> {
    return defaultHandler(request, env, ctx);
  },
};
