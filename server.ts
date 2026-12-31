import 'dotenv/config';
import express, {type Request, type Response, type NextFunction} from 'express';
import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import {createServer as createViteServer} from 'vite';
import {analyzeEcuFile} from './ecuAnalyzer.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_FILE_SIZE_BYTES = 45 * 1024 * 1024; // 45 MB (Telegram Bot API max is 50 MB)

const ALLOWED_EXTENSIONS = new Set([
  '.bin',
  '.ori',
  '.mod',
  '.hex',
  '.fls',
  '.frf',
  '.sgo',
  '.zip',
  '.rar',
  '.7z',
  '.mpc',
  '.epr',
  '.kp',
  '.enc',
  '.bflash',
  '.dim',
  '.bcf',
  '.cod',
]);

const MOD_LABELS: Record<string, string> = {
  stage1: 'رفع الأداء — Stage 1',
  stage2: 'رفع الأداء — Stage 2',
  dpf_off: 'إلغاء فلتر البيئة — DPF Off',
  egr_off: 'إلغاء صمام العادم — EGR Off',
  adblue_off: 'إلغاء نظام أدبلو — AdBlue / SCR Off',
  cat_o2_off: 'إلغاء حساس الأكسجين / الكاتلايزر — Cat / O2 Off',
  dtc_off: 'إلغاء أكواد أعطال — DTC Off',
  speed_limiter: 'إلغاء محدد السرعة — Vmax Off',
  pops_bangs: 'فرقعة العادم — Pops & Bangs',
  swirl_flaps: 'إلغاء بوابات الدوامة — Swirl Off',
  immo_off: 'إلغاء منع التشغيل — IMMO Off',
  tcu_tune: 'برمجة القير — TCU Tune',
  stock_restore: 'تعديل خاص / استعادة ملف أصلي — Custom / Ori',
};

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;
const RATE_MAX_ANALYZE = 25;
const RATE_MAX_TG_TEST = 4;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(bucketKey: string, maxRequests = RATE_MAX_REQUESTS): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= maxRequests) {
    rateBuckets.set(bucketKey, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(bucketKey, recent);
  return true;
}

function stripWrappingQuotes(value: string): string {
  return value.trim().replace(/^["']+|["']+$/g, '').trim();
}

function getTelegramCredentials(): {token: string; chatId: string} | null {
  const token = stripWrappingQuotes(process.env.TELEGRAM_BOT_TOKEN || '');
  const chatId = stripWrappingQuotes(process.env.TELEGRAM_CHAT_ID || '');
  if (
    !token ||
    !chatId ||
    token === 'MY_TELEGRAM_BOT_TOKEN' ||
    chatId === 'MY_TELEGRAM_CHAT_ID'
  ) {
    return null;
  }
  return {token, chatId};
}

function buildTelegramUrl(token: string, method: string): string {
  if (!/^[0-9]+:[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('INVALID_TOKEN_FORMAT');
  }
  return `https://api.telegram.org/bot${token}/${method}`;
}

function explainTelegramError(description?: string, errorCode?: number): string {
  const raw = (description || '').toLowerCase();
  if (errorCode === 401 || raw.includes('unauthorized')) {
    return 'رمز البوت (TELEGRAM_BOT_TOKEN) غير صحيح أو تم إلغاؤه من BotFather.';
  }
  if (raw.includes('send messages to the bot') || raw.includes("bot can't send messages to the bot")) {
    return 'قيمة TELEGRAM_CHAT_ID هي معرّف البوت نفسه وليس معرّف حسابك الشخصي! ضع رقم حسابك في تيليجرام (من @userinfobot) أو معرّف القناة/المجموعة (يبدأ بـ -100) بدلاً من رقم البوت.';
  }
  if (raw.includes('chat not found')) {
    return 'تعذّر العثور على الدردشة (chat not found). تأكد من صحة TELEGRAM_CHAT_ID الرقمي، وأرسل رسالة /start للبوت أولاً (أو أضفه مشرفاً إذا كان المعرّف لقناة أو مجموعة).';
  }
  if (raw.includes('bot was blocked')) {
    return 'تم حظر البوت من المستخدم. افتح محادثة البوت واضغط Unblock ثم /start.';
  }
  if (raw.includes('initiate conversation')) {
    return 'لا يستطيع البوت مراسلتك قبل أن تفتح محادثته وتضغط /start أولاً.';
  }
  if (
    raw.includes('not a member') ||
    raw.includes('not enough rights') ||
    raw.includes('need administrator rights') ||
    raw.includes('chat_write_forbidden')
  ) {
    return 'البوت لا يملك صلاحية الإرسال في هذه المجموعة أو القناة. أضفه كمشرف (Admin) وفعّل صلاحية إرسال الرسائل والملفات.';
  }
  if (raw.includes('upgraded to a supergroup')) {
    return 'تمت ترقية المجموعة إلى Supergroup وتغيّر معرّفها. حدّث قيمة TELEGRAM_CHAT_ID بالمعرّف الجديد (يبدأ بـ -100).';
  }
  if (raw.includes('file is too big') || raw.includes('request entity too large')) {
    return 'حجم الملف أكبر من الحد المسموح عبر Telegram Bot API.';
  }
  if (description) {
    return `رفض تيليجرام الإرسال: ${description}`;
  }
  return 'تعذّر تسليم الطلب إلى تيليجرام. يرجى التحقق من TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID.';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'ecu-file.bin');
  const cleaned = base
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120);
  return cleaned || 'ecu-file.bin';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseModifications(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && Object.prototype.hasOwnProperty.call(MOD_LABELS, item));
  } catch {
    return [];
  }
}

function generateReferenceId(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ECU-${year}-${suffix}`;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 30,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('INVALID_FILE_EXTENSION'));
      return;
    }
    cb(null, true);
  },
});

const app = express();
app.set('trust proxy', 1);
app.use(express.json({limit: '1mb'}));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ok: true});
});

app.get('/api/config-status', (_req: Request, res: Response) => {
  const creds = getTelegramCredentials();
  res.json({
    telegramConfigured: creds !== null,
    maxFileSizeMb: 45,
  });
});

function handleUploadError(err: unknown, res: Response): void {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      error: 'حجم الملف يتجاوز الحد الأقصى المسموح به (45 ميجابايت).',
      code: 'FILE_TOO_LARGE',
    });
    return;
  }
  if (err instanceof Error && err.message === 'INVALID_FILE_EXTENSION') {
    res.status(400).json({
      error:
        'صيغة الملف غير مدعومة. الصيغ المقبولة: BIN, ORI, MOD, HEX, FLS, FRF, SGO, ZIP, RAR, 7Z, MPC, EPR, KP.',
      code: 'INVALID_FILE_EXTENSION',
    });
    return;
  }
  res.status(400).json({
    error: 'تعذّر قراءة الملف المرفوع. يرجى المحاولة مرة أخرى.',
    code: 'UPLOAD_ERROR',
  });
}

app.post(
  '/api/analyze-ecu',
  (req: Request, res: Response, next: NextFunction) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`analyze:${clientIp}`, RATE_MAX_ANALYZE)) {
      res.status(429).json({
        error: 'تم تجاوز عدد محاولات التحليل مؤقتاً. يرجى الانتظار قليلاً والمحاولة مجدداً.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        handleUploadError(err, res);
        return;
      }
      next();
    });
  },
  (req: Request, res: Response) => {
    const uploadedFile = req.file;
    if (!uploadedFile || !uploadedFile.buffer || uploadedFile.buffer.length === 0) {
      res.status(400).json({
        error: 'الملف المرفوع فارغ أو غير موجود.',
        code: 'MISSING_FILE',
      });
      return;
    }

    const safeFileName = sanitizeFileName(uploadedFile.originalname);
    const sha256 = crypto.createHash('sha256').update(uploadedFile.buffer).digest('hex');
    const analysis = analyzeEcuFile(uploadedFile.buffer, safeFileName);

    res.status(200).json({
      ...analysis,
      sha256,
    });
  }
);

app.post('/api/telegram/test', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`tgtest:${clientIp}`, RATE_MAX_TG_TEST)) {
    res.status(429).json({
      error: 'تم تنفيذ عدة اختبارات اتصال متتالية. يرجى الانتظار عدة دقائق ثم المحاولة مجدداً.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const creds = getTelegramCredentials();
  if (!creds) {
    res.status(503).json({
      error:
        'لم يتم إعداد TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID على الخادم بعد.',
      code: 'TELEGRAM_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const meRes = await fetch(buildTelegramUrl(creds.token, 'getMe'));
    const meData = (await meRes.json()) as {
      ok?: boolean;
      result?: {username?: string; first_name?: string};
      description?: string;
    };

    if (!meRes.ok || !meData.ok) {
      res.status(502).json({
        error: 'رمز البوت (TELEGRAM_BOT_TOKEN) غير صالح أو تم إلغاؤه من BotFather.',
        code: 'INVALID_BOT_TOKEN',
      });
      return;
    }

    const botUsername = meData.result?.username || null;
    const sentAt = new Date().toISOString();
    const testText = [
      `<b>اختبار اتصال بوابة BRK TUNING</b>`,
      `تم التحقق من ربط البوت بنجاح ويمكن الآن استلام ملفات وحدات التحكم وطلبات التعديل في هذه المحادثة.`,
      `<b>الوقت:</b> <code>${escapeHtml(sentAt)}</code>`,
    ].join('\n');

    const msgRes = await fetch(
      buildTelegramUrl(creds.token, 'sendMessage'),
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          chat_id: creds.chatId,
          parse_mode: 'HTML',
          text: testText,
        }),
      }
    );

    const msgData = (await msgRes.json()) as {
      ok?: boolean;
      error_code?: number;
      result?: {message_id?: number};
      description?: string;
    };

    if (!msgRes.ok || !msgData.ok) {
      console.error('Telegram test sendMessage failed:', msgData.description || msgRes.status);
      res.status(502).json({
        error: explainTelegramError(msgData.description, msgData.error_code),
        code: 'INVALID_CHAT_ID',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      botUsername,
      messageId: msgData.result?.message_id ?? null,
      sentAt,
    });
  } catch (err) {
    console.error('Telegram test error:', err instanceof Error ? err.message : err);
    res.status(502).json({
      error: 'تعذّر الاتصال بخوادم تيليجرام. يرجى المحاولة لاحقاً.',
      code: 'TELEGRAM_NETWORK_ERROR',
    });
  }
});

app.post(
  '/api/submit-request',
  (req: Request, res: Response, next: NextFunction) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`submit:${clientIp}`, RATE_MAX_REQUESTS)) {
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً. يرجى المحاولة بعد عدة دقائق.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        handleUploadError(err, res);
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    const creds = getTelegramCredentials();
    if (!creds) {
      res.status(503).json({
        error:
          'لم يتم ربط بوت تلكرام بعد على الخادم. يرجى إضافة متغيرات TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID في إعدادات الأسرار.',
        code: 'TELEGRAM_NOT_CONFIGURED',
      });
      return;
    }

    const uploadedFile = req.file;
    if (!uploadedFile || !uploadedFile.buffer || uploadedFile.buffer.length === 0) {
      res.status(400).json({
        error: 'يرجى إرفاق ملف وحدة التحكم الإلكترونية قبل الإرسال.',
        code: 'MISSING_FILE',
      });
      return;
    }

    const customerName = cleanText(req.body.customerName, 100);
    const contact = cleanText(req.body.contact, 100);
    const make = cleanText(req.body.make, 80);
    const customMake = cleanText(req.body.customMake, 80);
    const resolvedMake = make === 'أخرى' && customMake ? customMake : make;
    const model = cleanText(req.body.model, 80);
    const year = cleanText(req.body.year, 10);
    const engine = cleanText(req.body.engine, 80);
    const fuelType = cleanText(req.body.fuelType, 40);
    const gearbox = cleanText(req.body.gearbox, 60);
    const ecuInfo = cleanText(req.body.ecuInfo, 120);
    const hardwareNumber = cleanText(req.body.hardwareNumber, 80);
    const softwareNumber = cleanText(req.body.softwareNumber, 80);
    const readingTool = cleanText(req.body.readingTool, 80);
    const readingMode = cleanText(req.body.readingMode, 30);
    const dtcCodes = cleanText(req.body.dtcCodes, 200);
    const notes = cleanText(req.body.notes, 1000);
    const urgency = req.body.urgency === 'urgent' ? 'urgent' : 'normal';
    const checksumOption = cleanText(req.body.checksumOption, 60);
    const modIds = parseModifications(req.body.modifications);

    if (!customerName || !contact || !resolvedMake || !model || !year) {
      res.status(400).json({
        error: 'يرجى تعبئة الحقول الأساسية: الاسم، وسيلة التواصل، نوع السيارة، الموديل، وسنة الصنع.',
        code: 'MISSING_REQUIRED_FIELDS',
      });
      return;
    }

    if (modIds.length === 0) {
      res.status(400).json({
        error: 'يرجى اختيار تعديل واحد على الأقل قبل إرسال الطلب.',
        code: 'MISSING_MODIFICATIONS',
      });
      return;
    }

    const safeFileName = sanitizeFileName(uploadedFile.originalname);
    const sha256 = crypto.createHash('sha256').update(uploadedFile.buffer).digest('hex');
    const analysis = analyzeEcuFile(uploadedFile.buffer, safeFileName);
    const referenceId = generateReferenceId();
    const submittedAt = new Date().toISOString();
    const formattedMods = modIds.map((id) => MOD_LABELS[id]);

    const resolvedEcuInfo =
      ecuInfo || [analysis.ecuBrand, analysis.ecuFamily].filter(Boolean).join(' ');
    const resolvedHw = hardwareNumber || analysis.hardwareNumber || '';
    const resolvedSw = softwareNumber || analysis.softwareNumber || '';

    const analysisLines = [
      `<b>نتائج التحليل التلقائي للملف:</b>`,
      `• <b>نوع القراءة المتوقع:</b> ${escapeHtml(analysis.expectedReadType)}`,
      analysis.detectedMake
        ? `• <b>الشركة المكتشفة:</b> ${escapeHtml(analysis.detectedMake)}${analysis.detectedMakeSource === 'vin' ? ' (عبر VIN)' : ''}`
        : '',
      analysis.vin
        ? `• <b>رقم الهيكل (VIN):</b> <code>${escapeHtml(analysis.vin)}</code>`
        : '',
      analysis.ecuFamily
        ? `• <b>وحدة التحكم المكتشفة:</b> ${escapeHtml([analysis.ecuBrand, analysis.ecuFamily].filter(Boolean).join(' '))}`
        : '',
      analysis.mcuHint ? `• <b>المعالج:</b> ${escapeHtml(analysis.mcuHint)}` : '',
      analysis.fileType !== 'archive'
        ? `• <b>نسبة الفراغ (FF/00):</b> ${analysis.blankRatioPercent}%${analysis.looksBlank ? ' (تنبيه: شبه فارغ)' : ''}`
        : '',
    ].filter(Boolean);

    const lines = [
      `<b>طلب تعديل ملف ECU جديد</b>`,
      `<b>رقم الطلب:</b> <code>${escapeHtml(referenceId)}</code>`,
      `<b>الأولوية:</b> ${urgency === 'urgent' ? 'مستعجل' : 'عادي'}`,
      ``,
      `<b>السيارة:</b> ${escapeHtml(resolvedMake)} ${escapeHtml(model)} (${escapeHtml(year)})`,
      engine ? `<b>المحرك:</b> ${escapeHtml(engine)}` : '',
      fuelType ? `<b>الوقود:</b> ${escapeHtml(fuelType)}` : '',
      gearbox ? `<b>ناقل الحركة:</b> ${escapeHtml(gearbox)}` : '',
      resolvedEcuInfo ? `<b>وحدة التحكم (ECU):</b> ${escapeHtml(resolvedEcuInfo)}` : '',
      resolvedHw ? `<b>HW:</b> <code>${escapeHtml(resolvedHw)}</code>` : '',
      resolvedSw ? `<b>SW:</b> <code>${escapeHtml(resolvedSw)}</code>` : '',
      readingTool || readingMode
        ? `<b>أداة / وضع القراءة:</b> ${escapeHtml([readingTool, readingMode].filter(Boolean).join(' · '))}`
        : '',
      checksumOption ? `<b>Checksum:</b> ${escapeHtml(checksumOption)}` : '',
      ``,
      `<b>التعديلات المطلوبة:</b>`,
      ...formattedMods.map((label) => `• ${escapeHtml(label)}`),
      dtcCodes ? `<b>أكواد الأعطال (DTC):</b> <code>${escapeHtml(dtcCodes)}</code>` : '',
      ``,
      `<b>العميل:</b> ${escapeHtml(customerName)}`,
      `<b>التواصل:</b> ${escapeHtml(contact)}`,
      notes ? `<b>ملاحظات:</b> ${escapeHtml(notes)}` : '',
      ``,
      ...analysisLines,
      ``,
      `<b>الملف:</b> ${escapeHtml(safeFileName)} (${formatBytes(uploadedFile.buffer.length)})`,
      `<b>SHA-256:</b> <code>${sha256.slice(0, 24)}...</code>`,
    ].filter((line) => line !== '');

    const fullHtmlMessage = lines.join('\n');
    const captionFits = fullHtmlMessage.length <= 1024;
    const caption = captionFits
      ? fullHtmlMessage
      : [
          `<b>طلب تعديل ملف ECU جديد</b>`,
          `<b>رقم الطلب:</b> <code>${escapeHtml(referenceId)}</code>`,
          `<b>الأولوية:</b> ${urgency === 'urgent' ? 'مستعجل' : 'عادي'}`,
          `<b>السيارة:</b> ${escapeHtml(resolvedMake)} ${escapeHtml(model)} (${escapeHtml(year)})`,
          `<b>العميل:</b> ${escapeHtml(customerName)} — ${escapeHtml(contact)}`,
          `<i>التفاصيل الكاملة في الرسالة المرفقة بالأسفل.</i>`,
        ].join('\n');

    try {
      const sendDoc = async (useHtml: boolean) => {
        const formData = new FormData();
        formData.append('chat_id', creds.chatId);
        if (useHtml) {
          formData.append('parse_mode', 'HTML');
          formData.append('caption', caption);
        } else {
          formData.append('caption', caption.replace(/<[^>]+>/g, '').slice(0, 1000));
        }
        const blob = new Blob([new Uint8Array(uploadedFile.buffer)], {
          type: 'application/octet-stream',
        });
        formData.append('document', blob, safeFileName);
        const res = await fetch(
          buildTelegramUrl(creds.token, 'sendDocument'),
          {method: 'POST', body: formData}
        );
        const data = (await res.json()) as {
          ok?: boolean;
          error_code?: number;
          result?: {message_id?: number};
          description?: string;
        };
        return {res, data};
      };

      let {res: tgDocRes, data: tgDocData} = await sendDoc(true);
      if (
        (!tgDocRes.ok || !tgDocData.ok) &&
        (tgDocData.description || '').toLowerCase().includes('parse entities')
      ) {
        ({res: tgDocRes, data: tgDocData} = await sendDoc(false));
      }

      if (!tgDocRes.ok || !tgDocData.ok) {
        console.error('Telegram sendDocument failed:', tgDocData.description || tgDocRes.status);
        res.status(502).json({
          error: explainTelegramError(tgDocData.description, tgDocData.error_code),
          code: 'TELEGRAM_DELIVERY_FAILED',
        });
        return;
      }

      const messageId = tgDocData.result?.message_id ?? null;

      if (!captionFits) {
        let msgRes = await fetch(
          buildTelegramUrl(creds.token, 'sendMessage'),
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              chat_id: creds.chatId,
              parse_mode: 'HTML',
              text: fullHtmlMessage.slice(0, 4096),
              reply_to_message_id: messageId ?? undefined,
            }),
          }
        );
        if (!msgRes.ok) {
          msgRes = await fetch(
            buildTelegramUrl(creds.token, 'sendMessage'),
            {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                chat_id: creds.chatId,
                text: fullHtmlMessage.replace(/<[^>]+>/g, '').slice(0, 4096),
                reply_to_message_id: messageId ?? undefined,
              }),
            }
          );
          if (!msgRes.ok) {
            console.error('Telegram follow-up sendMessage failed:', msgRes.status);
          }
        }
      }

      res.status(200).json({
        success: true,
        referenceId,
        submittedAt,
        fileName: safeFileName,
        fileSize: uploadedFile.buffer.length,
        sha256,
        make: resolvedMake,
        model,
        year,
        ecuInfo: resolvedEcuInfo,
        modifications: formattedMods,
        dtcCodes,
        urgency,
        customerName,
        contact,
        telegramMessageId: messageId,
        detectedVin: analysis.vin,
      });
    } catch (err) {
      console.error('Error forwarding ECU request to Telegram:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'حدث خطأ أثناء الاتصال بخدمة تلكرام. يرجى المحاولة مرة أخرى.',
        code: 'TELEGRAM_NETWORK_ERROR',
      });
    }
  }
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Express middleware mode has no HMR WebSocket upgrade handler behind the proxy
    process.env.DISABLE_HMR = 'true';
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const hashIndex = url.indexOf('#');
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : '';
  const pathWithoutHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url;
  const sep = pathWithoutHash.includes('?') ? '&' : '?';
  return pathWithoutHash + sep + queryToInject + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
