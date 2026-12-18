import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseConfig: FirebaseAppletConfig = { projectId: '' };
if (fs.existsSync(configPath)) {
  firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
}

const PROJECT_ID = firebaseConfig.projectId || process.env.FIREBASE_PROJECT_ID || '';
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';

const OWNER_EMAILS = new Set([
  'twinklenayak9861@gmail.com',
  'twinkle.art.studio.78@gmail.com',
]);

const OWNER_PHONES = new Set([
  '+919861209628',
  '+918480339675',
]);

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

interface VerifiedSession {
  authenticated: boolean;
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  phoneNumber: string | null;
  isOwner: boolean;
  studioOwnerId: string | null;
  role: 'owner' | 'customer' | 'guest';
}

async function verifyBearerToken(authHeader?: string): Promise<VerifiedSession> {
  if (!authHeader || !authHeader.startsWith('Bearer ') || !PROJECT_ID) {
    return {
      authenticated: false,
      uid: null,
      email: null,
      emailVerified: false,
      phoneNumber: null,
      isOwner: false,
      studioOwnerId: null,
      role: 'guest',
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return {
      authenticated: false,
      uid: null,
      email: null,
      emailVerified: false,
      phoneNumber: null,
      isOwner: false,
      studioOwnerId: null,
      role: 'guest',
    };
  }

  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      audience: PROJECT_ID,
    });

    const uid = typeof payload.sub === 'string' ? payload.sub : null;
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
    const emailVerified = payload.email_verified === true;
    const phoneNumber = typeof payload.phone_number === 'string' ? payload.phone_number : null;

    const isOwner = Boolean(
      (email && emailVerified && OWNER_EMAILS.has(email)) ||
      (phoneNumber && OWNER_PHONES.has(phoneNumber)),
    );

    return {
      authenticated: Boolean(uid),
      uid,
      email,
      emailVerified,
      phoneNumber,
      isOwner,
      studioOwnerId: isOwner ? 'twinkle_art_studio_owner' : null,
      role: isOwner ? 'owner' : 'customer',
    };
  } catch {
    return {
      authenticated: false,
      uid: null,
      email: null,
      emailVerified: false,
      phoneNumber: null,
      isOwner: false,
      studioOwnerId: null,
      role: 'guest',
    };
  }
}

const CANONICAL_PUBLIC_URL = 'https://twinkleartstudio78.onrender.com';

