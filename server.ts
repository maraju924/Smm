import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app, {
  type ServerApiTrafficLog,
  getServerGoogleVerificationToken,
  getServerBlogMetaBySlug,
  resolveLiveRequestOrigin
} from './api/index.ts';
import {
  injectBlogMetaIntoHtml,
  injectRouteSeoIntoHtml
} from './api/lib/seoMeta.ts';

export type { ServerApiTrafficLog };
export { app };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function injectVerificationAndLiveDomainIntoHtml(
  rawHtml: string,
  liveOrigin: string,
  token: string,
  req: Request
): Promise<string> {
  let html = rawHtml;
  const normalizedOrigin = liveOrigin ? liveOrigin.replace(/\/+$/, '') : 'https://smm.khatirajbd.com';
  const liveHost = normalizedOrigin.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  html = html.replace(/https:\/\/smm\.khatirajbd\.com/g, normalizedOrigin);
  if (liveHost) {
    html = html.replace(/smm\.khatirajbd\.com/g, liveHost);
  }

  // Route-level & Blog Article SSR meta injection so every URL has unique title, description & canonical
  try {
    const blogSlugMatch = req.path.match(/^\/blog\/([^/]+)\/?$/i);
    const querySlug = typeof req.query?.slug === 'string' ? req.query.slug.trim() : '';
    const activeSlug = blogSlugMatch ? decodeURIComponent(blogSlugMatch[1]) : querySlug;

    if (activeSlug && (blogSlugMatch || req.query?.tab === 'blog')) {
      const blogMeta = await getServerBlogMetaBySlug(activeSlug);
      if (blogMeta) {
        html = injectBlogMetaIntoHtml(html, normalizedOrigin, {
          ...blogMeta,
          imageUrl: blogMeta.coverImage
        });
      }
    } else if (req.query?.tab) {
      html = injectRouteSeoIntoHtml(html, normalizedOrigin, req.query as Record<string, any>);
    }
  } catch {
    // preserve clean base HTML if route meta lookup fails
  }

  if (!token) return html;
  const safeToken = token.replace(/["'<>]/g, '');
  const metaTag = `<meta name="google-site-verification" content="${safeToken}" />`;
  if (html.includes('name="google-site-verification"')) {
    return html.replace(
      /<meta\s+name=["']google-site-verification["'][^>]*>/i,
      metaTag
    );
  }
  return html.replace('<head>', `<head>\n    ${metaTag}`);
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    // Intercept root & blog HTML requests in dev/preview to inject server-side SEO meta, Live Domain & GSC verification
    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === 'GET' &&
        (req.path === '/' || req.path === '/index.html' || /^\/blog\/[^/]+\/?$/i.test(req.path)) &&
        !req.path.startsWith('/api/')
      ) {
        try {
          const token = await getServerGoogleVerificationToken();
          const liveOrigin = resolveLiveRequestOrigin(req);
          const templatePath = path.join(__dirname, 'index.html');
          let template = fs.readFileSync(templatePath, 'utf-8');
          template = await vite.transformIndexHtml(req.originalUrl, template);
          template = await injectVerificationAndLiveDomainIntoHtml(template, liveOrigin, token, req);
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(template);
          return;
        } catch {
          // fallback to standard vite middleware
        }
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', async (req: Request, res: Response) => {
      const indexPath = path.join(distPath, 'index.html');
      try {
        const token = await getServerGoogleVerificationToken();
        const liveOrigin = resolveLiveRequestOrigin(req);
        if (fs.existsSync(indexPath)) {
          const rawHtml = fs.readFileSync(indexPath, 'utf-8');
          const injected = await injectVerificationAndLiveDomainIntoHtml(rawHtml, liveOrigin, token, req);
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(injected);
          return;
        }
      } catch {
        // fallback to sendFile
      }
      res.sendFile(indexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AmarTrend Server] Full-Stack Express + Firestore Server running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
