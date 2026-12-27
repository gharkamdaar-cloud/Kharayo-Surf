import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase projectId for ID token audience/issuer verification
let firebaseProjectId = '';
try {
  const cfgRaw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(cfgRaw) as { projectId?: string };
  firebaseProjectId = typeof cfg.projectId === 'string' ? cfg.projectId.trim() : '';
} catch {
  firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
}

interface ServerDiamondPack {
  id: 'pouch' | 'bag' | 'chest' | 'vault';
  name: string;
  diamonds: number;
  priceNpr: number;
}

const DIAMOND_PACKS: Readonly<Record<string, ServerDiamondPack>> = {
  pouch: { id: 'pouch', name: 'Starter Pouch', diamonds: 10, priceNpr: 50 },
  bag: { id: 'bag', name: 'Explorer Bag', diamonds: 25, priceNpr: 110 },
  chest: { id: 'chest', name: 'Treasure Box', diamonds: 60, priceNpr: 240 },
  vault: { id: 'vault', name: 'Royal Vault', diamonds: 140, priceNpr: 499 },
};

const ESEWA_UAT_FORM_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
const ESEWA_PROD_FORM_URL = 'https://epay.esewa.com.np/api/epay/main/v2/form';
const ESEWA_UAT_STATUS_URL = 'https://rc.esewa.com.np/api/epay/transaction/status/';
const ESEWA_PROD_STATUS_URL = 'https://epay.esewa.com.np/api/epay/transaction/status/';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

function getEsewaConfig() {
  const productCode = (process.env.ESEWA_PRODUCT_CODE || '').trim();
  const secretKey = (process.env.ESEWA_SECRET_KEY || '').trim();
  const envRaw = (process.env.ESEWA_ENV || 'uat').trim().toLowerCase();
  const env: 'uat' | 'prod' = envRaw === 'prod' ? 'prod' : 'uat';
  const displayId = (process.env.ESEWA_MERCHANT_ID || '').trim().slice(0, 40);
  const accountName = (process.env.ESEWA_ACCOUNT_NAME || '').trim().slice(0, 60);

  return {
    productCode,
    secretKey,
    env,
    displayId,
    accountName,
    gatewayEnabled: Boolean(productCode && secretKey),
    formUrl: env === 'prod' ? ESEWA_PROD_FORM_URL : ESEWA_UAT_FORM_URL,
    statusUrl: env === 'prod' ? ESEWA_PROD_STATUS_URL : ESEWA_UAT_STATUS_URL,
  };
}

function getBankConfig() {
  const bankName = (process.env.BANK_NAME || '').trim().slice(0, 80);
  const bankAccountName = (process.env.BANK_ACCOUNT_NAME || '').trim().slice(0, 80);
  const bankAccountNumber = (process.env.BANK_ACCOUNT_NUMBER || '').trim().slice(0, 50);
  const bankBranch = (process.env.BANK_BRANCH || '').trim().slice(0, 80);
  return {
    configured: Boolean(bankName && bankAccountName && bankAccountNumber),
    bankName,
    bankAccountName,
    bankAccountNumber,
    bankBranch,
  };
}

function computeEsewaSignature(message: string, secretKey: string): string {
  return crypto.createHmac('sha256', secretKey).update(message, 'utf8').digest('base64');
}

