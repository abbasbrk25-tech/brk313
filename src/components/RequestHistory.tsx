import {useMemo, useState} from 'react';
import {Copy, Check, Search, Trash2, ChevronDown, ChevronUp, ArrowUpLeft} from 'lucide-react';
import type {SubmittedRequestReceipt} from '../data/tuningOptions';
import {formatFileSize} from './FileDropzone';

interface RequestHistoryProps {
  receipts: SubmittedRequestReceipt[];
  onClearHistory: () => void;
  onStartNewRequest: () => void;
}

export function RequestHistory({
  receipts,
  onClearHistory,
  onStartNewRequest,
}: RequestHistoryProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'urgent' | 'normal'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return receipts.filter((item) => {
      if (filter !== 'all' && item.urgency !== filter) return false;
      if (!q) return true;
      return (
        item.referenceId.toLowerCase().includes(q) ||
        item.make.toLowerCase().includes(q) ||
        item.model.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        item.ecuInfo.toLowerCase().includes(q)
      );
    });
  }, [receipts, query, filter]);

  const handleCopy = async (item: SubmittedRequestReceipt) => {
    const summary = [
      `رقم الطلب: ${item.referenceId}`,
      `السيارة: ${item.make} ${item.model} (${item.year})`,
      item.ecuInfo ? `ECU: ${item.ecuInfo}` : '',
      `الملف: ${item.fileName} (${formatFileSize(item.fileSize)})`,
      `SHA-256: ${item.sha256}`,
      `التعديلات: ${item.modifications.join('، ')}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(item.referenceId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  return (
    <section id="history" className="py-16 border-t border-slate-200">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              سجل طلباتي المرسلة
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              تُحفظ إيصالات الطلبات التي أرسلتها من هذا المتصفح لتسهيل مراجعة رقم الطلب والبصمة الفنية.
            </p>
          </div>
          {receipts.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              مسح السجل المحلي
            </button>
          )}
        </div>

        {receipts.length === 0 ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <p className="text-base font-medium text-slate-900">لا توجد طلبات مرسلة بعد</p>
            <p className="mt-1.5 text-sm text-slate-600">
              عند إرسال أول ملف وحدة تحكم، سيظهر إيصاله ورقمه المرجعي وبصمته هنا تلقائياً.
            </p>
            <button
              type="button"
              onClick={onStartNewRequest}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              رفع أول ملف
              <ArrowUpLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث برقم الطلب أو السيارة أو الملف"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
                {(
                  [
                    ['all', 'الكل'],
                    ['normal', 'عادي'],
                    ['urgent', 'مستعجل'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === value
                        ? 'bg-white text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <div className="px-6 py-8 text-center text-sm text-slate-500">
                  لا توجد طلبات مطابقة لعبارة البحث الحالية.
                </div>
              ) : (
                filtered.map((item) => {
                  const isExpanded = expandedId === item.referenceId;
                  const formattedDate = new Intl.DateTimeFormat('ar', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(item.submittedAt));

                  return (
                    <div key={item.referenceId} className="transition-colors hover:bg-slate-50/60">
                      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                            <span className="font-mono font-semibold text-slate-900 tabular-nums" dir="ltr">
                              {item.referenceId}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="font-medium text-slate-900">
                              {item.make} {item.model} ({item.year})
                            </span>
                            {item.urgency === 'urgent' && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="text-xs font-semibold text-amber-700">مستعجل</span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                            <span>{formattedDate}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono" dir="ltr">
                              {item.fileName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatFileSize(item.fileSize)}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopy(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copiedId === item.referenceId ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                تم النسخ
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                نسخ الملخص
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : item.referenceId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            aria-expanded={isExpanded}
                          >
                            التفاصيل
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-700">
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            <div>
                              <span className="block text-slate-500">التعديلات المطلوبة</span>
                              <span className="mt-0.5 block font-medium text-slate-900">
                                {item.modifications.join(' · ')}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-500">وحدة التحكم (ECU)</span>
                              <span className="mt-0.5 block font-medium text-slate-900">
                                {item.ecuInfo || 'غير محدد'}
                              </span>
                            </div>
                            {item.detectedVin && (
                              <div>
                                <span className="block text-slate-500">رقم الهيكل (VIN)</span>
                                <span className="mt-0.5 block font-mono font-medium text-slate-900" dir="ltr">
                                  {item.detectedVin}
                                </span>
                              </div>
                            )}
                            <div className={item.detectedVin ? 'sm:col-span-2 lg:col-span-3' : undefined}>
                              <span className="block text-slate-500">بصمة الملف SHA-256</span>
                              <span className="mt-0.5 block font-mono text-slate-900 break-all" dir="ltr">
                                {item.sha256}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
