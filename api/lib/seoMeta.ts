/**
 * Server-Side Blog Meta Tag & JSON-LD Article Schema Injection
 * Ensures Facebook, WhatsApp, Telegram, and Google crawlers see real article
 * title, description, thumbnail, and canonical URL for /blog/:slug routes.
 */

export interface BlogSeoSnapshot {
  slug: string;
  title: string;
  description: string;
  imageUrl?: string;
  publishedAt?: number;
  updatedAt?: number;
  author?: string;
  keywords?: string[];
}

function escapeAttr(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectBlogMetaIntoHtml(
  rawHtml: string,
  liveOrigin: string,
  blog: BlogSeoSnapshot
): string {
  const origin = (liveOrigin || 'https://smm.khatirajbd.com').replace(/\/+$/, '');
  const canonicalUrl = `${origin}/blog/${encodeURIComponent(blog.slug)}`;
  const safeTitle = `${blog.title} | বুস্ট লাগবে`;
  const safeDesc = (blog.description || blog.title).slice(0, 160);
  const safeImage = blog.imageUrl && /^https?:\/\//i.test(blog.imageUrl)
    ? blog.imageUrl
    : `${origin}/logo-512x512.png`;

  let html = rawHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(safeTitle)}</title>`);
  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeAttr(safeDesc)}" />`
  );
  html = html.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="article" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${escapeAttr(safeTitle)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeAttr(safeDesc)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${escapeAttr(safeImage)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${escapeAttr(safeTitle)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escapeAttr(safeDesc)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${escapeAttr(safeImage)}" />`
  );

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: blog.title,
    description: safeDesc,
    image: [safeImage],
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    author: {
      '@type': 'Organization',
      name: blog.author || 'বুস্ট লাগবে Editorial Team',
    },
    publisher: {
      '@type': 'Organization',
      name: 'বুস্ট লাগবে (smm.khatirajbd.com)',
      logo: {
        '@type': 'ImageObject',
        url: `${origin}/logo-512x512.png`,
      },
    },
    datePublished: new Date(blog.publishedAt || Date.now()).toISOString(),
    dateModified: new Date(blog.updatedAt || blog.publishedAt || Date.now()).toISOString(),
    keywords: (blog.keywords || []).join(', '),
  };

  const ldScript = `<script id="blog-article-ld" type="application/ld+json">${JSON.stringify(articleLd).replace(/</g, '\\u003c')}</script>`;
  html = html.replace('</head>', `    ${ldScript}\n  </head>`);
  return html;
}