function timingSafeEqualBase64(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function resolveAppOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    try {
      const parsed = new URL(envUrl);
      return parsed.origin;
    } catch {
      // fall through
    }
  }
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const proto = protoHeader === 'https' ? 'https' : 'http';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  // Restrict host characters to prevent host header injection
  const safeHost = /^[a-zA-Z0-9.:\-]+$/.test(host) ? host : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public keys');
  }
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(21600, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseBearerToken(req: Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3 || !firebaseProjectId) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

    const certs = await fetchGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sig = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(certPem, sig)) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      iat?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (typeof payload.sub !== 'string' || !/^[a-zA-Z0-9_\-]{1,128}$/.test(payload.sub)) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      emailVerified: payload.email_verified === true,
    };
  } catch {
    return null;
  }
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  // Public non-secret payment gateway & manual transfer configuration
  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const esewa = getEsewaConfig();
    const bank = getBankConfig();
    res.json({
      esewaGatewayEnabled: esewa.gatewayEnabled,
      esewaEnv: esewa.env,
      esewaDisplayId: esewa.displayId,
      esewaAccountName: esewa.accountName,
      bankConfigured: bank.configured,
      bankName: bank.bankName,
      bankAccountName: bank.bankAccountName,
      bankAccountNumber: bank.bankAccountNumber,
      bankBranch: bank.bankBranch,
    });
  });

  // Create signed eSewa ePay v2 checkout form payload (authoritative server-side price & HMAC signature)
  app.post('/api/payments/esewa/initiate', async (req: Request, res: Response) => {
    const verifiedUser = await verifyFirebaseBearerToken(req);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      res.status(401).json({ error: 'Please sign in with a verified Google account first.' });
      return;
    }

    const packId = typeof req.body?.packId === 'string' ? req.body.packId.trim() : '';
    const pack = DIAMOND_PACKS[packId];
    if (!pack) {
      res.status(400).json({ error: 'Invalid diamond pack selected.' });
      return;
    }

    const esewa = getEsewaConfig();
    if (!esewa.gatewayEnabled) {
      res.status(503).json({
        code: 'ESEWA_NOT_CONFIGURED',
        error: 'Live eSewa gateway keys are not configured on the server yet.',
      });
      return;
    }

    const totalAmount = String(pack.priceNpr);
    const shortUid = verifiedUser.uid.slice(0, 8);
    const rand = crypto.randomBytes(4).toString('hex');
    const transactionUuid = `KS-${pack.id}-${shortUid}-${Date.now()}-${rand}`;
    const signedFieldNames = 'total_amount,transaction_uuid,product_code';
    const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${esewa.productCode}`;
    const signature = computeEsewaSignature(message, esewa.secretKey);
    const origin = resolveAppOrigin(req);

    res.json({
      formUrl: esewa.formUrl,
      transactionUuid,
      packId: pack.id,
      amountNpr: pack.priceNpr,
      diamonds: pack.diamonds,
      fields: {
        amount: totalAmount,
        tax_amount: '0',
        total_amount: totalAmount,
        transaction_uuid: transactionUuid,
        product_code: esewa.productCode,
        product_service_charge: '0',
        product_delivery_charge: '0',
        success_url: `${origin}/api/payments/esewa/callback?pack=${encodeURIComponent(pack.id)}`,
        failure_url: `${origin}/?payment=esewa_failed`,
        signed_field_names: signedFieldNames,
        signature,
      },
    });
  });

  // Verify eSewa ePay v2 callback signature & confirm transaction status server-side
  app.get('/api/payments/esewa/callback', async (req: Request, res: Response) => {
    const origin = resolveAppOrigin(req);
    const dataParam = typeof req.query.data === 'string' ? req.query.data : '';
    const packParam = typeof req.query.pack === 'string' ? req.query.pack.trim() : '';
    const esewa = getEsewaConfig();

    if (!dataParam || !esewa.gatewayEnabled) {
      res.redirect(`${origin}/?payment=esewa_failed`);
      return;
    }

    try {
      const decoded = JSON.parse(Buffer.from(dataParam, 'base64').toString('utf8')) as {
        transaction_code?: string;
        status?: string;
        total_amount?: string | number;
        transaction_uuid?: string;
        product_code?: string;
        signed_field_names?: string;
        signature?: string;
      };

      const signedFields = typeof decoded.signed_field_names === 'string' ? decoded.signed_field_names : '';
      const receivedSig = typeof decoded.signature === 'string' ? decoded.signature : '';
      if (!signedFields || !receivedSig || decoded.status !== 'COMPLETE') {
        res.redirect(`${origin}/?payment=esewa_failed`);
        return;
      }

      const message = signedFields
        .split(',')
        .map((field) => `${field}=${String((decoded as Record<string, unknown>)[field] ?? '')}`)
        .join(',');
      const expectedSig = computeEsewaSignature(message, esewa.secretKey);
      if (!timingSafeEqualBase64(expectedSig, receivedSig)) {
        res.redirect(`${origin}/?payment=esewa_failed`);
        return;
      }

      const cleanUuid = String(decoded.transaction_uuid || '').trim();
      const cleanAmount = String(decoded.total_amount || '').replace(/,/g, '').trim();
      const cleanCode = String(decoded.transaction_code || '').trim();
      if (!cleanUuid || !cleanAmount || !cleanCode) {
        res.redirect(`${origin}/?payment=esewa_failed`);
        return;
      }

      // Server-to-server status verification against fixed allowlisted eSewa host
      const statusUrl = new URL(esewa.statusUrl);
      statusUrl.searchParams.set('product_code', esewa.productCode);
      statusUrl.searchParams.set('total_amount', cleanAmount);
      statusUrl.searchParams.set('transaction_uuid', cleanUuid);
      const statusResp = await fetch(statusUrl.toString());
      if (!statusResp.ok) {
        res.redirect(`${origin}/?payment=esewa_failed`);
        return;
      }
      const statusData = (await statusResp.json()) as { status?: string; ref_id?: string };
      if (statusData.status !== 'COMPLETE') {
        res.redirect(`${origin}/?payment=esewa_failed`);
        return;
      }

      const refId = encodeURIComponent(String(statusData.ref_id || cleanCode).slice(0, 64));
      const safePack = DIAMOND_PACKS[packParam] ? encodeURIComponent(packParam) : '';
      res.redirect(`${origin}/?payment=esewa_verified&ref=${refId}&pack=${safePack}`);
    } catch {
      res.redirect(`${origin}/?payment=esewa_failed`);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-hmr-client-ws',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('/vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in preview mode */'
                )
                .replace('this.transport.send(payload).catch(', 'Promise.resolve().catch(');
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kharayo Surf server listening on http://localhost:${PORT}`);
  });
}

void createApp();
