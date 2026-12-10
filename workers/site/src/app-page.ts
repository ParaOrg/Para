/**
 * The download page (/app/, with its Android link) is kept off the production site until the
 * owner says it is ready: there, its page redirects to the map. Every Preview, staging among them,
 * shows it. Everything else on every host is served from dist/ as built.
 *
 * The switch is the request's host, read here at the edge, not a build flag: production and every
 * Preview are built and deployed from the same dist/, so what CI checks is what serves.
 */

/** The production site's hosts: the custom domain, bare and www, and the Worker's workers.dev name. */
export function isProductionHost(hostname: string): boolean {
  return (
    hostname === 'www.para-commute.org' ||
    hostname === 'para-commute.org' ||
    /^para\.[a-z0-9-]+\.workers\.dev$/.test(hostname)
  );
}

/** Whether an answer at `pathname` is the download page: its HTML, not its pictures or fonts. */
export function isAppPage(pathname: string, contentType: string | null): boolean {
  if (!contentType?.startsWith('text/html')) return false;
  return pathname === '/app' || pathname.startsWith('/app/');
}

/** The slice of the static-assets binding this needs. */
interface Assets {
  fetch: (request: Request) => Promise<Response>;
}

/** Any address but /api/*: the built file, or on the production site a redirect from /app/ to /. */
export async function servePage(request: Request, assets: Assets): Promise<Response> {
  const url = new URL(request.url);
  const response = await assets.fetch(request);
  if (!isProductionHost(url.hostname)) return response;
  if (!isAppPage(url.pathname, response.headers.get('content-type'))) return response;
  await response.body?.cancel();
  return Response.redirect(new URL('/', url).toString(), 302);
}
