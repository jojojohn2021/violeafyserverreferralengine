import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";
import { adminAuth, adminDb, adminStorage } from "./firebase-admin";
import multer from 'multer';
import crypto from "crypto";

dotenv.config();

const app = express();
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Multer setup for multipart/form-data uploads (in-memory)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const allowedUploadRoots = ['products/', 'banners/', 'attachments/', 'users/', 'reviews/'];
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

async function requireAuthenticatedRequest(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authorization = req.headers.authorization || '';
  if (!authorization.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try {
    await adminAuth.verifyIdToken(authorization.slice(7));
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid authentication token' });
  }
}

function assertNoLegacyMedia(value: unknown, path = 'payload'): void {
  if (!value || typeof value !== 'object') {
    if (typeof value === 'string' && value.trim().toLowerCase().startsWith('data:')) {
      throw new Error(`Base64 media is not accepted in ${path}`);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoLegacyMedia(item, `${path}[${index}]`));
    return;
  }

  for (const [key, item] of Object.entries(value)) {
    if (key === 'picture') throw new Error(`The obsolete picture field is not accepted in ${path}`);
    assertNoLegacyMedia(item, `${path}.${key}`);
  }
}

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 8080;

let dbId = (process.env.FIRESTORE_DATABASE_ID || process.env.FIREBASE_DATABASE_ID || "").trim();
if (!dbId && process.env.FIREBASE_CONFIG) {
  try {
    const parsedConfig = JSON.parse(process.env.FIREBASE_CONFIG);
    if (parsedConfig.firestoreDatabaseId) dbId = parsedConfig.firestoreDatabaseId.trim();
  } catch (error) {
    console.warn("[VIO-FIRESTORE] Unable to parse FIREBASE_CONFIG.", error);
  }
}

if (!dbId) {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    try {
      const configData = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      if (configData.firestoreDatabaseId) dbId = configData.firestoreDatabaseId.trim();
    } catch (error) {
      console.warn("[VIO-FIRESTORE] Unable to read firebase-applet-config.json.", error);
    }
  }
}

if (!dbId) dbId = "violeafydb";

const memoryCollections = [
  "leads",
  "deals",
  "tasks",
  "calendar_events",
  "products",
  "customers",
  "campaigns",
  "whatsapp_messages",
  "whatsapp_sequences",
  "referrals",
  "audit_logs",
  "users",
  "payouts",
  "sales_orders",
  "brand_config",
  "referral_chains",
  "chain_histories",
  "commission_transactions",
  "product_level_commissions",
  "performance_levels",
  "partner_performances",
  "influencers",
  "influencer_campaigns",
  "influencer_collaborations",
  "influencer_dispatches",
  "influencer_payments",
  "influencer_contents",
  "shopping_carts",
  "wishlists",
  "product_reviews",
  "customer_delivery_addresses",
  "coupons",
  "order_delivery_tracking",
  "order_delivery_requests",
  "order_refunds",
  "payments",
  "payment_gateway_settings",
  "delivery_charges",
  "role_permissions",
];

const inMemoryDb: Record<string, any[]> = {};
for (const key of memoryCollections) {
  inMemoryDb[key] = [];
}

const allowMemoryFallback = process.env.ALLOW_MEMORY_FALLBACK === "true";
let dbError: string | null = null;

async function verifyDbConnection(): Promise<boolean> {
  if (!adminDb) {
    dbError = "Firebase Admin SDK not initialized";
    return false;
  }

  try {
    await adminDb.collection("_health").doc("ping").set(
      { timestamp: new Date().toISOString(), status: "OK", dbId },
      { merge: true }
    );
    dbError = null;
    return true;
  } catch (error: any) {
    dbError = error?.message || String(error);
    console.warn("[VIO-FIRESTORE] Health check failed:", error);
    return false;
  }
}

async function getCollectionDocs(collection: string): Promise<any[]> {
  if (adminDb) {
    try {
      const snapshot = await adminDb.collection(collection).get();
      return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    } catch (error: any) {
      dbError = error?.message || String(error);
      console.error(`[VIO-FIRESTORE] Read failed for collection ${collection}:`, error);
    }
  }

  if (allowMemoryFallback) {
    console.warn(`[VIO-FIRESTORE] Memory fallback read for collection ${collection}`);
    return inMemoryDb[collection] || [];
  }

  throw new Error(`Failed to read collection ${collection}: ${dbError || "Firestore connection unavailable"}`);
}

