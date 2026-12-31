import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Send,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Cpu,
  ArrowDown,
  RotateCcw,
} from 'lucide-react';
import {
  CAR_MAKES,
  CATEGORY_LABELS,
  FUEL_TYPES,
  GEARBOX_TYPES,
  READING_MODES,
  READING_TOOLS,
  TUNING_OPTIONS,
  type EcuAnalysisSummary,
  type SubmittedRequestReceipt,
  type TuningOption,
} from './data/tuningOptions';
import {FileDropzone, formatFileSize, type AnalyzedFileInfo} from './components/FileDropzone';
import {EcuAnalysisReport} from './components/EcuAnalysisReport';
import {RequestHistory} from './components/RequestHistory';
import {TelegramSetupNotice, TelegramConnectionCheck} from './components/TelegramSetupNotice';
import {PWAInstallButton, OfflineBanner} from './components/PWAInstallBanner';

const HERO_IMAGE = '/src/assets/images/hero_ecu_bench_1798657602778.jpg';
const MODULE_IMAGE = '/src/assets/images/tuning_service_module_1798657602688.jpg';
const STORAGE_KEY = 'masar_ecu_receipts_v1';

function loadReceipts(): SubmittedRequestReceipt[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SubmittedRequestReceipt[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const formRef = useRef<HTMLElement>(null);

  const [telegramConfigured, setTelegramConfigured] = useState<boolean | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [moduleImgFailed, setModuleImgFailed] = useState(false);

  // Form state
  const [selectedFile, setSelectedFile] = useState<AnalyzedFileInfo | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<EcuAnalysisSummary | null>(null);
  const [isAnalyzingFile, setIsAnalyzingFile] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [appliedRecently, setAppliedRecently] = useState(false);

  const [make, setMake] = useState('Toyota');
  const [customMake, setCustomMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [engine, setEngine] = useState('');
  const [fuelType, setFuelType] = useState('ديزل');
  const [gearbox, setGearbox] = useState('أوتوماتيك');
  const [ecuInfo, setEcuInfo] = useState('');
  const [hardwareNumber, setHardwareNumber] = useState('');
  const [softwareNumber, setSoftwareNumber] = useState('');
  const [readingTool, setReadingTool] = useState('KESS3');
  const [readingMode, setReadingMode] = useState('OBD');
  const [checksumOption, setChecksumOption] = useState('أحتاج تصحيح Checksum في الملف المعدّل');

  const [selectedMods, setSelectedMods] = useState<string[]>([]);
  const [dtcCodes, setDtcCodes] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent'>('normal');

  const [customerName, setCustomerName] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');

  // Submission & history
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [latestReceipt, setLatestReceipt] = useState<SubmittedRequestReceipt | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [receipts, setReceipts] = useState<SubmittedRequestReceipt[]>(() => loadReceipts());

  useEffect(() => {
    let active = true;
    fetch('/api/config-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {telegramConfigured?: boolean} | null) => {
        if (active && data) {
          setTelegramConfigured(Boolean(data.telegramConfigured));
        }
      })
      .catch(() => {
        if (active) setTelegramConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(receipts.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [receipts]);

  const scrollToForm = () => {
    setLatestReceipt(null);
    formRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const toggleMod = (id: string) => {
    setSelectedMods((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resolvedMake = make === 'أخرى' ? customMake.trim() : make;
  const selectedModObjects = useMemo(
    () => TUNING_OPTIONS.filter((opt) => selectedMods.includes(opt.id)),
    [selectedMods]
  );

  const groupedOptions = useMemo(() => {
    const groups: Record<TuningOption['category'], TuningOption[]> = {
      performance: [],
      emissions: [],
      diagnostics: [],
      special: [],
    };
    for (const option of TUNING_OPTIONS) {
      groups[option.category].push(option);
    }
    return groups;
  }, []);

  const applyAnalysisFields = (summary: EcuAnalysisSummary, forceOverwrite: boolean) => {
    if (summary.detectedMake && CAR_MAKES.includes(summary.detectedMake)) {
      if (forceOverwrite || make === 'Toyota') {
        setMake(summary.detectedMake);
        setCustomMake('');
      }
    }
    const combinedEcu = [summary.ecuBrand, summary.ecuFamily].filter(Boolean).join(' ');
    if (combinedEcu && (forceOverwrite || !ecuInfo.trim())) {
      setEcuInfo(combinedEcu);
    }
    if (summary.hardwareNumber && (forceOverwrite || !hardwareNumber.trim())) {
      setHardwareNumber(summary.hardwareNumber);
    }
    if (summary.softwareNumber && (forceOverwrite || !softwareNumber.trim())) {
      setSoftwareNumber(summary.softwareNumber);
    }
    if (forceOverwrite) {
      setAppliedRecently(true);
      setTimeout(() => setAppliedRecently(false), 2000);
    }
  };

  const resetFormForNewRequest = () => {
    setSelectedFile(null);
    setFileError(null);
    setAnalysisResult(null);
    setIsAnalyzingFile(false);
    setAnalysisError(null);
    setAppliedRecently(false);
    setModel('');
    setYear('');
    setEngine('');
    setEcuInfo('');
    setHardwareNumber('');
    setSoftwareNumber('');
    setSelectedMods([]);
    setDtcCodes('');
    setNotes('');
    setUrgency('normal');
    setSubmitError(null);
    setLatestReceipt(null);
    formRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setFileError(null);

    if (!selectedFile) {
      setFileError('يرجى إرفاق ملف وحدة التحكم الإلكترونية أولاً.');
      formRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
      return;
    }

    if (!resolvedMake || !model.trim() || !year.trim()) {
      setSubmitError('يرجى إكمال بيانات السيارة الأساسية: النوع، الموديل، وسنة الصنع.');
      return;
    }

    if (selectedMods.length === 0) {
      setSubmitError('يرجى اختيار تعديل واحد على الأقل من قائمة التعديلات.');
      return;
    }

    if (!customerName.trim() || !contact.trim()) {
      setSubmitError('يرجى إدخال الاسم ووسيلة التواصل (معرّف تلكرام أو رقم الهاتف) لاستلام الرد.');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile.file);
      formData.append('make', make);
      formData.append('customMake', customMake.trim());
      formData.append('model', model.trim());
      formData.append('year', year.trim());
      formData.append('engine', engine.trim());
      formData.append('fuelType', fuelType);
      formData.append('gearbox', gearbox);
      formData.append('ecuInfo', ecuInfo.trim());
      formData.append('hardwareNumber', hardwareNumber.trim());
      formData.append('softwareNumber', softwareNumber.trim());
      formData.append('readingTool', readingTool);
      formData.append('readingMode', readingMode);
      formData.append('checksumOption', checksumOption);
      formData.append('modifications', JSON.stringify(selectedMods));
      formData.append('dtcCodes', dtcCodes.trim());
      formData.append('urgency', urgency);
      formData.append('customerName', customerName.trim());
      formData.append('contact', contact.trim());
      formData.append('notes', notes.trim());

      const response = await fetch('/api/submit-request', {
        method: 'POST',
        body: formData,
      });

      const data = (await response.json()) as
        | (SubmittedRequestReceipt & {success?: boolean; error?: string; code?: string})
        | null;

      if (!response.ok || !data?.success) {
        if (data?.code === 'TELEGRAM_NOT_CONFIGURED') {
          setTelegramConfigured(false);
        }
        setSubmitError(data?.error || 'تعذّر إرسال الطلب. يرجى المحاولة مرة أخرى.');
        return;
      }

      const receipt: SubmittedRequestReceipt = {
        referenceId: data.referenceId,
        submittedAt: data.submittedAt,
        fileName: data.fileName,
        fileSize: data.fileSize,
        sha256: data.sha256,
        make: data.make,
        model: data.model,
        year: data.year,
        ecuInfo: data.ecuInfo,
        modifications: data.modifications,
        dtcCodes: data.dtcCodes,
        urgency: data.urgency,
        customerName: data.customerName,
        contact: data.contact,
        telegramMessageId: data.telegramMessageId ?? null,
        detectedVin: data.detectedVin ?? analysisResult?.vin ?? null,
      };

      setLatestReceipt(receipt);
      setReceipts((prev) => [receipt, ...prev]);
      formRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
    } catch {
      setSubmitError('تعذّر الاتصال بالخادم لإرسال الملف. يرجى التحقق من الاتصال والمحاولة مجدداً.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyRef = async (refId: string) => {
    try {
      await navigator.clipboard.writeText(refId);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900">
      {/* Top Bar — Strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            dir="ltr"
            style={{fontFamily: 'var(--font-display)'}}
          >
            BRK TUNING
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#submit"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              رفع ملف
            </a>
            <a
              href="#services"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              التعديلات المتاحة
            </a>
            <a
              href="#how"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              طريقة العمل
            </a>
            <a
              href="#history"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              طلباتي
            </a>
          </nav>

          <button
            type="button"
            onClick={scrollToForm}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            إرسال طلب جديد
          </button>
        </div>
      </header>

      <main id="top">
        {/* Precision Hero */}
        <section className="border-b border-slate-200 bg-slate-950 text-white">
          <div className="mx-auto grid max-w-6xl items-stretch gap-8 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:py-16">
            <div className="flex flex-col justify-center lg:col-span-6">
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.6rem] lg:leading-[1.2]">
                بوابة إرسال ملفات وحدات التحكم الإلكترونية
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
                ارفع الملف المسحوب من وحدة التحكم (ECU) للسيارة، حدد بيانات المحرك والتعديل المطلوب، وسيصل الملف كاملاً مع بصمة التحقق مباشرة إلى تلكرام للمراجعة والتنفيذ.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToForm}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ابدأ برفع الملف
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <PWAInstallButton />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
                <span>يعمل على ويندوز وأندرويد</span>
                <span aria-hidden="true">·</span>
                <span>الصيغ: BIN · ORI · HEX · FLS · ZIP</span>
                <span aria-hidden="true">·</span>
                <span>الحد الأقصى 45 ميجابايت</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[240px] overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="لوحة وحدة تحكم إلكترونية لسيارة متصلة بأدوات القراءة والبرمجة"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-900 to-slate-800 p-8 text-center">
                    <Cpu className="h-10 w-10 text-slate-400" aria-hidden="true" />
                    <p className="text-sm text-slate-300">منصة استقبال ملفات وحدات التحكم ECU</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Conditional Telegram setup instructions if env vars are missing */}
        {telegramConfigured === false && <TelegramSetupNotice />}

        {/* Core Submission Workbench */}
        <section id="submit" ref={formRef} className="py-12 sm:py-16 scroll-mt-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-8">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                نموذج إرسال ملف وطلب تعديل
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                أكمل البيانات التالية بدقة لضمان تنفيذ التعديل المناسب على وحدة التحكم بأقصر وقت ممكن.
              </p>
            </div>

            {latestReceipt ? (
              <div className="rounded-xl border border-emerald-200 bg-white p-6 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl font-semibold text-slate-900">
                      تم إرسال الملف والطلب عبر تلكرام بنجاح
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      وصل ملف وحدة التحكم وكافة تفاصيل السيارة والتعديلات المطلوبة إلى تلكرام. احتفظ برقم الطلب التالي للمتابعة:
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                      <span className="text-xs text-slate-500">رقم الطلب المرجعي</span>
                      <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums" dir="ltr">
                        {latestReceipt.referenceId}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyRef(latestReceipt.referenceId)}
                        className="mr-auto inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedRef ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            تم النسخ
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            نسخ الرقم
                          </>
                        )}
                      </button>
                    </div>

                    <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <dt className="text-xs text-slate-500">السيارة</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {latestReceipt.make} {latestReceipt.model} ({latestReceipt.year})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">الملف المرفق</dt>
                        <dd className="mt-0.5 font-mono text-xs text-slate-900 truncate" dir="ltr">
                          {latestReceipt.fileName} ({formatFileSize(latestReceipt.fileSize)})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">التواصل للمتابعة</dt>
                        <dd className="mt-0.5 font-medium text-slate-900" dir="ltr">
                          {latestReceipt.contact}
                        </dd>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <dt className="text-xs text-slate-500">التعديلات المطلوبة</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {latestReceipt.modifications.join(' · ')}
                        </dd>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <dt className="text-xs text-slate-500">بصمة SHA-256</dt>
                        <dd className="mt-0.5 font-mono text-xs text-slate-700 break-all" dir="ltr">
                          {latestReceipt.sha256}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={resetFormForNewRequest}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        إرسال ملف آخر
                      </button>
                      <a
                        href="#history"
                        className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        عرض سجل طلباتي
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-8 lg:grid-cols-12 items-start">
                {/* Main Form Column */}
                <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 lg:col-span-8">
                  {/* 01. Upload */}
                  <div className="p-6 sm:p-8">
                    <h3 className="text-lg font-semibold text-slate-900">
                      01. ملف وحدة التحكم الإلكترونية (ECU)
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 mb-5">
                      ارفع الملف الأصلي المسحوب مباشرة من أداة القراءة دون تعديل اسمه إن أمكن.
                    </p>
                    <FileDropzone
                      selectedFile={selectedFile}
                      onFileSelected={setSelectedFile}
                      onAnalysisStart={() => {
                        setIsAnalyzingFile(true);
                        setAppliedRecently(false);
                      }}
                      onAnalysisComplete={(summary) => {
                        setIsAnalyzingFile(false);
                        setAnalysisResult(summary);
                        if (summary) {
                          applyAnalysisFields(summary, false);
                        }
                      }}
                      onAnalysisError={(msg) => {
                        setIsAnalyzingFile(false);
                        setAnalysisError(msg);
                      }}
                      errorMessage={fileError}
                      onError={setFileError}
                    />
                    <EcuAnalysisReport
                      analysis={analysisResult}
                      isAnalyzing={isAnalyzingFile}
                      error={analysisError}
                      appliedRecently={appliedRecently}
                      onApplyToForm={() => {
                        if (analysisResult) {
                          applyAnalysisFields(analysisResult, true);
                        }
                      }}
                    />
                  </div>

                  {/* 02. Vehicle & ECU Info */}
                  <div className="p-6 sm:p-8">
                    <h3 className="text-lg font-semibold text-slate-900">
                      02. بيانات السيارة ووحدة التحكم
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 mb-5">
                      تساعد هذه البيانات في مطابقة رقم الخريطة والتحقق من توافق التعديل.
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <label htmlFor="make" className="block text-xs font-medium text-slate-700 mb-1.5">
                          الشركة المصنعة *
                        </label>
                        <select
                          id="make"
                          value={make}
                          onChange={(e) => setMake(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        >
                          {CAR_MAKES.map((brand) => (
                            <option key={brand} value={brand}>
                              {brand}
                            </option>
                          ))}
                        </select>
                      </div>

                      {make === 'أخرى' && (
                        <div>
                          <label htmlFor="customMake" className="block text-xs font-medium text-slate-700 mb-1.5">
                            اسم الشركة *
                          </label>
                          <input
                            id="customMake"
                            type="text"
                            value={customMake}
                            onChange={(e) => setCustomMake(e.target.value)}
                            placeholder="مثال: Changan"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          />
                        </div>
                      )}

                      <div>
                        <label htmlFor="model" className="block text-xs font-medium text-slate-700 mb-1.5">
                          الموديل *
                        </label>
                        <input
                          id="model"
                          type="text"
                          required
                          value={model}
                          onChange={(e) => setModel(e.target.value)}
                          placeholder="مثال: Hilux / Golf / E220"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="year" className="block text-xs font-medium text-slate-700 mb-1.5">
                          سنة الصنع *
                        </label>
                        <input
                          id="year"
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={4}
                          value={year}
                          onChange={(e) => setYear(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="مثال: 2021"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="engine" className="block text-xs font-medium text-slate-700 mb-1.5">
                          سعة المحرك / القدرة
                        </label>
                        <input
                          id="engine"
                          type="text"
                          value={engine}
                          onChange={(e) => setEngine(e.target.value)}
                          placeholder="مثال: 2.8L TD / 2.0 TSI"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="fuelType" className="block text-xs font-medium text-slate-700 mb-1.5">
                          نوع الوقود
                        </label>
                        <select
                          id="fuelType"
                          value={fuelType}
                          onChange={(e) => setFuelType(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        >
                          {FUEL_TYPES.map((fuel) => (
                            <option key={fuel} value={fuel}>
                              {fuel}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="gearbox" className="block text-xs font-medium text-slate-700 mb-1.5">
                          ناقل الحركة
                        </label>
                        <select
                          id="gearbox"
                          value={gearbox}
                          onChange={(e) => setGearbox(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        >
                          {GEARBOX_TYPES.map((gb) => (
                            <option key={gb} value={gb}>
                              {gb}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-100 pt-5">
                      <div className="sm:col-span-2 lg:col-span-1">
                        <label htmlFor="ecuInfo" className="block text-xs font-medium text-slate-700 mb-1.5">
                          نوع وحدة التحكم (ECU)
                        </label>
                        <input
                          id="ecuInfo"
                          type="text"
                          value={ecuInfo}
                          onChange={(e) => setEcuInfo(e.target.value)}
                          placeholder="مثال: Bosch EDC17C64"
                          dir="ltr"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 text-right placeholder:text-right placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="hw" className="block text-xs font-medium text-slate-700 mb-1.5">
                          رقم العتاد (HW)
                        </label>
                        <input
                          id="hw"
                          type="text"
                          value={hardwareNumber}
                          onChange={(e) => setHardwareNumber(e.target.value)}
                          placeholder="اختياري"
                          dir="ltr"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 text-right placeholder:font-sans placeholder:text-right placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="sw" className="block text-xs font-medium text-slate-700 mb-1.5">
                          رقم البرنامج (SW)
                        </label>
                        <input
                          id="sw"
                          type="text"
                          value={softwareNumber}
                          onChange={(e) => setSoftwareNumber(e.target.value)}
                          placeholder="اختياري"
                          dir="ltr"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 text-right placeholder:font-sans placeholder:text-right placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="readingTool" className="block text-xs font-medium text-slate-700 mb-1.5">
                          أداة القراءة المستخدمة
                        </label>
                        <select
                          id="readingTool"
                          value={readingTool}
                          onChange={(e) => setReadingTool(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        >
                          {READING_TOOLS.map((tool) => (
                            <option key={tool} value={tool}>
                              {tool}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-slate-700 mb-1.5">
                          وضع القراءة
                        </span>
                        <div
                          role="group"
                          aria-label="وضع القراءة"
                          className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1"
                        >
                          {READING_MODES.map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setReadingMode(mode)}
                              aria-pressed={readingMode === mode}
                              className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                readingMode === mode
                                  ? 'bg-white text-slate-900'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="checksumOption" className="block text-xs font-medium text-slate-700 mb-1.5">
                          تصحيح Checksum
                        </label>
                        <select
                          id="checksumOption"
                          value={checksumOption}
                          onChange={(e) => setChecksumOption(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        >
                          <option value="أحتاج تصحيح Checksum في الملف المعدّل">
                            تصحيح داخل الملف المعدّل
                          </option>
                          <option value="الأداة تصحح Checksum تلقائياً عند الكتابة">
                            الأداة تصححه تلقائياً
                          </option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 03. Tuning Modifications */}
                  <div className="p-6 sm:p-8">
                    <h3 className="text-lg font-semibold text-slate-900">
                      03. اختيار التعديلات المطلوبة *
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 mb-6">
                      يمكنك اختيار أكثر من تعديل معاً حسب حالة السيارة وملاحظاتك الفنية.
                    </p>

                    <div className="space-y-6">
                      {(['performance', 'emissions', 'diagnostics', 'special'] as const).map(
                        (cat) => (
                          <div key={cat}>
                            <h4 className="mb-3 text-xs font-semibold text-slate-500">
                              {CATEGORY_LABELS[cat]}
                            </h4>
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              {groupedOptions[cat].map((option) => {
                                const isActive = selectedMods.includes(option.id);
                                return (
                                  <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => toggleMod(option.id)}
                                    aria-pressed={isActive}
                                    className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-right transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                      isActive
                                        ? 'border-blue-600 bg-blue-50/70'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {option.title}
                                      </p>
                                      <p className="mt-0.5 font-mono text-xs text-slate-500" dir="ltr">
                                        {option.code}
                                      </p>
                                    </div>
                                    <span
                                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                                        isActive
                                          ? 'border-blue-700 bg-blue-700 text-white'
                                          : 'border-slate-300 bg-white'
                                      }`}
                                      aria-hidden="true"
                                    >
                                      {isActive && <Check className="h-3.5 w-3.5" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    {selectedMods.includes('dtc_off') && (
                      <div className="mt-5 border-t border-slate-100 pt-5">
                        <label htmlFor="dtcCodes" className="block text-xs font-medium text-slate-700 mb-1.5">
                          أكواد الأعطال المطلوب إلغاؤها (DTC Codes)
                        </label>
                        <input
                          id="dtcCodes"
                          type="text"
                          value={dtcCodes}
                          onChange={(e) => setDtcCodes(e.target.value)}
                          placeholder="مثال: P0420, P2002, P0401"
                          dir="ltr"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 text-right placeholder:font-sans placeholder:text-right placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>
                    )}

                    <div className="mt-6 border-t border-slate-100 pt-5">
                      <span className="block text-xs font-medium text-slate-700 mb-2">
                        أولوية التنفيذ
                      </span>
                      <div className="inline-flex rounded-lg bg-slate-100 p-1">
                        <button
                          type="button"
                          onClick={() => setUrgency('normal')}
                          className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            urgency === 'normal'
                              ? 'bg-white text-slate-900'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          عادي
                        </button>
                        <button
                          type="button"
                          onClick={() => setUrgency('urgent')}
                          className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            urgency === 'urgent'
                              ? 'bg-white text-amber-800'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          مستعجل
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 04. Contact & Notes */}
                  <div className="p-6 sm:p-8">
                    <h3 className="text-lg font-semibold text-slate-900">
                      04. بيانات التواصل والملاحظات
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 mb-5">
                      أدخل معرّف تلكرام أو رقم الهاتف ليتم إرسال الملف المعدّل إليك مباشرة.
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="customerName" className="block text-xs font-medium text-slate-700 mb-1.5">
                          الاسم الكامل أو اسم الورشة *
                        </label>
                        <input
                          id="customerName"
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="مثال: أحمد العلي"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="contact" className="block text-xs font-medium text-slate-700 mb-1.5">
                          معرّف تلكرام أو رقم واتساب *
                        </label>
                        <input
                          id="contact"
                          type="text"
                          required
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          placeholder="@username أو +964..."
                          dir="ltr"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 text-right placeholder:text-right placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <label htmlFor="notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                        ملاحظات فنية إضافية
                      </label>
                      <textarea
                        id="notes"
                        rows={4}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="اذكر أي تعديلات ميكانيكية على السيارة (مثل عادم، إنتركولر، تيربو)، نوع الوقود، أو أي مشكلة تظهر حالياً."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                  </div>
                </div>

                {/* Sticky Live Summary Panel */}
                <aside className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 lg:sticky lg:top-24">
                  <h3 className="text-base font-semibold text-slate-900">ملخص الطلب</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    سيتم إرسال هذه البيانات مع الملف المرفق مباشرة إلى تلكرام.
                  </p>

                  <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">الملف</dt>
                      <dd className="text-left font-medium text-slate-900 truncate max-w-[190px]" dir="ltr">
                        {selectedFile
                          ? `${selectedFile.file.name}`
                          : 'لم يُرفع بعد'}
                      </dd>
                    </div>
                    {selectedFile && (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500 shrink-0">الحجم</dt>
                        <dd className="font-mono text-xs text-slate-700 tabular-nums" dir="ltr">
                          {formatFileSize(selectedFile.file.size)}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">السيارة</dt>
                      <dd className="text-left font-medium text-slate-900">
                        {resolvedMake || model || year
                          ? `${resolvedMake} ${model} ${year ? `(${year})` : ''}`.trim()
                          : 'غير مكتمل'}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">الأداة</dt>
                      <dd className="text-left text-slate-800">
                        {readingTool} · {readingMode}
                      </dd>
                    </div>
                    {(ecuInfo || hardwareNumber || softwareNumber || analysisResult?.vin) && (
                      <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                        {ecuInfo && (
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 shrink-0">وحدة التحكم</dt>
                            <dd className="text-left font-medium text-slate-900 truncate max-w-[180px]" dir="ltr">
                              {ecuInfo}
                            </dd>
                          </div>
                        )}
                        {hardwareNumber && (
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 shrink-0">HW</dt>
                            <dd className="text-left font-mono text-slate-800" dir="ltr">
                              {hardwareNumber}
                            </dd>
                          </div>
                        )}
                        {softwareNumber && (
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 shrink-0">SW</dt>
                            <dd className="text-left font-mono text-slate-800" dir="ltr">
                              {softwareNumber}
                            </dd>
                          </div>
                        )}
                        {analysisResult?.vin && (
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-slate-500 shrink-0">VIN</dt>
                            <dd className="text-left font-mono text-slate-800" dir="ltr">
                              {analysisResult.vin}
                            </dd>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">الأولوية</dt>
                      <dd
                        className={`font-medium ${
                          urgency === 'urgent' ? 'text-amber-700' : 'text-slate-800'
                        }`}
                      >
                        {urgency === 'urgent' ? 'مستعجل' : 'عادي'}
                      </dd>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <dt className="text-slate-500 mb-1.5">
                        التعديلات المحددة ({selectedModObjects.length})
                      </dt>
                      <dd className="text-xs leading-relaxed text-slate-800">
                        {selectedModObjects.length > 0
                          ? selectedModObjects.map((m) => m.code).join(' · ')
                          : 'لم يتم اختيار تعديلات بعد.'}
                      </dd>
                    </div>
                  </dl>

                  {submitError && (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        جارٍ الإرسال عبر تلكرام...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        إرسال الملف عبر تلكرام
                      </>
                    )}
                  </button>

                  {telegramConfigured === false && (
                    <p className="mt-2.5 text-center text-xs text-amber-800">
                      يجب إعداد متغيرات تلكرام على الخادم قبل الإرسال الفعلي.
                    </p>
                  )}

                  <TelegramConnectionCheck configured={telegramConfigured} />
                </aside>
              </form>
            )}
          </div>
        </section>

        {/* Supported Modifications Catalog */}
        <section id="services" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-12 items-start">
              <div className="lg:col-span-4">
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                  التعديلات البرمجية المدعومة
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  ندعم قراءات OBD وBench وBoot لأغلب وحدات التحكم الشائعة مثل Bosch وSiemens وDelphi وDenso وContinental وMarelli.
                </p>

                <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {!moduleImgFailed ? (
                    <img
                      src={MODULE_IMAGE}
                      alt="وحدة تحكم إلكترونية للمحرك بغلاف ألمنيوم مصقول"
                      referrerPolicy="no-referrer"
                      onError={() => setModuleImgFailed(true)}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-slate-400">
                      <Cpu className="h-10 w-10" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-8">
                <div className="overflow-hidden rounded-xl border border-slate-200 divide-y divide-slate-200">
                  {TUNING_OPTIONS.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{item.description}</p>
                      </div>
                      <span
                        className="font-mono text-xs text-slate-500 whitespace-nowrap shrink-0"
                        dir="ltr"
                      >
                        {item.code}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-t border-slate-200 py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              آلية استلام وتنفيذ الطلب
            </h2>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  num: '01',
                  title: 'اسحب الملف الأصلي',
                  desc: 'اقرأ الملف من السيارة باستخدام أداتك المعتادة بصيغة BIN أو ORI أو HEX أو مضغوطاً.',
                },
                {
                  num: '02',
                  title: 'أرفقه واختر التعديل',
                  desc: 'ارفع الملف وحدد بيانات المحرك وECU وقائمة التعديلات وأكواد الأعطال إن وجدت.',
                },
                {
                  num: '03',
                  title: 'وصول فوري إلى تلكرام',
                  desc: 'يُرسل الملف نفسه مع كامل التفاصيل الفنية ورقم طلب مرجعي وبصمة SHA-256 مباشرة.',
                },
                {
                  num: '04',
                  title: 'التنفيذ وإعادة الملف',
                  desc: 'تتم مراجعة الملف وتنفيذ التعديل وإرساله إليك عبر وسيلة التواصل التي حددتها.',
                },
              ].map((step) => (
                <div key={step.num} className="border-t border-slate-300 pt-4">
                  <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Customer Local History */}
        <RequestHistory
          receipts={receipts}
          onClearHistory={() => setReceipts([])}
          onStartNewRequest={scrollToForm}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>BRK TUNING · يعمل على ويندوز وأندرويد</p>
          <p className="tabular-nums">جميع الملفات تُنقل مباشرة عبر الخادم إلى تيليجرام ولا تُخزّن على القرص.</p>
        </div>
      </footer>

      <OfflineBanner />
    </div>
  );
}
