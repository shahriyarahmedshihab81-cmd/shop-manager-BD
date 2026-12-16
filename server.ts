import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const gemini = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

const str = (v: unknown, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');

async function askGemini(prompt: string, json = false): Promise<string | null> {
  if (!gemini) return null;
  try {
    const result = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: json ? { responseMimeType: 'application/json' } : undefined,
    });
    return result.text ?? null;
  } catch (err) {
    console.error('Gemini request failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

function parseJson<T>(text: string | null): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as T;
  } catch {
    return null;
  }
}

function heuristicParseOrder(raw: string) {
  const phoneMatch = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).match(/(?:\+?88)?(01[3-9]\d{8})/);
  const lines = raw.split(/\n|,/).map((l) => l.trim()).filter(Boolean);
  const nameLine = lines.find((l) => /নাম|name/i.test(l));
  const addrLine = lines.find((l) => /ঠিকানা|address|এলাকা/i.test(l));
  const districts = ['ঢাকা', 'চট্টগ্রাম', 'গাজীপুর', 'নারায়ণগঞ্জ', 'সাভার', 'সিলেট', 'রাজশাহী', 'খুলনা', 'বরিশাল', 'রংপুর', 'ময়মনসিংহ', 'কুমিল্লা'];
  const qtyMatch = raw.match(/(\d+|[০-৯]+)\s*(?:টি|পিস|pcs|piece)/i);
  return {
    customerName: nameLine ? nameLine.replace(/.*?(নাম|name)\s*[:：-]?\s*/i, '') : '',
    customerPhone: phoneMatch ? phoneMatch[1] : '',
    address: addrLine ? addrLine.replace(/.*?(ঠিকানা|address)\s*[:：-]?\s*/i, '') : '',
    district: districts.find((d) => raw.includes(d)) || '',
    upazila: '',
    productQuery: '',
    quantity: qtyMatch ? Number(qtyMatch[1].replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))) : 1,
    notes: '',
  };
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const lower = ip.toLowerCase();
  return lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80') || lower.startsWith('::ffff:');
}