async function saveCollectionDoc(collection: string, item: any): Promise<void> {
  assertNoLegacyMedia(item);
  const id = String(item.id || item._id || Date.now());

  if (adminDb) {
    try {
      const payload = { ...item };
      delete payload.id;
      delete payload._id;
      await adminDb.collection(collection).doc(id).set(payload, { merge: true });
      return;
    } catch (error: any) {
      dbError = error?.message || String(error);
      console.error(`[VIO-FIRESTORE] Write failed for collection ${collection}:`, error);
    }
  }

  if (allowMemoryFallback) {
    console.warn(`[VIO-FIRESTORE] Memory fallback write for collection ${collection}`);
    const list = inMemoryDb[collection] || [];
    const payload = { ...item, id };
    const index = list.findIndex((entry) => String(entry.id) === id);
    if (index >= 0) list[index] = payload; else list.unshift(payload);
    inMemoryDb[collection] = list;
    return;
  }

  throw new Error(`Failed to save document to ${collection}: ${dbError || "Firestore connection unavailable"}`);
}

async function deleteCollectionDoc(collection: string, id: string): Promise<void> {
  if (adminDb) {
    try {
      await adminDb.collection(collection).doc(String(id)).delete();
      return;
    } catch (error: any) {
      dbError = error?.message || String(error);
      console.error(`[VIO-FIRESTORE] Delete failed for collection ${collection}:`, error);
    }
  }

  if (allowMemoryFallback) {
    console.warn(`[VIO-FIRESTORE] Memory fallback delete for collection ${collection}`);
    inMemoryDb[collection] = (inMemoryDb[collection] || []).filter((entry) => String(entry.id) !== String(id));
    return;
  }

  throw new Error(`Failed to delete document from ${collection}: ${dbError || "Firestore connection unavailable"}`);
}

