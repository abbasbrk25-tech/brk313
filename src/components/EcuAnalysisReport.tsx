import {useState} from 'react';
import {AlertCircle, Check, Cpu, ChevronDown, ChevronUp, Loader2} from 'lucide-react';
import type {EcuAnalysisSummary} from '../data/tuningOptions';

interface EcuAnalysisReportProps {
  analysis: EcuAnalysisSummary | null;
  isAnalyzing: boolean;
  error: string | null;
  onApplyToForm: () => void;
  appliedRecently: boolean;
}

const CONFIDENCE_TEXT: Record<EcuAnalysisSummary['confidence'], string> = {
  high: 'دقة استخراج عالية',
  medium: 'دقة استخراج متوسطة',
  low: 'معلومات محدودة داخل الملف',
};

const SOURCE_TEXT: Record<EcuAnalysisSummary['detectedMakeSource'], string> = {
  vin: 'عبر رقم الهيكل VIN',
  binary: 'من نصوص الملف',
  filename: 'من اسم الملف',
  none: '',
};

export function EcuAnalysisReport({
  analysis,
  isAnalyzing,
  error,
  onApplyToForm,
  appliedRecently,
}: EcuAnalysisReportProps) {
  const [showTokens, setShowTokens] = useState(false);

  if (isAnalyzing) {
    return (
      <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm text-slate-700">
        <Loader2 className="h-4 w-4 animate-spin text-blue-700 shrink-0" aria-hidden="true" />
        <span>جارٍ تحليل ملف وحدة التحكم واستخراج نوع السيارة ورقم الـ ECU وأرقام HW/SW...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  }

  if (!analysis) return null;

  const hasApplicableFields = Boolean(
    analysis.detectedMake ||
      analysis.ecuFamily ||
      analysis.ecuBrand ||
      analysis.hardwareNumber ||
      analysis.softwareNumber
  );

  const combinedEcu = [analysis.ecuBrand, analysis.ecuFamily].filter(Boolean).join(' ');

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <Cpu className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-900">
              نتائج تحليل ملف وحدة التحكم
            </h4>
            <p className="text-xs text-slate-500">
              {CONFIDENCE_TEXT[analysis.confidence]}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {analysis.expectedReadType}
            </p>
          </div>
        </div>

        {hasApplicableFields && (
          <button
            type="button"
            onClick={onApplyToForm}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {appliedRecently ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                تم التطبيق على النموذج
              </>
            ) : (
              'تطبيق البيانات على النموذج'
            )}
          </button>
        )}
      </div>

      {/* Extracted Data Grid */}
      <dl className="grid gap-x-6 gap-y-4 px-4 py-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-xs text-slate-500">الشركة المصنعة</dt>
          <dd className="mt-0.5 font-semibold text-slate-900">
            {analysis.detectedMake ? (
              <>
                {analysis.detectedMake}
                {analysis.detectedMakeSource !== 'none' && (
                  <span className="block text-[11px] font-normal text-slate-500">
                    {SOURCE_TEXT[analysis.detectedMakeSource]}
                  </span>
                )}
              </>
            ) : (
              <span className="font-normal text-slate-400">غير محددة داخل الملف</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-slate-500">وحدة التحكم (ECU)</dt>
          <dd className="mt-0.5 font-semibold text-slate-900" dir={combinedEcu ? 'ltr' : undefined}>
            {combinedEcu ? (
              <span className="block text-right">{combinedEcu}</span>
            ) : (
              <span className="font-normal text-slate-400">لم تُكتشف</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-slate-500">رقم العتاد (HW)</dt>
          <dd className="mt-0.5 font-mono text-xs font-medium text-slate-900 tabular-nums">
            {analysis.hardwareNumber ? (
              <span dir="ltr" className="inline-block">
                {analysis.hardwareNumber}
              </span>
            ) : (
              <span className="font-sans text-sm font-normal text-slate-400">غير موجود</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-slate-500">رقم البرنامج (SW)</dt>
          <dd className="mt-0.5 font-mono text-xs font-medium text-slate-900 tabular-nums">
            {analysis.softwareNumber ? (
              <span dir="ltr" className="inline-block">
                {analysis.softwareNumber}
              </span>
            ) : (
              <span className="font-sans text-sm font-normal text-slate-400">غير موجود</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-slate-500">رقم الهيكل (VIN)</dt>
          <dd className="mt-0.5 font-mono text-xs font-medium text-slate-900">
            {analysis.vin ? (
              <>
                <span dir="ltr" className="inline-block">
                  {analysis.vin}
                </span>
                {analysis.vinRegion && (
                  <span className="block font-sans text-[11px] font-normal text-slate-500">
                    المنشأ: {analysis.vinRegion}
                  </span>
                )}
              </>
            ) : (
              <span className="font-sans text-sm font-normal text-slate-400">غير مضمّن</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-slate-500">نسبة الفراغ (FF/00) / المعالج</dt>
          <dd className="mt-0.5 text-xs text-slate-900 tabular-nums">
            {analysis.fileType === 'archive' ? (
              <span className="text-slate-500">أرشيف مضغوط</span>
            ) : (
              <span className={analysis.looksBlank ? 'font-semibold text-amber-800' : 'font-medium'}>
                {analysis.blankRatioPercent}%
              </span>
            )}
            {analysis.mcuHint && (
              <span className="block font-mono text-[11px] text-slate-500" dir="ltr">
                {analysis.mcuHint}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {/* Diagnostic Notes */}
      {analysis.notes.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 space-y-1.5">
          {analysis.notes.map((note, idx) => (
            <p
              key={idx}
              className={`text-xs leading-relaxed ${
                analysis.looksBlank && note.includes('الفارغة')
                  ? 'font-medium text-amber-900'
                  : 'text-slate-600'
              }`}
            >
              {note}
            </p>
          ))}
        </div>
      )}

      {/* Inspectable Raw Evidence Strings */}
      {analysis.extractedTokens.length > 0 && (
        <div className="border-t border-slate-100 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowTokens((prev) => !prev)}
            aria-expanded={showTokens}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            {showTokens ? 'إخفاء المؤشرات التقنية المستخرجة' : `عرض المؤشرات التقنية المستخرجة (${analysis.extractedTokens.length})`}
            {showTokens ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {showTokens && (
            <ul className="mt-2 space-y-1 rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700" dir="ltr">
              {analysis.extractedTokens.map((token, idx) => (
                <li key={idx} className="truncate">
                  {token}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
