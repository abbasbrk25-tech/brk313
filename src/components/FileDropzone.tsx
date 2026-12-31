import React, {useRef, useState} from 'react';
import {Upload, FileCode2, X, AlertCircle, CheckCircle2} from 'lucide-react';
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  type EcuAnalysisSummary,
} from '../data/tuningOptions';

export interface AnalyzedFileInfo {
  file: File;
  sha256: string;
  headerHex: string;
  looksBlank: boolean;
}

interface FileDropzoneProps {
  selectedFile: AnalyzedFileInfo | null;
  onFileSelected: (info: AnalyzedFileInfo | null) => void;
  onAnalysisStart: () => void;
  onAnalysisComplete: (summary: EcuAnalysisSummary | null) => void;
  onAnalysisError: (msg: string | null) => void;
  errorMessage: string | null;
  onError: (msg: string | null) => void;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function analyzeFileLocally(file: File): Promise<AnalyzedFileInfo> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const sha256 = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

  const bytes = new Uint8Array(buffer);
  const previewSlice = bytes.slice(0, Math.min(8, bytes.length));
  const headerHex = Array.from(previewSlice)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  let looksBlank = false;
  if (bytes.length >= 64) {
    const sampleSize = Math.min(bytes.length, 32768);
    let allFF = true;
    let all00 = true;
    for (let i = 0; i < sampleSize; i += 1) {
      if (bytes[i] !== 0xff) allFF = false;
      if (bytes[i] !== 0x00) all00 = false;
      if (!allFF && !all00) break;
    }
    looksBlank = allFF || all00;
  }

  return {file, sha256, headerHex, looksBlank};
}

export function FileDropzone({
  selectedFile,
  onFileSelected,
  onAnalysisStart,
  onAnalysisComplete,
  onAnalysisError,
  errorMessage,
  onError,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);

  const runServerAnalysis = async (file: File) => {
    onAnalysisError(null);
    onAnalysisStart();
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/analyze-ecu', {
        method: 'POST',
        body: formData,
      });
      const data = (await response.json()) as
        | (EcuAnalysisSummary & {error?: string})
        | null;

      if (!response.ok || !data || data.error) {
        onAnalysisComplete(null);
        onAnalysisError(
          data?.error || 'تعذّر تحليل محتوى الملف تلقائياً. يمكنك تعبئة البيانات يدوياً والمتابعة.'
        );
        return;
      }

      onAnalysisComplete(data);
    } catch {
      onAnalysisComplete(null);
      onAnalysisError('تعذّر الاتصال بخدمة التحليل. يمكنك تعبئة البيانات يدوياً وإرسال الملف.');
    }
  };

  const handleRawFile = async (file: File | undefined) => {
    if (!file) return;
    onError(null);
    onAnalysisComplete(null);
    onAnalysisError(null);

    const lastDot = file.name.lastIndexOf('.');
    const ext = lastDot >= 0 ? file.name.slice(lastDot).toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      onError(
        `صيغة الملف (${ext || 'بدون امتداد'}) غير مدعومة. يرجى رفع ملف بصيغة BIN أو ORI أو HEX أو ZIP أو FLS أو مشابهة.`
      );
      return;
    }

    if (file.size === 0) {
      onError('الملف المحدد فارغ (0 بايت). يرجى التحقق من سحب الملف بشكل صحيح.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      onError('حجم الملف أكبر من 45 ميجابايت. يرجى ضغطه بصيغة ZIP أو التحقق من حجم القراءة.');
      return;
    }

    setIsReading(true);
    try {
      const analyzed = await analyzeFileLocally(file);
      onFileSelected(analyzed);
      setIsReading(false);
      void runServerAnalysis(file);
    } catch {
      setIsReading(false);
      onError('تعذّر قراءة الملف على الجهاز. يرجى المحاولة مرة أخرى.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleRawFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleRawFile(file);
    e.target.value = '';
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        onChange={handleChange}
        className="hidden"
        aria-label="اختيار ملف وحدة التحكم الإلكترونية"
      />

      {!selectedFile ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : errorMessage
                ? 'border-red-400 bg-red-50/40'
                : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            {isReading ? 'جارٍ قراءة الملف وحساب البصمة...' : 'اسحب ملف وحدة التحكم هنا أو اضغط للاختيار'}
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            BIN · ORI · MOD · HEX · FLS · FRF · SGO · MPC · EPR · ZIP · RAR
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            يتم تحليل الملف تلقائياً لاستخراج نوع السيارة ورقم الـ ECU · الحد الأقصى 45 ميجابايت
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-blue-700">
                <FileCode2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-mono text-sm font-medium text-slate-900" dir="ltr">
                  {selectedFile.file.name}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 tabular-nums">
                  <span>{formatFileSize(selectedFile.file.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono" dir="ltr">
                    SHA-256: {selectedFile.sha256.slice(0, 14)}…
                  </span>
                </div>
                {selectedFile.headerHex && (
                  <p className="mt-1.5 font-mono text-xs text-slate-500" dir="ltr">
                    Header: {selectedFile.headerHex}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                استبدال
              </button>
              <button
                type="button"
                onClick={() => {
                  onFileSelected(null);
                  onAnalysisComplete(null);
                  onAnalysisError(null);
                  onError(null);
                }}
                aria-label="إزالة الملف"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {selectedFile.looksBlank ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                تنبيه فني: يبدو أن بداية الملف تحتوي على قيم متكررة (FF أو 00). تأكد من أن القراءة تمت بنجاح قبل الإرسال.
              </span>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تم التحقق من سلامة قراءة الملف محلياً وحساب بصمة SHA-256.</span>
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="mt-2.5 flex items-start gap-2 text-xs font-medium text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