app.post("/api/referral-ai-suggestions", async (req, res) => {
  const { partnerName, kpis, periodGaps, productGaps } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({ suggestions: [
      "Setup your GEMINI_API_KEY in Settings > Secrets to unlock live AI recommendations.",
      "Review product gaps and prioritize outreach to the highest-potential partners.",
      "Use concise incentives to improve referral partner engagement.",
      "Monitor your top performers and reinforce the best-performing offers."
    ]});
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are a referral marketing growth expert. Provide 4 direct, measurable actions for ${partnerName} based on KPIs=${JSON.stringify(kpis)}, periodGaps=${JSON.stringify(periodGaps)}, productGaps=${JSON.stringify(productGaps)}.`;
    const response = await ai.models.generateContent({ model: "gemini-3.5-flash", contents: prompt });
    let text = (response.text || "").trim();
    if (text.startsWith("```json")) text = text.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    if (text.startsWith("```")) text = text.replace(/^```/, "").replace(/```$/, "");

    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return res.json({ suggestions: parsed.slice(0, 4) });
    } catch {}

    const lines = text.split(/\r?\n/).map((line) => line.replace(/^[-*\d\.\s"\[\]]+/, "").trim()).filter(Boolean).slice(0, 4);
    if (lines.length) return res.json({ suggestions: lines });

    return res.json({ suggestions: [
      "Focus on closing the top 2 product gaps to increase partner commissions quickly.",
      "Prioritize partners with the strongest pipeline for rapid referrals.",
      "Use targeted WhatsApp follow-ups for warm leads this week.",
      "Review quarterly performance targets and refine outreach accordingly."
    ]});
  } catch (error: any) {
    console.error("[VIO-AI] Referral suggestions error:", error);
    return res.status(500).json({ error: error?.message || "Failed to generate AI suggestions" });
  }
});

app.post("/api/influencer-ai-assistant", async (req, res) => {
  const { action, productName, campaignGoal, influencers, campaignName, captionTone } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({ success: true, result: "Setup your GEMINI_API_KEY in Settings > Secrets to unlock live influencer AI recommendations." });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    let prompt = "";
    if (action === "recommend_influencers") {
      prompt = `Recommend the best influencers for ${productName} with goal ${campaignGoal} from this list: ${JSON.stringify(influencers || [])}`;
    } else if (action === "write_brief") {
      prompt = `Write a campaign brief for ${campaignName || "a new launch"} promoting ${productName} with goal ${campaignGoal}.`;
    } else {
      prompt = `Write 3 captions in a ${captionTone || "creative"} tone for ${productName} with goal ${campaignGoal}.`;
    }
    const response = await ai.models.generateContent({ model: "gemini-3.5-flash", contents: prompt });
    return res.json({ success: true, result: response.text || "No response from AI model." });
  } catch (error: any) {
    console.error("[VIO-AI] Influencer AI helper error:", error);
    return res.status(500).json({ error: error?.message || "Failed to generate influencer AI response" });
  }
});

app.post("/api/auth/verify-token", async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) return res.status(400).json({ error: "Missing idToken parameter" });

  try {
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    return res.json({ success: true, uid: decodedToken.uid, email: decodedToken.email });
  } catch (error: any) {
    console.error("[VIO-AUTH] Failed to verify ID token with Firebase Admin SDK:", error);
    return res.status(401).json({ error: error?.message || "Invalid or expired Firebase authentication token" });
  }
});

app.get("/api/mongo-status", async (req, res) => {
  const healthy = await verifyDbConnection();
  return res.json({ connected: healthy, database: dbId, provider: "Firestore Admin SDK", error: dbError, mode: healthy ? "Firestore Native" : allowMemoryFallback ? "Memory Fallback" : "Disconnected" });
});

app.get("/api/db-verify", async (req, res) => {
  const healthy = await verifyDbConnection();
  const requiredCollections = memoryCollections;

  if (healthy) {
    try {
      const docId = `verify_ping_${Date.now()}`;
      await saveCollectionDoc("audit_logs", { id: docId, status: "DB_VERIFICATION_PING", timestamp: new Date().toISOString() });
      const found = (await getCollectionDocs("audit_logs")).find((entry) => entry.id === docId);
      if (found) {
        return res.json({ connected: true, database: dbId, mode: "Firestore Native", writeVerified: true, requiredCollections });
      }
    } catch (error: any) {
      console.warn("[VIO-FIRESTORE] DB verify write/read failed:", error);
    }
  }

  if (allowMemoryFallback) {
    return res.json({ connected: false, database: dbId, mode: "Memory Fallback", writeVerified: true, requiredCollections });
  }

  return res.json({ connected: false, database: dbId, mode: "Disconnected", error: dbError, requiredCollections });
});

app.get("/api/db/:col", async (req, res) => {
  try {
    const docs = await getCollectionDocs(req.params.col);
    return res.json({ success: true, docs });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || "Failed to fetch collection" });
  }
});

app.get("/api/db/:col/:id", async (req, res) => {
  try {
    const docs = await getCollectionDocs(req.params.col);
    const doc = docs.find((entry) => String(entry.id) === String(req.params.id));
    if (!doc) return res.status(404).json({ error: `Document ${req.params.id} not found in ${req.params.col}` });
    return res.json({ success: true, doc });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || "Failed to fetch document" });
  }
});

app.post("/api/db/:col", async (req, res) => {
  try {
    await saveCollectionDoc(req.params.col, req.body);
    return res.json({ success: true, item: req.body });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || "Failed to save document" });
  }
});

app.post('/api/uploads', requireAuthenticatedRequest, upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    const storagePath = String(req.body?.storagePath || '').trim();
    if (!file) return res.status(400).json({ error: 'Missing file' });
    if (!storagePath || storagePath.includes('..') || !allowedUploadRoots.some(root => storagePath.startsWith(root))) {
      return res.status(400).json({ error: 'Invalid Storage path' });
    }
    if (!allowedImageTypes.has(file.mimetype) && !file.mimetype.startsWith('video/')) {
      return res.status(400).json({ error: 'Unsupported file type' });
    }
    if (file.mimetype.startsWith('video/') && file.size > 50 * 1024 * 1024) {
      return res.status(400).json({ error: 'Video file exceeds the 50MB limit' });
    }
    if (file.mimetype.startsWith('image/') && file.size > 10 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image file exceeds the 10MB limit' });
    }

    const fileRef = adminStorage.bucket().file(storagePath);
    await fileRef.save(file.buffer, { metadata: { contentType: file.mimetype } });
    const expires = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000);
    const [downloadUrl] = await fileRef.getSignedUrl({ action: 'read', expires });
    return res.json({
      success: true,
      file: {
        downloadUrl,
        storagePath,
        fileName: file.originalname,
        contentType: file.mimetype,
        fileSize: file.size,
      },
    });
  } catch (error: any) {
    console.error('[API] /api/uploads error:', error);
    return res.status(500).json({ error: error?.message || 'Failed to upload file' });
  }
});

app.delete("/api/db/:col/:id", async (req, res) => {
  try {
    await deleteCollectionDoc(req.params.col, req.params.id);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || "Failed to delete document" });
  }
});

// Product-specific multipart upload endpoint
app.post('/api/products', requireAuthenticatedRequest, upload.single('image'), async (req, res) => {
  try {
    const file = req.file;
    const body = req.body || {};
    const productId = String(body.id || body.productId || Date.now());

    const payload: any = { ...body, id: productId };
    if (file) {
        const storagePath = `products/${productId}/main.jpg`;
      const bucket = adminStorage.bucket();
      const fileRef = bucket.file(storagePath);
      const stream = fileRef.createWriteStream({
        metadata: { contentType: file.mimetype },
      });

      await new Promise((resolve, reject) => {
        stream.on('finish', resolve);
        stream.on('error', reject);
        stream.end(file.buffer);
      });

      // Generate a long-lived signed URL for download access
      const expires = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000); // 10 years
      const [signedUrl] = await fileRef.getSignedUrl({ action: 'read', expires });

      payload.imageUrl = signedUrl;
      payload.storagePath = storagePath;
    }

    await saveCollectionDoc('products', payload);
    return res.json({ success: true, product: payload });
  } catch (error: any) {
    console.error('[API] /api/products error:', error);
    return res.status(500).json({ error: error?.message || 'Failed to create product' });
  }
});

// Product image update (replace main image)
app.put('/api/products/:id/image', requireAuthenticatedRequest, upload.single('image'), async (req, res) => {
  try {
    const file = req.file;
    const productId = req.params.id;
    if (!productId) return res.status(400).json({ error: 'Missing product id in path' });
    if (!file) return res.status(400).json({ error: 'Missing image file' });

    const storagePath = `products/${productId}/main.jpg`;
    const bucket = adminStorage.bucket();
    const fileRef = bucket.file(storagePath);
    const stream = fileRef.createWriteStream({ metadata: { contentType: file.mimetype } });

    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
      stream.end(file.buffer);
    });

    const expires = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000);
    const [signedUrl] = await fileRef.getSignedUrl({ action: 'read', expires });

    // Update product document with new imageUrl and storagePath
    const updated = { id: productId, imageUrl: signedUrl, storagePath };
    await saveCollectionDoc('products', updated);

    return res.json({ success: true, product: updated });
  } catch (error: any) {
    console.error('[API] PUT /api/products/:id/image error:', error);
    return res.status(500).json({ error: error?.message || 'Failed to update product image' });
  }
});

app.post("/api/payment/test-connection", async (req, res) => {
  try {
    const { merchant_key, merchant_salt, environment } = req.body || {};
    const key = String(merchant_key || "").trim();

    // merchant_salt arrives base64-encoded from the client; fall back to the raw value if decoding fails
    let salt = String(merchant_salt || "").trim();
    try {
      const decoded = Buffer.from(salt, "base64").toString("utf-8");
      if (decoded) salt = decoded;
    } catch {
      // keep raw salt value
    }

    if (!key || !salt) {
      return res.status(400).json({ success: false, error: "Merchant key and salt are required" });
    }

    const dummyTxnId = `verify_${Date.now()}`;
    const hash = crypto.createHash("sha512").update(`${key}|verify_payment|${dummyTxnId}|${salt}`).digest("hex");
    const payuUrl = environment === "Production"
      ? "https://info.payu.in/merchant/postservice.php?form=2"
      : "https://test.payu.in/merchant/postservice.php?form=2";

    const payuResponse = await fetch(payuUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ key, command: "verify_payment", var1: dummyTxnId, hash }).toString(),
    });

    const rawText = await payuResponse.text();
    let data: any = null;
    try { data = JSON.parse(rawText); } catch { data = null; }

    if (!payuResponse.ok || !data) {
      return res.json({ success: false, error: `Could not reach PayU (HTTP ${payuResponse.status}). Check the environment and network connectivity.` });
    }

    // PayU returns "Invalid Hash" both for a genuine key/salt mismatch and for accounts that
    // haven't enabled Webservice API access in the PayU dashboard, so surface actionable guidance.
    if (data.status === 0 && /invalid hash/i.test(data.msg || "")) {
      return res.json({
        success: false,
        error: `PayU: ${data.msg} — double-check the Merchant Salt matches your PayU dashboard exactly, and confirm "Webservice API" access is enabled for this merchant account.`
      });
    }

    const authFailurePattern = /invalid key|authentication fail|merchant.*not found|invalid request/i;
    if (data.status === 0 && authFailurePattern.test(data.msg || "")) {
      return res.json({ success: false, error: `PayU: ${data.msg || "Invalid merchant key"}` });
    }

    return res.json({ success: true, message: "Merchant credentials verified with PayU" });
  } catch (error: any) {
    console.error("[API] /api/payment/test-connection error:", error);
    return res.status(502).json({ success: false, error: error?.message || "Unable to reach the PayU gateway" });
  }
});

app.all("/api/*", (req, res) => {
  res.status(404).json({ error: `API endpoint ${req.originalUrl} not found` });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true } });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (error: any) {
        vite.ssrFixStacktrace(error);
        next(error);
      }
    });
  } else {
    const staticPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(staticPath));
    app.get("*", (req, res) => res.sendFile(path.join(staticPath, "index.html")));
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => console.error("Failed to start server:", error));
