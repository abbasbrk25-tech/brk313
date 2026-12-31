import {useState} from 'react';
import {Download, Monitor, Smartphone, X} from 'lucide-react';
import {usePWAInstall, useOnlineStatus} from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, platform, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const buttonLabel = isInstallable
    ? platform === 'android'
      ? 'تثبيت على أندرويد'
      : platform === 'windows'
        ? 'تثبيت على ويندوز'
        : 'تثبيت التطبيق'
    : 'تثبيت على ويندوز وأندرويد';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-100 hover:bg-slate-800 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {buttonLabel}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 id="install-guide-title" className="text-lg font-semibold text-slate-900">
                  تثبيت BRK TUNING كتطبيق مستقل
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  يعمل التطبيق بسلاسة كنافذة مستقلة على أجهزة الكمبيوتر بنظام ويندوز والهواتف بنظام أندرويد.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Monitor className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>ويندوز (Chrome / Edge)</span>
                </div>
                <ol className="space-y-1.5 text-xs leading-relaxed text-slate-600 list-decimal list-inside">
                  <li>افتح التطبيق في متصفح Chrome أو Microsoft Edge.</li>
                  <li>اضغط على أيقونة التثبيت في شريط العنوان بالأعلى.</li>
                  <li>اختر «تثبيت» ليظهر التطبيق في قائمة ابدأ وسطح المكتب.</li>
                </ol>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Smartphone className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>أندرويد (Chrome)</span>
                </div>
                <ol className="space-y-1.5 text-xs leading-relaxed text-slate-600 list-decimal list-inside">
                  <li>افتح التطبيق في متصفح Google Chrome.</li>
                  <li>اضغط على زر القائمة (⋮) في أعلى المتصفح.</li>
                  <li>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              فهمت، إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
    >
      لا يوجد اتصال بالإنترنت حالياً. يمكنك تصفح سجل طلباتك المحفوظة، وسيتطلب إرسال الملفات عودة الاتصال.
    </div>
  );
}
