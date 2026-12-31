import {useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Send} from 'lucide-react';

export function TelegramSetupNotice() {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 pt-6">
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-5 py-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="text-sm text-amber-950">
            <p className="font-semibold">يتطلب إتمام ربط بوت تيليجرام لتفعيل الاستلام الفوري</p>
            <p className="mt-1 text-amber-900/90 leading-relaxed">
              لإرسال الملفات مباشرة إلى حسابك أو مجموعتك في تيليجرام، افتح إعدادات الأسرار وأضف المتغيرين التاليين ثم أعد تشغيل الخادم:
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-amber-950" dir="ltr">
              <span>TELEGRAM_BOT_TOKEN</span>
              <span aria-hidden="true">·</span>
              <span>TELEGRAM_CHAT_ID</span>
            </div>
            <p className="mt-2 text-xs text-amber-900/80">
              يمكنك إنشاء بوت عبر @BotFather للحصول على التوكن، وبدء محادثة معه ثم استخدام معرّف الدردشة (Chat ID) الخاص بك أو بالقناة/المجموعة.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TelegramConnectionCheckProps {
  configured: boolean | null;
}

export function TelegramConnectionCheck({configured}: TelegramConnectionCheckProps) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ok: boolean; text: string} | null>(null);

  if (configured !== true) return null;

  const handleTest = async () => {
    setTesting(true);
    setResult(null);
    try {
      const res = await fetch('/api/telegram/test', {method: 'POST'});
      const data = (await res.json()) as {
        ok?: boolean;
        botUsername?: string | null;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setResult({
          ok: false,
          text: data.error || 'تعذّر التحقق من الاتصال ببوت تيليجرام.',
        });
        return;
      }
      setResult({
        ok: true,
        text: data.botUsername
          ? `تم الاتصال بالبوت @${data.botUsername} وإرسال رسالة اختبار بنجاح.`
          : 'تم إرسال رسالة الاختبار إلى دردشة تيليجرام بنجاح.',
      });
    } catch {
      setResult({
        ok: false,
        text: 'حدث خطأ أثناء الاتصال بالخادم لفحص بوت تيليجرام.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500">ربط تيليجرام مفعّل</span>
        <button
          type="button"
          onClick={() => void handleTest()}
          disabled={testing}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {testing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              جارٍ الفحص...
            </>
          ) : (
            <>
              <Send className="h-3 w-3" aria-hidden="true" />
              اختبار الاتصال
            </>
          )}
        </button>
      </div>

      {result && (
        <div
          className={`mt-2 flex items-start gap-1.5 text-xs ${
            result.ok ? 'text-emerald-700' : 'text-red-700'
          }`}
          role="status"
        >
          {result.ok ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{result.text}</span>
        </div>
      )}
    </div>
  );
}