async function main() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const message = str(req.body?.message, 2000).trim();
    if (!message) return res.status(400).json({ error: 'প্রশ্ন লিখুন।' });
    const storeName = str(req.body?.storeName, 200) || 'আমার দোকান';
    const metrics = JSON.stringify(req.body?.metricsSummary ?? {}).slice(0, 4000);
    const history = Array.isArray(req.body?.history)
      ? req.body.history.slice(-6).map((m: { role?: unknown; text?: unknown }) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${str(m.text, 1000)}`).join('\n')
      : '';

    const prompt = `You are "আলো AI", a helpful Bangla-speaking business assistant for the online shop "${storeName}" in Bangladesh.
Store metrics (JSON): ${metrics}
Conversation so far:
${history}
User: ${message}

Reply ONLY as JSON: {"answer": string (Bangla, concise), "suggestedAction": {"type": "none" | "create_campaign" | "restock_alert" | "follow_up_pending", "title": string, "description": string, "previewText"?: string}}`;

    const parsed = parseJson<{ answer?: string; suggestedAction?: unknown }>(await askGemini(prompt, true));
    if (parsed?.answer) return res.json(parsed);
    return res.json({
      answer: gemini
        ? 'দুঃখিত, এই মুহূর্তে AI উত্তর দিতে পারছে না। একটু পরে আবার চেষ্টা করুন।'
        : `আপনার দোকানের সারাংশ দেখে বলছি: ${metrics}. পূর্ণ AI উত্তরের জন্য সার্ভারে GEMINI_API_KEY সেট করুন।`,
      suggestedAction: { type: 'none', title: '', description: '' },
    });
  });

  app.post('/api/ai/parse-order', async (req: Request, res: Response) => {
    const rawText = str(req.body?.rawText, 4000).trim();
    if (!rawText) return res.status(400).json({ error: 'মেসেজ খালি।' });
    const products = JSON.stringify(Array.isArray(req.body?.availableProducts) ? req.body.availableProducts.slice(0, 200) : []);
    const prompt = `Extract order details from this Bangladeshi customer message. Available products: ${products}
Message:
"""${rawText}"""
Return ONLY JSON: {"customerName": string, "customerPhone": string (11-digit BD number), "address": string, "district": string (Bangla), "upazila": string, "productQuery": string (closest product name or ""), "quantity": number, "notes": string}`;
    const parsed = parseJson<Record<string, unknown>>(await askGemini(prompt, true));
    return res.json(parsed ?? heuristicParseOrder(rawText));
  });

  app.post('/api/ai/reply-suggestion', async (req: Request, res: Response) => {
    const customerMessage = str(req.body?.customerMessage, 2000).trim();
    if (!customerMessage) return res.status(400).json({ error: 'গ্রাহকের মেসেজ পাওয়া যায়নি।' });
    const customerName = str(req.body?.customerName, 200) || 'গ্রাহক';
    const storeName = str(req.body?.storeName, 200) || 'আমাদের দোকান';
    const prompt = `You are a polite customer support agent for "${storeName}", a Bangladeshi online shop. Write a short, friendly reply in Bangla to ${customerName}, who wrote: "${customerMessage}". Reply with the message text only.`;
    const text = await askGemini(prompt);
    return res.json({
      suggestion: text?.trim() || `আসসালামু আলাইকুম ${customerName}, ${storeName}-এ যোগাযোগ করার জন্য ধন্যবাদ। আপনার বার্তাটি পেয়েছি, খুব শীঘ্রই বিস্তারিত জানাচ্ছি।`,
    });
  });

  app.post('/api/couriers/book', (req: Request, res: Response) => {
    const courier = str(req.body?.courier, 50);
    const phone = str(req.body?.recipientPhone, 20);
    if (!courier || !str(req.body?.orderNumber, 100) || !str(req.body?.address, 500)) {
      return res.status(400).json({ error: 'কুরিয়ার, অর্ডার নম্বর ও ঠিকানা আবশ্যক।' });
    }
    if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
      return res.status(400).json({ error: 'গ্রাহকের ফোন নম্বর সঠিক নয়।' });
    }
    const district = str(req.body?.district, 100);
    const courierCharge = district.includes('ঢাকা') ? 60 : 120;
    return res.json({
      trackingCode: `${courier.slice(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      courierCharge,
      mode: 'sandbox',
      notice: 'Sandbox মোড: আসল কুরিয়ার API কনফিগার করা নেই।',
    });
  });

  app.post('/api/payments/create-intent', (req: Request, res: Response) => {
    const gateway = str(req.body?.gateway, 30);
    const amount = Number(req.body?.amount);
    if (!['bkash', 'nagad', 'rocket', 'sslcommerz', 'card'].includes(gateway.toLowerCase()) && !gateway) {
      return res.status(400).json({ error: 'পেমেন্ট গেটওয়ে নির্বাচন করুন।' });
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      return res.status(400).json({ error: 'পরিমাণ সঠিক নয়।' });
    }
    return res.json({
      txRef: `TX-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      verifiedByGateway: false,
      notice: 'Sandbox মোড: আসল পেমেন্ট গেটওয়ে যুক্ত না থাকায় এটি ডেমো লেনদেন।',
    });
  });

  app.post('/api/webhooks/test', async (req: Request, res: Response) => {
    let target: URL;
    try {
      target = new URL(str(req.body?.url, 2000));
    } catch {
      return res.status(400).json({ error: 'Webhook URL সঠিক নয়।' });
    }
    if (!['http:', 'https:'].includes(target.protocol)) {
      return res.status(400).json({ error: 'শুধু http/https URL সমর্থিত।' });
    }
    try {
      const { address } = await dns.lookup(target.hostname);
      if (isPrivateIp(address)) return res.status(400).json({ error: 'প্রাইভেট/লোকাল ঠিকানায় webhook পাঠানো যাবে না।' });
    } catch {
      return res.status(400).json({ error: 'Webhook হোস্ট খুঁজে পাওয়া যায়নি।' });
    }

    const payload = JSON.stringify({ event: str(req.body?.event, 100) || 'test', test: true, sentAt: new Date().toISOString() });
    const signature = crypto.createHmac('sha256', process.env.WEBHOOK_SECRET || 'shop-manager-test').update(payload).digest('hex');
    try {
      const resp = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Signature': signature },
        body: payload,
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      });
      return res.json({ delivered: resp.ok, statusCode: resp.status, signature });
    } catch (err) {
      return res.json({ delivered: false, statusCode: 0, signature, error: err instanceof Error ? err.message : 'Request failed' });
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

  if (isProd) {
    const dist = path.resolve('dist');
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

main();
