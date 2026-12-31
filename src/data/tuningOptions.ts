export interface TuningOption {
  id: string;
  code: string;
  title: string;
  description: string;
  category: 'performance' | 'emissions' | 'diagnostics' | 'special';
}

export const ALLOWED_EXTENSIONS = [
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
];

export const MAX_FILE_SIZE_BYTES = 45 * 1024 * 1024; // 45 MB (Telegram limit is 50 MB)

export const TUNING_OPTIONS: TuningOption[] = [
  {
    id: 'stage1',
    code: 'Stage 1',
    title: 'رفع الأداء — المرحلة الأولى',
    description: 'تحسين القدرة والعزم مع الحفاظ على القطع الميكانيكية الأصلية للسيارة.',
    category: 'performance',
  },
  {
    id: 'stage2',
    code: 'Stage 2',
    title: 'رفع الأداء — المرحلة الثانية',
    description: 'برمجة للسيارات المزودة بتعديلات هوائية أو عادم مفتوح (Downpipe / Intake).',
    category: 'performance',
  },
  {
    id: 'dpf_off',
    code: 'DPF Off',
    title: 'إلغاء فلتر البيئة للديزل',
    description: 'إيقاف نظام DPF ودورات التنظيف الذاتي وإلغاء أعطاله من الخريطة.',
    category: 'emissions',
  },
  {
    id: 'egr_off',
    code: 'EGR Off',
    title: 'إلغاء صمام EGR',
    description: 'إغلاق صمام إعادة تدوير غاز العادم برمجياً لمنع تراكم الكربون.',
    category: 'emissions',
  },
  {
    id: 'adblue_off',
    code: 'AdBlue / SCR',
    title: 'إلغاء نظام أدبلو',
    description: 'تعطيل نظام حقن اليوريا SCR وحساسات NOx المرتبطة به.',
    category: 'emissions',
  },
  {
    id: 'cat_o2_off',
    code: 'Cat / O2 Off',
    title: 'إلغاء حساس الأكسجين / الكاتلايزر',
    description: 'إلغاء مراقبة الكفاءة بعد دبة التلوث لمنع ظهور لمبة المحرك.',
    category: 'emissions',
  },
  {
    id: 'dtc_off',
    code: 'DTC Off',
    title: 'إلغاء أكواد أعطال محددة',
    description: 'حذف أكواد أعطال بعينها من جدول الأعطال داخل وحدة التحكم.',
    category: 'diagnostics',
  },
  {
    id: 'speed_limiter',
    code: 'Vmax Off',
    title: 'إلغاء محدد السرعة',
    description: 'إزالة حد السرعة الأقصى المبرمج من المصنع داخل الملف.',
    category: 'performance',
  },
  {
    id: 'pops_bangs',
    code: 'Pops & Bangs',
    title: 'فرقعة العادم عند التهدئة',
    description: 'تعديل توقيت الإشعال والوقود لإصدار فرقعة رياضية خفيفة أو قوية.',
    category: 'performance',
  },
  {
    id: 'swirl_flaps',
    code: 'Swirl Off',
    title: 'إلغاء بوابات الدوامة',
    description: 'تعطيل بوابات الثلاجة المتغيرة وإلغاء أخطائها البرمجية.',
    category: 'emissions',
  },
  {
    id: 'immo_off',
    code: 'IMMO Off',
    title: 'إلغاء نظام منع التشغيل',
    description: 'تعطيل الإيموبلايزر للحالات الفنية أو استبدال وحدة التحكم.',
    category: 'special',
  },
  {
    id: 'tcu_tune',
    code: 'TCU Tune',
    title: 'برمجة ناقل الحركة (القير)',
    description: 'تسريع الاستجابة ورفع حدود العزم وتحسين نقاط التبديل.',
    category: 'performance',
  },
  {
    id: 'stock_restore',
    code: 'Custom / Ori',
    title: 'تعديل خاص أو استعادة ملف أصلي',
    description: 'تعديل مخصص حسب الملاحظات أو إرجاع الخريطة إلى وضع الوكالة.',
    category: 'special',
  },
];

export const CATEGORY_LABELS: Record<TuningOption['category'], string> = {
  performance: 'الأداء والعزم',
  emissions: 'أنظمة البيئة والعادم',
  diagnostics: 'الأعطال والتشخيص',
  special: 'برمجة خاصة',
};

export const CAR_MAKES = [
  'Toyota',
  'Mercedes-Benz',
  'BMW',
  'Audi',
  'Volkswagen',
  'Porsche',
  'Ford',
  'Chevrolet',
  'GMC',
  'Dodge',
  'Jeep',
  'Lexus',
  'Nissan',
  'Hyundai',
  'Kia',
  'Land Rover',
  'Skoda',
  'Seat',
  'Peugeot',
  'Renault',
  'Mazda',
  'Honda',
  'Mitsubishi',
  'Isuzu',
  'Volvo',
  'Fiat',
  'أخرى',
];

export const READING_TOOLS = [
  'KESS3',
  'KESS V2',
  'KTAG',
  'Autotuner',
  'Magic Motorsport Flex',
  'PCMFlash',
  'BitBox',
  'CMD Flash',
  'HP Tuners',
  'Alientech Powergate',
  'FGTech Galletto',
  'bFlash',
  'أخرى',
];

export const FUEL_TYPES = ['بنزين', 'ديزل', 'هجين'];
export const GEARBOX_TYPES = ['أوتوماتيك', 'يدوي', 'ثنائي الكلتش (DSG / DCT)', 'CVT'];
export const READING_MODES = ['OBD', 'Bench', 'Boot', 'BDM'];

export interface EcuAnalysisSummary {
  fileName: string;
  fileSize: number;
  fileSizeLabel: string;
  fileType: 'binary' | 'intel_hex' | 'archive';
  expectedReadType: string;
  headerHex: string;
  blankRatioPercent: number;
  looksBlank: boolean;
  confidence: 'high' | 'medium' | 'low';
  detectedMake: string | null;
  detectedMakeSource: 'vin' | 'binary' | 'filename' | 'none';
  ecuBrand: string | null;
  ecuFamily: string | null;
  hardwareNumber: string | null;
  softwareNumber: string | null;
  vin: string | null;
  vinRegion: string | null;
  mcuHint: string | null;
  extractedTokens: string[];
  notes: string[];
  sha256?: string;
}

export interface SubmittedRequestReceipt {
  referenceId: string;
  submittedAt: string;
  fileName: string;
  fileSize: number;
  sha256: string;
  make: string;
  model: string;
  year: string;
  ecuInfo: string;
  modifications: string[];
  dtcCodes: string;
  urgency: 'normal' | 'urgent';
  customerName: string;
  contact: string;
  telegramMessageId: number | null;
  detectedVin?: string | null;
}