function resolvePublicBaseUrl(_req: express.Request): string {
  const configured = process.env.CANONICAL_SITE_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return CANONICAL_PUBLIC_URL;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface FirestoreFieldVal {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
}

interface FirestoreDocument {
  name?: string;
  updateTime?: string;
  fields?: Record<string, FirestoreFieldVal>;
}

async function fetchPublishedProductsForSitemap(): Promise<Array<{ id: string; slug: string; updatedAt?: string }>> {
  if (!PROJECT_ID) return [];
  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(PROJECT_ID)}/databases/${encodeURIComponent(DATABASE_ID)}/documents:runQuery`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'products' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'isPublished' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 200,
        },
      }),
    });
    if (!response.ok) return [];
    const rows = (await response.json()) as Array<{ document?: FirestoreDocument }>;
    const result: Array<{ id: string; slug: string; updatedAt?: string }> = [];
    for (const row of rows) {
      const docItem = row.document;
      const fields = docItem?.fields;
      if (!docItem || !fields) continue;
      if (fields.isPublished?.booleanValue !== true) continue;
      const docId = docItem.name?.split('/').pop() ?? '';
      const slug = fields.slug?.stringValue || docId;
      if (slug) {
        result.push({
          id: docId,
          slug,
          updatedAt: docItem.updateTime,
        });
      }
    }
    return result;
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Twinkle Art Studio' });
  });

  app.get('/api/auth/session', async (req, res) => {
    const session = await verifyBearerToken(req.headers.authorization);
    res.json({
      ...session,
      authCapabilities: {
        googleSignIn: true,
        emailOtpAndPasswordNote:
          'Google Sign-In works immediately. Password reset works if Email/Password sign-in is enabled in Firebase Console.',
        phoneOtpSupportedOnFreeTier: false,
        phoneOtpLimitationReason:
          'Firebase Phone SMS OTP requires Firebase Identity Platform / Blaze billing setup for SMS delivery in India. Both owner phone numbers are stored in the server allowlist for verification if Phone Auth is enabled later.',
      },
    });
  });

  app.get('/api/qr', async (req, res) => {
    try {
      const baseUrl = resolvePublicBaseUrl(req);
      let targetUrl = baseUrl;
      const requestedPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';

      if (requestedPath && requestedPath.startsWith('/') && !requestedPath.startsWith('//')) {
        const lower = requestedPath.toLowerCase();
        const isPrivate =
          lower.startsWith('/owner') ||
          lower.startsWith('/account') ||
          lower.startsWith('/my-orders') ||
          lower.startsWith('/api');
        if (!isPrivate) {
          targetUrl = `${baseUrl}${requestedPath}`;
        }
      }

      const pngBuffer = await QRCode.toBuffer(targetUrl, {
        type: 'png',
        width: 512,
        margin: 2,
        color: {
          dark: '#214B38',
          light: '#F7F2E8',
        },
        errorCorrectionLevel: 'M',
      });

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', 'attachment; filename="twinkle-art-studio-qr.png"');
      }
      res.send(pngBuffer);
    } catch {
      res.status(500).json({ error: 'Unable to generate QR code.' });
    }
  });

  app.get('/api/media/:id', async (req, res) => {
    const mediaId = req.params.id;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(mediaId) || !PROJECT_ID) {
      res.status(400).send('Invalid media identifier');
      return;
    }

    try {
      const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(PROJECT_ID)}/databases/${encodeURIComponent(DATABASE_ID)}/documents/mediaAssets/${encodeURIComponent(mediaId)}`;
      const response = await fetch(endpoint);
      if (!response.ok) {
        res.status(404).send('Media not found');
        return;
      }
      const docItem = (await response.json()) as FirestoreDocument;
      const fields = docItem.fields;
      if (!fields) {
        res.status(404).send('Media not found');
        return;
      }

      const scope = fields.scope?.stringValue ?? 'product';
      const uploadedBy = fields.uploadedBy?.stringValue ?? '';
      if (scope === 'custom_order') {
        const session = await verifyBearerToken(req.headers.authorization);
        if (!session.authenticated || (!session.isOwner && session.uid !== uploadedBy)) {
          res.status(403).send('Forbidden');
          return;
        }
      }

      const dataUrl = fields.dataUrl?.stringValue ?? '';
      const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(404).send('Invalid image data');
        return;
      }

      const mimeType = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Cache-Control',
        scope === 'custom_order' ? 'private, max-age=3600' : 'public, max-age=86400',
      );
      res.send(buffer);
    } catch {
      res.status(500).send('Failed to load media');
    }
  });

  app.get('/api/video/:id', async (req, res) => {
    const videoId = req.params.id;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId) || !PROJECT_ID) {
      res.status(400).send('Invalid video identifier');
      return;
    }

    try {
      const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(PROJECT_ID)}/databases/${encodeURIComponent(DATABASE_ID)}/documents/videoAssets/${encodeURIComponent(videoId)}`;
      const metaResp = await fetch(baseDocUrl);
      if (!metaResp.ok) {
        res.status(404).send('Video not found');
        return;
      }

      const metaDoc = (await metaResp.json()) as FirestoreDocument;
      const metaFields = metaDoc.fields;
      if (!metaFields) {
        res.status(404).send('Video not found');
        return;
      }

      const mimeType = metaFields.mimeType?.stringValue || 'video/mp4';
      const totalChunks = Number(metaFields.totalChunks?.integerValue || '0');
      if (!Number.isFinite(totalChunks) || totalChunks < 1 || totalChunks > 80) {
        res.status(404).send('Invalid video metadata');
        return;
      }

      const chunkIndices = Array.from({ length: totalChunks }, (_, idx) => idx);
      const chunkBuffers: Buffer[] = new Array(totalChunks);

      // Fetch chunks in parallel batches of 10
      for (let offset = 0; offset < chunkIndices.length; offset += 10) {
        const batch = chunkIndices.slice(offset, offset + 10);
        const batchResults = await Promise.all(
          batch.map(async (idx) => {
            const chunkUrl = `${baseDocUrl}/chunks/chunk_${idx}`;
            const chunkResp = await fetch(chunkUrl);
            if (!chunkResp.ok) return null;
            const chunkDoc = (await chunkResp.json()) as FirestoreDocument;
            const b64 = chunkDoc.fields?.data?.stringValue;
            return b64 ? Buffer.from(b64, 'base64') : null;
          }),
        );
        for (let i = 0; i < batch.length; i += 1) {
          const buf = batchResults[i];
          if (!buf) {
            res.status(404).send('Video chunk missing');
            return;
          }
          chunkBuffers[batch[i]] = buf;
        }
      }

      const fullBuffer = Buffer.concat(chunkBuffers);
      const totalLength = fullBuffer.length;
      const rangeHeader = req.headers.range;

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (rangeHeader) {
        const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
        if (match) {
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(totalLength - 1, Number(match[2])) : totalLength - 1;
          if (start >= 0 && start <= end && start < totalLength) {
            const sliced = fullBuffer.subarray(start, end + 1);
            res.status(206);
            res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
            res.setHeader('Content-Length', String(sliced.length));
            res.send(sliced);
            return;
          }
        }
      }

      res.setHeader('Content-Length', String(totalLength));
      res.send(fullBuffer);
    } catch {
      res.status(500).send('Failed to stream video');
    }
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const content = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /owner',
      'Disallow: /owner-login',
      'Disallow: /account',
      'Disallow: /my-orders',
      'Disallow: /api/',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
      '',
    ].join('\n');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(content);
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const staticPaths = [
      '/',
      '/about',
      '/products',
      '/category/jagannath-art',
      '/category/mandala-art',
      '/category/wall-hanging-wall-decor',
      '/category/mirror-art',
      '/category/puja-backdrop',
      '/category/handmade-puja-decor',
      '/category/puja-article',
      '/category/wooden-pidha',
      '/category/diya-stand',
      '/category/handmade-wooden-decor',
      '/category/customised-gifts',
      '/category/crochet-key-rings',
      '/category/thakur-sinhasan',
      '/category/wooden-puja-stool',
      '/category/manabasa-khatuli',
      '/category/odia-wedding-rituals',
      '/category/other-handmade-art-crafts',
      '/design-your-own',
      '/reviews',
      '/contact',
      '/faq',
      '/privacy-policy',
      '/terms-and-conditions',
      '/shipping-returns',
    ];

    const products = await fetchPublishedProductsForSitemap();
    const today = new Date().toISOString().split('T')[0];

    const urlEntries = [
      ...staticPaths.map(
        (route) => `  <url>
    <loc>${escapeXml(`${baseUrl}${route}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route === '/' || route === '/products' ? 'daily' : 'weekly'}</changefreq>
    <priority>${route === '/' ? '1.0' : route === '/products' ? '0.9' : '0.8'}</priority>
  </url>`,
      ),
      ...products.map(
        (p) => `  <url>
    <loc>${escapeXml(`${baseUrl}/product/${encodeURIComponent(p.slug)}`)}</loc>
    <lastmod>${p.updatedAt ? p.updatedAt.split('T')[0] : today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`,
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries.join('\n')}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.RENDER === 'true' && fs.existsSync(path.join(distDir, 'index.html')));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Twinkle Art Studio server running on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
