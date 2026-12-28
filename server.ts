import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app, {
  ServerApiTrafficLog,
  getServerGoogleVerificationToken,
  resolveLiveRequestOrigin,
  getServerBlogMetaBySlug,
} from './api/index';
import { injectBlogMetaIntoHtml } from './api/lib/seoMeta';

export type { ServerApiTrafficLog };
export { app };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function injectVerificationAndLiveDomainIntoHtml(
  rawHtml: string,
  liveOrigin: string,
  token: string
): string {
  let html = rawHtml;
  if (liveOrigin) {
    html = html.replace(/https:\/\/boostlagbe\.com/g, liveOrigin.replace(/\/+$/, ''));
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

async function applyHtmlTransforms(req: Request, rawHtml: string): Promise<string> {
  const token = await getServerGoogleVerificationToken();
  const liveOrigin = resolveLiveRequestOrigin(req);
  let html = injectVerificationAndLiveDomainIntoHtml(rawHtml, liveOrigin, token);

  const blogMatch = req.path.match(/^\/blog\/([^/]+)\/?$/i);
  if (blogMatch && blogMatch[1]) {
    const slug = decodeURIComponent(blogMatch[1]);
    const blogMeta = await getServerBlogMetaBySlug(slug);
    if (blogMeta) {
      html = injectBlogMetaIntoHtml(html, liveOrigin, {
        ...blogMeta,
        imageUrl: blogMeta.coverImage,
      });
    }
  }
  return html;
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    // Intercept root and /blog/:slug HTML requests in dev/preview for live domain, GSC & blog SSR meta injection
    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === 'GET' &&
        (req.path === '/' || req.path === '/index.html' || /^\/blog\/[^/]+\/?$/i.test(req.path)) &&
        !req.path.startsWith('/api/')
      ) {
        try {
          const templatePath = path.join(__dirname, 'index.html');
          let template = fs.readFileSync(templatePath, 'utf-8');
          template = await vite.transformIndexHtml(req.originalUrl, template);
          template = await applyHtmlTransforms(req, template);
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
        if (fs.existsSync(indexPath)) {
          const rawHtml = fs.readFileSync(indexPath, 'utf-8');
          const injected = await applyHtmlTransforms(req, rawHtml);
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
    console.log(`[Boostlagbe Server] Full-Stack Express + Firestore Server running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
