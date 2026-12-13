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
