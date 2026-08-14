import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";
import { adminAuth, adminDb, adminStorage } from "./firebase-admin";
import multer from 'multer';
import crypto from "crypto";
import {
  calculateCommissionPreviewInternal,
  processOrderCommissionsAuthoritative,
  refundOrderCommissionsAuthoritative,
} from "./src/services/commissionEngine";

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
  "commission_rules",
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

// ==========================================
// REFERRAL & COMMISSION ENGINE (ROLLING 5-LEVEL)
// ==========================================

async function ensureDefaultCommissionRules() {
  try {
    const rules = await getCollectionDocs("commission_rules");
    const defaultRules = rules.filter((r: any) => !r.product_id && !r.partner_id && r.source === "Default");
    if (defaultRules.length === 0) {
      const initialDefaults = [
        { id: "rule_default_l1", level: 1, commission_type: "Percentage", commission_value: 10, source: "Default", status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "rule_default_l2", level: 2, commission_type: "Percentage", commission_value: 8, source: "Default", status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "rule_default_l3", level: 3, commission_type: "Percentage", commission_value: 6, source: "Default", status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "rule_default_l4", level: 4, commission_type: "Percentage", commission_value: 4, source: "Default", status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "rule_default_l5", level: 5, commission_type: "Percentage", commission_value: 2, source: "Default", status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      ];
      for (const rule of initialDefaults) {
        await saveCollectionDoc("commission_rules", rule);
      }
    }
  } catch (err) {
    console.warn("[COMMISSION] Failed to seed default rules:", err);
  }
}

async function ensureDefaultPartnerLevels() {
  try {
    const levels = await getCollectionDocs("performance_levels");
    if (levels.length === 0) {
      const initialLevels = [
        { id: "level_bronze", level_name: "Bronze", sales_amount: 0, sales_period: "Monthly", bonus_commission: 0, status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "level_silver", level_name: "Silver", sales_amount: 50000, sales_period: "Monthly", bonus_commission: 2, status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "level_gold", level_name: "Gold", sales_amount: 200000, sales_period: "Monthly", bonus_commission: 5, status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "level_platinum", level_name: "Platinum", sales_amount: 500000, sales_period: "Monthly", bonus_commission: 8, status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: "level_diamond", level_name: "Diamond", sales_amount: 1000000, sales_period: "Monthly", bonus_commission: 10, status: "Active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      ];
      for (const lvl of initialLevels) {
        await saveCollectionDoc("performance_levels", lvl);
      }
    }
  } catch (err) {
    console.warn("[COMMISSION] Failed to seed partner levels:", err);
  }
}

// Seeding functions called after server is listening

async function resolveEffectiveCommissionRate(productId: string, beneficiaryPartnerId: string, level: number): Promise<{ rate: number; ruleId: string; source: string }> {
  const rules = await getCollectionDocs("commission_rules");
  const activeRules = rules.filter((r: any) => r.status === "Active" && Number(r.level) === level);

  // 1. Partner + Product Override
  const partnerProductOverride = activeRules.find((r: any) => r.partner_id === beneficiaryPartnerId && r.product_id === productId);
  if (partnerProductOverride) {
    return { rate: Number(partnerProductOverride.commission_value), ruleId: partnerProductOverride.id, source: "Partner Override" };
  }

  // 2. Product Level Rule
  const productRule = activeRules.find((r: any) => r.product_id === productId && (!r.partner_id || r.partner_id === null));
  if (productRule) {
    return { rate: Number(productRule.commission_value), ruleId: productRule.id, source: "Product Rule" };
  }

  // 3. System Default Rule
  const defaultRule = activeRules.find((r: any) => (!r.product_id || r.product_id === null) && (!r.partner_id || r.partner_id === null) && r.source === "Default");
  if (defaultRule) {
    return { rate: Number(defaultRule.commission_value), ruleId: defaultRule.id, source: "System Default" };
  }

  const fallbackRates: Record<number, number> = { 1: 10, 2: 8, 3: 6, 4: 4, 5: 2 };
  return { rate: fallbackRates[level] || 0, ruleId: "system_fallback", source: "System Default Fallback" };
}

async function evaluatePartnerLevel(partnerId: string) {
  try {
    const referrals = await getCollectionDocs("referrals");
    const partner = referrals.find((r: any) => r.id === partnerId || r.referralId === partnerId);
    if (!partner) return;

    const orders = await getCollectionDocs("sales_orders");
    const partnerOrders = orders.filter((o: any) => 
      o.referralCode === partner.referralId || 
      o.customerId === partner.id
    );

    const totalSales = partnerOrders.reduce((sum: number, o: any) => sum + Number(o.totalValue || 0), 0);

    const levels = await getCollectionDocs("performance_levels");
    const activeLevels = levels
      .filter((l: any) => l.status === "Active")
      .sort((a: any, b: any) => Number(b.sales_amount) - Number(a.sales_amount));

    const qualifiedLevel = activeLevels.find((l: any) => totalSales >= Number(l.sales_amount));

    if (qualifiedLevel && partner.partnerLevelId !== qualifiedLevel.id) {
      await saveCollectionDoc("referrals", {
        ...partner,
        totalSales,
        partnerLevelId: qualifiedLevel.id,
        partnerLevelName: qualifiedLevel.level_name
      });
    }
  } catch (err) {
    console.warn("[COMMISSION] Partner level qualification error:", err);
  }
}

async function processOrderCommissionsInternal(orderId: string, processedByAdminId?: string): Promise<{ success: boolean; count: number; transactions: any[]; totalCommissionPosted?: number; error?: string }> {
  return processOrderCommissionsAuthoritative(orderId, processedByAdminId, getCollectionDocs, saveCollectionDoc);
}

async function refundOrderCommissionsInternal(orderId: string, reason: string = "Order Refunded", processedByAdminId?: string): Promise<{ success: boolean; reversedCount: number; error?: string }> {
  return refundOrderCommissionsAuthoritative(orderId, reason, processedByAdminId, getCollectionDocs, saveCollectionDoc);
}

app.get("/api/admin/referral-partners", async (req, res) => {
  try {
    const customers = await getCollectionDocs("customers");
    const referrals = await getCollectionDocs("referrals");
    const users = await getCollectionDocs("users");

    const adminUserIds = new Set(users.map((u: any) => String(u.id)));
    const adminUserEmails = new Set(users.map((u: any) => String(u.email || "").toLowerCase()).filter(Boolean));
    const adminUserMobiles = new Set(users.map((u: any) => String(u.mobileNumber || "").replace(/\D/g, "")).filter(Boolean));

    // CUSTOMERS table is single source of truth for referral identity
    const customerPartners = customers.map((c: any) => {
      const legacy = referrals.find((r: any) => r.id === c.id || r.referralId === c.referralCode || (r.mobileNumber && c.mobileNumber && r.mobileNumber.replace(/\D/g, "") === c.mobileNumber.replace(/\D/g, "")));
      return {
        id: c.id,
        referralId: c.referralCode || c.customerId || `REF-${c.id}`,
        name: c.name || "Unnamed Customer",
        mobileNumber: c.mobileNumber || "",
        email: c.email || "",
        address: c.address || "",
        status: c.status || legacy?.status || "Active",
        referredById: c.referredById || legacy?.referredById || legacy?.parentId,
        partnerLevelId: c.partnerLevelId || legacy?.partnerLevelId,
        partnerLevelName: c.partnerLevelName || legacy?.partnerLevelName,
        totalSales: c.totalSales || legacy?.totalSales || c.totalSpent || 0,
        commissionEarned: c.commissionEarned || legacy?.commissionEarned || 0,
        commissionPayable: c.commissionPayable || legacy?.commissionPayable || 0,
        commissionPaid: c.commissionPaid || legacy?.commissionPaid || 0,
      };
    });

    // Exclude administrative users from legacy referrals
    const extraLegacy = referrals.filter((r: any) => {
      if (customers.some((c: any) => c.id === r.id)) return false;
      if (adminUserIds.has(String(r.id)) || adminUserIds.has(String(r.userId))) return false;
      if (r.email && adminUserEmails.has(String(r.email).toLowerCase())) return false;
      if (r.mobileNumber && adminUserMobiles.has(String(r.mobileNumber).replace(/\D/g, ""))) return false;
      return true;
    });

    return res.json({ success: true, partners: [...customerPartners, ...extraLegacy] });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch referral partners" });
  }
});

app.get("/api/admin/referral-partners/:id", async (req, res) => {
  try {
    const customers = await getCollectionDocs("customers");
    const referrals = await getCollectionDocs("referrals");

    const customer = customers.find((c: any) => c.id === req.params.id || c.customerId === req.params.id || c.referralCode === req.params.id);
    if (customer) {
      const legacy = referrals.find((r: any) => r.id === customer.id);
      const partner = {
        id: customer.id,
        referralId: customer.referralCode || customer.customerId || `REF-${customer.id}`,
        name: customer.name || "Unnamed Customer",
        mobileNumber: customer.mobileNumber || "",
        email: customer.email || "",
        address: customer.address || "",
        status: customer.status || legacy?.status || "Active",
        referredById: customer.referredById || legacy?.referredById || legacy?.parentId,
        partnerLevelId: customer.partnerLevelId || legacy?.partnerLevelId,
        partnerLevelName: customer.partnerLevelName || legacy?.partnerLevelName,
        totalSales: customer.totalSales || legacy?.totalSales || customer.totalSpent || 0,
        commissionEarned: customer.commissionEarned || legacy?.commissionEarned || 0,
        commissionPayable: customer.commissionPayable || legacy?.commissionPayable || 0,
        commissionPaid: customer.commissionPaid || legacy?.commissionPaid || 0,
      };
      return res.json({ success: true, partner });
    }

    const partner = referrals.find((r: any) => r.id === req.params.id || r.referralId === req.params.id);
    if (!partner) return res.status(404).json({ error: "Referral partner not found" });
    return res.json({ success: true, partner });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch partner" });
  }
});

app.get("/api/admin/partner-levels", async (req, res) => {
  try {
    const levels = await getCollectionDocs("performance_levels");
    return res.json({ success: true, levels });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch partner levels" });
  }
});

app.post("/api/admin/partner-levels", async (req, res) => {
  try {
    const { level_name, sales_amount, sales_period, bonus_commission, status } = req.body;
    if (!level_name) return res.status(400).json({ error: "level_name is required" });
    const id = `level_${Date.now()}`;
    const payload = {
      id,
      level_name: String(level_name).trim(),
      sales_amount: Number(sales_amount || 0),
      sales_period: sales_period || "Monthly",
      bonus_commission: Number(bonus_commission || 0),
      status: status || "Active",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    await saveCollectionDoc("performance_levels", payload);
    return res.json({ success: true, partnerLevel: payload });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to create partner level" });
  }
});

app.put("/api/admin/partner-levels/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const existing = (await getCollectionDocs("performance_levels")).find((l: any) => l.id === id);
    if (!existing) return res.status(404).json({ error: "Partner level not found" });

    const updated = {
      ...existing,
      ...req.body,
      id,
      updated_at: new Date().toISOString()
    };
    await saveCollectionDoc("performance_levels", updated);
    return res.json({ success: true, partnerLevel: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update partner level" });
  }
});

app.patch("/api/admin/partner-levels/:id/status", async (req, res) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    const existing = (await getCollectionDocs("performance_levels")).find((l: any) => l.id === id);
    if (!existing) return res.status(404).json({ error: "Partner level not found" });

    const updated = { ...existing, status, updated_at: new Date().toISOString() };
    await saveCollectionDoc("performance_levels", updated);
    return res.json({ success: true, partnerLevel: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update partner level status" });
  }
});

app.get("/api/admin/commission-rules", async (req, res) => {
  try {
    const rules = await getCollectionDocs("commission_rules");
    return res.json({ success: true, rules });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch commission rules" });
  }
});

app.post("/api/admin/commission-rules", async (req, res) => {
  try {
    const { product_id, partner_id, level, commission_type, commission_value, source, status } = req.body;
    if (!level || Number(level) < 1 || Number(level) > 5) {
      return res.status(400).json({ error: "Level must be between 1 and 5" });
    }
    const id = `rule_${Date.now()}`;
    const payload = {
      id,
      product_id: product_id || null,
      partner_id: partner_id || null,
      level: Number(level),
      commission_type: commission_type || "Percentage",
      commission_value: Number(commission_value || 0),
      source: source || (partner_id ? "Partner" : product_id ? "Product" : "Default"),
      status: status || "Active",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    await saveCollectionDoc("commission_rules", payload);
    return res.json({ success: true, rule: payload });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to create commission rule" });
  }
});

app.put("/api/admin/commission-rules/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const existing = (await getCollectionDocs("commission_rules")).find((r: any) => r.id === id);
    if (!existing) return res.status(404).json({ error: "Commission rule not found" });

    const updated = {
      ...existing,
      ...req.body,
      id,
      updated_at: new Date().toISOString()
    };
    await saveCollectionDoc("commission_rules", updated);
    return res.json({ success: true, rule: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update commission rule" });
  }
});

app.patch("/api/admin/commission-rules/:id/status", async (req, res) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    const existing = (await getCollectionDocs("commission_rules")).find((r: any) => r.id === id);
    if (!existing) return res.status(404).json({ error: "Commission rule not found" });

    const updated = { ...existing, status, updated_at: new Date().toISOString() };
    await saveCollectionDoc("commission_rules", updated);
    return res.json({ success: true, rule: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update commission rule status" });
  }
});

app.get("/api/admin/products/:id/commission-rules", async (req, res) => {
  try {
    const productId = req.params.id;
    const rules = await getCollectionDocs("commission_rules");
    const productRules = rules.filter((r: any) => r.product_id === productId);
    return res.json({ success: true, productId, rules: productRules });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch product commission rules" });
  }
});

app.put("/api/admin/products/:id/commission-rules", async (req, res) => {
  try {
    const productId = req.params.id;
    const { levels } = req.body;
    if (!levels || typeof levels !== "object") {
      return res.status(400).json({ error: "levels map is required" });
    }

    const rules = await getCollectionDocs("commission_rules");
    const savedRules: any[] = [];

    for (let lvl = 1; lvl <= 5; lvl++) {
      if (levels[lvl] !== undefined) {
        const existing = rules.find((r: any) => r.product_id === productId && Number(r.level) === lvl && (!r.partner_id || r.partner_id === null));
        const val = Number(levels[lvl]);
        if (existing) {
          const updated = { ...existing, commission_value: val, updated_at: new Date().toISOString() };
          await saveCollectionDoc("commission_rules", updated);
          savedRules.push(updated);
        } else {
          const created = {
            id: `rule_prod_${productId}_l${lvl}`,
            product_id: productId,
            partner_id: null,
            level: lvl,
            commission_type: "Percentage",
            commission_value: val,
            source: "Product",
            status: "Active",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          await saveCollectionDoc("commission_rules", created);
          savedRules.push(created);
        }
      }
    }
    return res.json({ success: true, productId, rules: savedRules });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update product commission rules" });
  }
});

app.get("/api/admin/partners/:id/commission-overrides", async (req, res) => {
  try {
    const partnerId = req.params.id;
    const rules = await getCollectionDocs("commission_rules");
    const overrides = rules.filter((r: any) => r.partner_id === partnerId);
    return res.json({ success: true, partnerId, overrides });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch partner overrides" });
  }
});

app.put("/api/admin/partners/:id/commission-overrides", async (req, res) => {
  try {
    const partnerId = req.params.id;
    const { product_id, level, commission_value, status } = req.body;
    if (!product_id || !level) {
      return res.status(400).json({ error: "product_id and level are required" });
    }

    const rules = await getCollectionDocs("commission_rules");
    const existing = rules.find((r: any) => r.partner_id === partnerId && r.product_id === product_id && Number(r.level) === Number(level));

    if (existing) {
      const updated = {
        ...existing,
        commission_value: Number(commission_value),
        status: status || existing.status,
        updated_at: new Date().toISOString()
      };
      await saveCollectionDoc("commission_rules", updated);
      return res.json({ success: true, override: updated });
    } else {
      const created = {
        id: `rule_override_${partnerId}_${product_id}_l${level}`,
        partner_id: partnerId,
        product_id,
        level: Number(level),
        commission_type: "Percentage",
        commission_value: Number(commission_value),
        source: "Partner",
        status: status || "Active",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      await saveCollectionDoc("commission_rules", created);
      return res.json({ success: true, override: created });
    }
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update partner override" });
  }
});

app.get("/api/admin/commission-transactions", async (req, res) => {
  try {
    const txs = await getCollectionDocs("commission_transactions");
    return res.json({ success: true, transactions: txs });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch commission transactions" });
  }
});

app.get("/api/admin/commission-transactions/:id", async (req, res) => {
  try {
    const txs = await getCollectionDocs("commission_transactions");
    const tx = txs.find((t: any) => t.id === req.params.id);
    if (!tx) return res.status(404).json({ error: "Commission transaction not found" });
    return res.json({ success: true, transaction: tx });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch transaction" });
  }
});

app.post("/api/admin/commission-transactions/process-order/:orderId", async (req, res) => {
  const result = await processOrderCommissionsInternal(req.params.orderId);
  if (!result.success && result.error) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post("/api/admin/commission-transactions/refund-order/:orderId", async (req, res) => {
  const reason = req.body?.reason || "Admin triggered refund";
  const result = await refundOrderCommissionsInternal(req.params.orderId, reason);
  return res.json(result);
});

app.patch("/api/admin/commission-transactions/:id/status", async (req, res) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    const validStatuses = ["PENDING", "CONFIRMED", "PAYABLE", "PAID", "REVERSED"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: "Invalid status value" });
    }

    const txs = await getCollectionDocs("commission_transactions");
    const tx = txs.find((t: any) => t.id === id);
    if (!tx) return res.status(404).json({ error: "Commission transaction not found" });

    const updated = {
      ...tx,
      status,
      paid_at: status === "PAID" ? new Date().toISOString() : tx.paid_at,
      confirmed_at: status === "CONFIRMED" ? new Date().toISOString() : tx.confirmed_at
    };
    await saveCollectionDoc("commission_transactions", updated);
    return res.json({ success: true, transaction: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to update transaction status" });
  }
});

// ==========================================
// AUTHORITATIVE COMMISSION ENGINE ENDPOINTS
// ==========================================

// 1. Calculate / Preview Commission
app.post("/api/commissions/calculate", async (req, res) => {
  try {
    const result = await calculateCommissionPreviewInternal(req.body, getCollectionDocs);
    if (!result.success) {
      return res.status(400).json(result);
    }
    return res.json({ success: true, data: result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to calculate commission" });
  }
});

// 2. Post / Process Commission
app.post("/api/commissions/process", async (req, res) => {
  try {
    const { orderId, processedByAdminId } = req.body;
    if (!orderId) {
      return res.status(400).json({ success: false, error: "orderId is required" });
    }
    const result = await processOrderCommissionsAuthoritative(
      orderId,
      processedByAdminId,
      getCollectionDocs,
      saveCollectionDoc
    );
    if (!result.success && result.error) {
      return res.status(400).json(result);
    }
    return res.json({ success: true, data: result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to process commission" });
  }
});

// 3. Customer Commission Endpoints (Server-Authoritative Read)
app.get("/api/customers/:customerId/commissions", async (req, res) => {
  try {
    const customerId = req.params.customerId;
    const txs = await getCollectionDocs("commission_transactions");
    const customerCommissions = txs.filter(
      (t: any) =>
        String(t.beneficiary_partner_id) === String(customerId) ||
        String(t.beneficiary_customer_id) === String(customerId)
    );
    return res.json({ success: true, customerId, commissions: customerCommissions });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch customer commissions" });
  }
});

app.get("/api/customers/:customerId/referrals", async (req, res) => {
  try {
    const customerId = req.params.customerId;
    const customers = await getCollectionDocs("customers");
    const referrals = await getCollectionDocs("referrals");
    const all = [...customers, ...referrals];

    const downline = all.filter(
      (c: any) => String(c.referredById || c.parentId || c.sponsorId) === String(customerId)
    );
    return res.json({ success: true, customerId, referrals: downline });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch customer referrals" });
  }
});

app.get("/api/customers/:customerId/earnings", async (req, res) => {
  try {
    const customerId = req.params.customerId;
    const customers = await getCollectionDocs("customers");
    const referrals = await getCollectionDocs("referrals");
    const record =
      customers.find((c: any) => c.id === customerId || c.customerId === customerId) ||
      referrals.find((r: any) => r.id === customerId || r.referralId === customerId);

    if (!record) return res.status(404).json({ error: "Customer not found" });

    return res.json({
      success: true,
      customerId,
      earnings: {
        commissionEarned: Number(record.commissionEarned || 0),
        commissionPayable: Number(record.commissionPayable || 0),
        commissionPaid: Number(record.commissionPaid || 0),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch customer earnings" });
  }
});

// 4. Admin Recalculate Endpoint
app.post("/api/admin/commission-transactions/recalculate", async (req, res) => {
  try {
    const { orderId, processedByAdminId } = req.body;
    if (!orderId) return res.status(400).json({ error: "orderId is required" });

    // Step 1: Refund/reverse existing commissions for order
    await refundOrderCommissionsAuthoritative(
      orderId,
      "Admin Recalculation",
      processedByAdminId,
      getCollectionDocs,
      saveCollectionDoc
    );

    // Step 2: Re-process order commissions authoritatively
    const result = await processOrderCommissionsAuthoritative(
      orderId,
      processedByAdminId,
      getCollectionDocs,
      saveCollectionDoc
    );

    return res.json({ success: true, orderId, result });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Recalculation failed" });
  }
});

app.all("/api/*", (req, res) => {
  res.status(404).json({ error: `API endpoint ${req.originalUrl} not found` });
});

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.FIREBASE_CONFIG) ||
    Boolean(process.argv[1]?.includes("dist"));

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom"
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      if (req.originalUrl.startsWith("/api")) return next();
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
    app.get("*", (req, res) => {
      if (req.originalUrl.startsWith("/api")) return res.status(404).json({ error: `API endpoint ${req.originalUrl} not found` });
      res.sendFile(path.join(staticPath, "index.html"));
    });
  }

  const HOST = "0.0.0.0";
  app.listen(PORT, HOST, () => {
    console.log(`[SERVER] Running on http://${HOST}:${PORT} (production=${isProduction})`);
    // Run database seeding non-blockingly after listening on port
    ensureDefaultCommissionRules().catch((err) => console.warn("[COMMISSION] Seeding rules warning:", err));
    ensureDefaultPartnerLevels().catch((err) => console.warn("[COMMISSION] Seeding levels warning:", err));
  });
}

startServer().catch((error) => console.error("Failed to start server:", error));
