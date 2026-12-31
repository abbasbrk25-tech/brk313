import path from 'path';

export interface ExtractedField<T = string> {
  value: T;
  source: 'binary' | 'intel_hex' | 'filename' | 'none';
}

export interface EcuAnalysisResult {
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
}

const ARCHIVE_EXTENSIONS = new Set(['.zip', '.rar', '.7z']);

// Common WMI prefixes mapped to canonical car makes used by the form
const WMI_MAKE_MAP: Record<string, {make: string; region: string}> = {
  WVW: {make: 'Volkswagen', region: 'ألمانيا'},
  WV1: {make: 'Volkswagen', region: 'ألمانيا'},
  WV2: {make: 'Volkswagen', region: 'ألمانيا'},
  '3VW': {make: 'Volkswagen', region: 'المكسيك'},
  WAU: {make: 'Audi', region: 'ألمانيا'},
  WA1: {make: 'Audi', region: 'ألمانيا'},
  TRU: {make: 'Audi', region: 'المجر'},
  WBA: {make: 'BMW', region: 'ألمانيا'},
  WBS: {make: 'BMW', region: 'ألمانيا'},
  WBY: {make: 'BMW', region: 'ألمانيا'},
  '5UX': {make: 'BMW', region: 'الولايات المتحدة'},
  WDB: {make: 'Mercedes-Benz', region: 'ألمانيا'},
  WDD: {make: 'Mercedes-Benz', region: 'ألمانيا'},
  WDC: {make: 'Mercedes-Benz', region: 'ألمانيا'},
  W1K: {make: 'Mercedes-Benz', region: 'ألمانيا'},
  W1N: {make: 'Mercedes-Benz', region: 'ألمانيا'},
  W1V: {make: 'Mercedes-Benz', region: 'ألمانيا'},
  '4JG': {make: 'Mercedes-Benz', region: 'الولايات المتحدة'},
  WP0: {make: 'Porsche', region: 'ألمانيا'},
  WP1: {make: 'Porsche', region: 'ألمانيا'},
  TMB: {make: 'Skoda', region: 'التشيك'},
  VSS: {make: 'Seat', region: 'إسبانيا'},
  JT1: {make: 'Toyota', region: 'اليابان'},
  JT2: {make: 'Toyota', region: 'اليابان'},
  JTD: {make: 'Toyota', region: 'اليابان'},
  JTE: {make: 'Toyota', region: 'اليابان'},
  JTM: {make: 'Toyota', region: 'اليابان'},
  MR0: {make: 'Toyota', region: 'تايلاند'},
  NMT: {make: 'Toyota', region: 'تركيا'},
  '2T1': {make: 'Toyota', region: 'كندا'},
  '4T1': {make: 'Toyota', region: 'الولايات المتحدة'},
  '5TD': {make: 'Toyota', region: 'الولايات المتحدة'},
  JTH: {make: 'Lexus', region: 'اليابان'},
  JTJ: {make: 'Lexus', region: 'اليابان'},
  WF0: {make: 'Ford', region: 'ألمانيا'},
  '1FA': {make: 'Ford', region: 'الولايات المتحدة'},
  '1FT': {make: 'Ford', region: 'الولايات المتحدة'},
  '1FM': {make: 'Ford', region: 'الولايات المتحدة'},
  '3FA': {make: 'Ford', region: 'المكسيك'},
  '1G1': {make: 'Chevrolet', region: 'الولايات المتحدة'},
  '1GC': {make: 'Chevrolet', region: 'الولايات المتحدة'},
  '1GT': {make: 'GMC', region: 'الولايات المتحدة'},
  '1GK': {make: 'GMC', region: 'الولايات المتحدة'},
  '1C4': {make: 'Jeep', region: 'الولايات المتحدة'},
  '1J4': {make: 'Jeep', region: 'الولايات المتحدة'},
  '2C3': {make: 'Dodge', region: 'كندا'},
  '1B3': {make: 'Dodge', region: 'الولايات المتحدة'},
  JN1: {make: 'Nissan', region: 'اليابان'},
  JN8: {make: 'Nissan', region: 'اليابان'},
  SJN: {make: 'Nissan', region: 'المملكة المتحدة'},
  '1N4': {make: 'Nissan', region: 'الولايات المتحدة'},
  KMH: {make: 'Hyundai', region: 'كوريا الجنوبية'},
  KM8: {make: 'Hyundai', region: 'كوريا الجنوبية'},
  TMA: {make: 'Hyundai', region: 'التشيك'},
  '5NP': {make: 'Hyundai', region: 'الولايات المتحدة'},
  KNA: {make: 'Kia', region: 'كوريا الجنوبية'},
  KND: {make: 'Kia', region: 'كوريا الجنوبية'},
  U5Y: {make: 'Kia', region: 'سلوفاكيا'},
  SAL: {make: 'Land Rover', region: 'المملكة المتحدة'},
  VF3: {make: 'Peugeot', region: 'فرنسا'},
  VF1: {make: 'Renault', region: 'فرنسا'},
  JMZ: {make: 'Mazda', region: 'اليابان'},
  JM1: {make: 'Mazda', region: 'اليابان'},
  JHM: {make: 'Honda', region: 'اليابان'},
  SHH: {make: 'Honda', region: 'المملكة المتحدة'},
  '1HG': {make: 'Honda', region: 'الولايات المتحدة'},
  JMB: {make: 'Mitsubishi', region: 'اليابان'},
  MMB: {make: 'Mitsubishi', region: 'تايلاند'},
  JAA: {make: 'Isuzu', region: 'اليابان'},
  MP1: {make: 'Isuzu', region: 'تايلاند'},
  YV1: {make: 'Volvo', region: 'السويد'},
  ZFA: {make: 'Fiat', region: 'إيطاليا'},
};

const MAKE_KEYWORDS: Array<{make: string; patterns: RegExp[]}> = [
  {make: 'Mercedes-Benz', patterns: [/\bMERCEDES\b/i, /\bDAIMLER\b/i, /\bMB[\s_-]?(?:EDC|MED|CRD|SID)/i]},
  {make: 'Volkswagen', patterns: [/\bVOLKSWAGEN\b/i, /\bVAG\b/i, /\bVW[\s_-]?(?:EDC|MED|SIMOS|PCR)/i]},
  {make: 'Audi', patterns: [/\bAUDI\b/i]},
  {make: 'BMW', patterns: [/\bBMW\b/i, /\bDDE[0-9]{1,2}\b/i, /\bMSV[0-9]{2}\b/i, /\bMEVD17/i]},
  {make: 'Toyota', patterns: [/\bTOYOTA\b/i, /\bHILUX\b/i, /\bLAND[\s_-]?CRUISER\b/i, /\bPRADO\b/i, /\bCAMRY\b/i]},
  {make: 'Lexus', patterns: [/\bLEXUS\b/i]},
  {make: 'Ford', patterns: [/\bFORD\b/i, /\bFOMOCO\b/i]},
  {make: 'Chevrolet', patterns: [/\bCHEVROLET\b/i, /\bCHEVY\b/i, /\bACDELCO\b/i]},
  {make: 'GMC', patterns: [/\bGMC\b/i, /\bYUKON\b/i, /\bSIERRA\b/i]},
  {make: 'Dodge', patterns: [/\bDODGE\b/i, /\bCHALLENGER\b/i, /\bCHARGER\b/i]},
  {make: 'Jeep', patterns: [/\bJEEP\b/i, /\bWRANGLER\b/i, /\bCHEROKEE\b/i]},
  {make: 'Nissan', patterns: [/\bNISSAN\b/i, /\bPATROL\b/i, /\bNAVARA\b/i]},
  {make: 'Hyundai', patterns: [/\bHYUNDAI\b/i, /\bHMC\b/i]},
  {make: 'Kia', patterns: [/\bKIA\b/i]},
  {make: 'Land Rover', patterns: [/\bLAND[\s_-]?ROVER\b/i, /\bRANGE[\s_-]?ROVER\b/i]},
  {make: 'Porsche', patterns: [/\bPORSCHE\b/i]},
  {make: 'Skoda', patterns: [/\bSKODA\b/i]},
  {make: 'Seat', patterns: [/\bSEAT\b/i]},
  {make: 'Peugeot', patterns: [/\bPEUGEOT\b/i]},
  {make: 'Renault', patterns: [/\bRENAULT\b/i]},
  {make: 'Mazda', patterns: [/\bMAZDA\b/i]},
  {make: 'Honda', patterns: [/\bHONDA\b/i]},
  {make: 'Mitsubishi', patterns: [/\bMITSUBISHI\b/i]},
  {make: 'Isuzu', patterns: [/\bISUZU\b/i, /\bD[\s_-]?MAX\b/i]},
  {make: 'Volvo', patterns: [/\bVOLVO\b/i]},
  {make: 'Fiat', patterns: [/\bFIAT\b/i]},
];

const ECU_FAMILY_PATTERNS: Array<{brand: string; regex: RegExp}> = [
  {brand: 'Bosch', regex: /\b(EDC1[567][A-Z]{0,3}[0-9]{0,2}(?:\.[0-9]+)?)\b/i},
  {brand: 'Bosch', regex: /\b(MED17(?:\.[0-9]+){1,2})\b/i},
  {brand: 'Bosch', regex: /\b(MEVD17(?:\.[0-9]+){1,2})\b/i},
  {brand: 'Bosch', regex: /\b(ME17(?:\.[0-9]+){1,2})\b/i},
  {brand: 'Bosch', regex: /\b(ME7(?:\.[0-9]+){1,2})\b/i},
  {brand: 'Bosch', regex: /\b(MD1[A-Z]{2}[0-9]{3})\b/i},
  {brand: 'Bosch', regex: /\b(MG1[A-Z]{2}[0-9]{3})\b/i},
  {brand: 'Continental / Siemens', regex: /\b(SIMOS[\s_-]?[0-9]{1,2}(?:\.[0-9]+)?)\b/i},
  {brand: 'Continental / Siemens', regex: /\b(SID[0-9]{3}[A-Z]?)\b/i},
  {brand: 'Continental / Siemens', regex: /\b(PCR2\.1)\b/i},
  {brand: 'Continental / Siemens', regex: /\b(EMS3[0-9]{3})\b/i},
  {brand: 'Continental / Siemens', regex: /\b(MS[SV][0-9]{2,3})\b/i},
  {brand: 'Continental / Siemens', regex: /\b(MS4[0-9])\b/i},
  {brand: 'Continental / Siemens', regex: /\b(MSD8[0-9])\b/i},
  {brand: 'Delphi', regex: /\b(DCM[0-9]\.[0-9][A-Z]?)\b/i},
  {brand: 'Delphi', regex: /\b(CRD[0-9](?:\.[0-9]+)?)\b/i},
  {brand: 'Delphi', regex: /\b(MT[0-9]{2}(?:\.[0-9]+)?)\b/i},
  {brand: 'Magneti Marelli', regex: /\b(MJD[0-9][A-Z0-9]{1,4})\b/i},
  {brand: 'Magneti Marelli', regex: /\b(IAW[0-9][A-Z0-9]{1,4})\b/i},
  {brand: 'ACDelco', regex: /\b(E(?:38|39|40|67|78|80|82|83|84|92|98))\b/i},
  {brand: 'Denso', regex: /\b(DENSO[\s_-]?(?:GEN[0-9]|SH[0-9]{4}|NEC|275[0-9]{3})?)\b/i},
  {brand: 'Hitachi', regex: /\b(HITACHI[\s_-]?[A-Z0-9]{0,6})\b/i},
  {brand: 'Keihin', regex: /\b(KEIHIN[\s_-]?[A-Z0-9]{0,6})\b/i},
  {brand: 'Temic / Bosch', regex: /\b(DQ[0-9]{3}|DL[0-9]{3}|ZF[0-9]HP)\b/i},
];

const MCU_PATTERNS: Array<{label: string; regex: RegExp}> = [
  {label: 'Infineon TriCore TC397', regex: /\bTC397\b/i},
  {label: 'Infineon TriCore TC297', regex: /\bTC297\b/i},
  {label: 'Infineon TriCore TC1797', regex: /\bTC1797\b/i},
  {label: 'Infineon TriCore TC1796', regex: /\bTC1796\b/i},
  {label: 'Infineon TriCore TC1793', regex: /\bTC1793\b/i},
  {label: 'Infineon TriCore TC1791', regex: /\bTC1791\b/i},
  {label: 'Infineon TriCore TC1782', regex: /\bTC1782\b/i},
  {label: 'Infineon TriCore TC1767', regex: /\bTC1767\b/i},
  {label: 'Infineon TriCore TC1766', regex: /\bTC1766\b/i},
  {label: 'Freescale MPC5566', regex: /\bMPC5566\b/i},
  {label: 'Freescale MPC5554', regex: /\bMPC5554\b/i},
  {label: 'Freescale MPC5634', regex: /\bMPC5634\b/i},
  {label: 'Freescale MPC5674', regex: /\bMPC5674\b/i},
  {label: 'Renesas SH7058', regex: /\bSH7058\b/i},
  {label: 'Renesas SH72546', regex: /\bSH72546\b/i},
  {label: 'Renesas SH72531', regex: /\bSH72531\b/i},
  {label: 'Renesas RH850', regex: /\bRH850\b/i},
  {label: 'ST10F275', regex: /\bST10F275\b/i},
  {label: 'Infineon C167', regex: /\bC167\b/i},
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferExpectedReadType(bytes: number, isArchive: boolean): string {
  if (isArchive) return 'أرشيف مضغوط (يحتاج فك الضغط للفحص الداخلي)';
  if (bytes <= 16 * 1024) return 'ذاكرة EEPROM صغيرة (≤ 16 KB)';
  if (bytes <= 128 * 1024) return 'ذاكرة EEPROM / Calibration (≤ 128 KB)';
  if (bytes === 256 * 1024 || bytes === 512 * 1024) return `Flash / Maps (${Math.round(bytes / 1024)} KB)`;
  if (bytes === 1024 * 1024) return 'Flash / Maps (1 MB)';
  if (bytes === 1536 * 1024) return 'Flash / Maps (1.5 MB)';
  if (bytes === 2 * 1024 * 1024) return 'Flash / Maps (2 MB)';
  if (bytes === 3 * 1024 * 1024) return 'Full Flash / Bench (3 MB)';
  if (bytes === 4 * 1024 * 1024) return 'Full Flash / Bench (4 MB)';
  if (bytes === 6 * 1024 * 1024 || bytes === 8 * 1024 * 1024) {
    return `Full Boot / Micro (${Math.round(bytes / (1024 * 1024))} MB)`;
  }
  return `حجم ملف غير قياسي (${formatBytes(bytes)})`;
}

function decodeIntelHexIfApplicable(buffer: Buffer): Buffer | null {
  const head = buffer.subarray(0, Math.min(256, buffer.length)).toString('ascii');
  if (!/^:[0-9A-Fa-f]{10}/.test(head.trimStart())) {
    return null;
  }

  const text = buffer.toString('ascii');
  const lines = text.split(/\r?\n/);
  const chunks: Buffer[] = [];
  let validLines = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith(':') || trimmed.length < 11) continue;
    const byteCount = parseInt(trimmed.slice(1, 3), 16);
    const recordType = trimmed.slice(7, 9);
    if (Number.isNaN(byteCount)) continue;
    if (recordType === '00' && trimmed.length >= 9 + byteCount * 2) {
      const hexPayload = trimmed.slice(9, 9 + byteCount * 2);
      if (/^[0-9A-Fa-f]+$/.test(hexPayload)) {
        chunks.push(Buffer.from(hexPayload, 'hex'));
        validLines += 1;
      }
    }
    if (validLines >= 200000) break;
  }

  if (validLines === 0) return null;
  return Buffer.concat(chunks);
}

function computeBlankStats(buffer: Buffer): {blankRatioPercent: number; looksBlank: boolean} {
  if (buffer.length === 0) return {blankRatioPercent: 100, looksBlank: true};
  // Sample uniformly up to 256 KB so multi-MB files analyze in a few ms
  const maxSamples = 262144;
  const step = buffer.length > maxSamples ? Math.floor(buffer.length / maxSamples) : 1;
  let total = 0;
  let blank = 0;
  for (let i = 0; i < buffer.length; i += step) {
    const b = buffer[i];
    if (b === 0xff || b === 0x00) blank += 1;
    total += 1;
  }
  const ratio = total > 0 ? Math.round((blank / total) * 1000) / 10 : 100;
  return {
    blankRatioPercent: ratio,
    looksBlank: ratio >= 98.5 && buffer.length >= 64,
  };
}

function extractPrintableStrings(buffer: Buffer): string[] {
  // Scan up to 16 MB for ASCII printable sequences length >= 5
  const scanLimit = Math.min(buffer.length, 16 * 1024 * 1024);
  const strings: string[] = [];
  let start = -1;

  for (let i = 0; i < scanLimit; i += 1) {
    const byte = buffer[i];
    const isPrintable = byte >= 0x20 && byte <= 0x7e;
    if (isPrintable) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      const len = i - start;
      if (len >= 5 && len <= 120) {
        const str = buffer.subarray(start, i).toString('ascii').trim();
        if (str.length >= 5) {
          strings.push(str);
        }
      }
      start = -1;
    }
    if (strings.length >= 25000) break;
  }

  if (start !== -1) {
    const len = scanLimit - start;
    if (len >= 5 && len <= 120) {
      const str = buffer.subarray(start, scanLimit).toString('ascii').trim();
      if (str.length >= 5) strings.push(str);
    }
  }

  return strings;
}

function findVin(combinedText: string): {vin: string; make: string; region: string} | null {
  const candidates = combinedText.match(/\b[A-HJ-NPR-Z0-9]{17}\b/g);
  if (!candidates) return null;

  for (const candidate of candidates) {
    // Reject obvious filler or numeric-only sequences
    if (/^(.)\1+$/.test(candidate)) continue;
    if (/^\d+$/.test(candidate)) continue;
    if (!/[A-Z]/.test(candidate) || !/\d/.test(candidate)) continue;

    const wmi = candidate.slice(0, 3);
    const info = WMI_MAKE_MAP[wmi];
    if (info) {
      return {vin: candidate, make: info.make, region: info.region};
    }
  }
  return null;
}

function matchHardwareNumber(text: string): string | null {
  const patterns: RegExp[] = [
    // Bosch EDC/ME/MED/MD1 hardware numbers (10 digits starting with 0281 or 0261)
    /\b(0281[\s-]?[0-9]{3}[\s-]?[0-9]{3})\b/,
    /\b(0261[\s-]?[0-9S][0-9]{2}[\s-]?[0-9]{3})\b/,
    // VAG part numbers
    /\b((?:03[GL]|04L|059|06[AGJKL]|07[0Z]|8K[0-9]|4G[0-9]|5Q[0-9])[\s-]?90[67][\s-]?[0-9]{3}[\s-]?[A-Z]{0,2})\b/,
    // Toyota / Lexus ECU part numbers
    /\b(8966[0-9]-[0-9A-Z]{5})\b/,
    // Mercedes part numbers
    /\b(A[0-9]{3}[\s-]?90[0-9]{5}|A[0-9]{3}[\s-]?153[\s-]?[0-9]{4})\b/,
    // Continental / Siemens
    /\b(5W[PS][0-9]{5}[A-Z]?)\b/,
    /\b(A2C[0-9]{8,10})\b/,
    // Ford part numbers
    /\b([A-Z0-9]{4}-12A650-[A-Z0-9]{2,4})\b/,
    // Explicit HW label
    /\bHW[:\s=-]+([A-Z0-9._-]{5,20})\b/i,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      return match[1].replace(/\s+/g, ' ').trim();
    }
  }
  return null;
}

function matchSoftwareNumber(text: string): string | null {
  const patterns: RegExp[] = [
    // Bosch classic software number
    /\b(1037[0-9]{6})\b/,
    // Bosch modern MD1/MG1/EDC17 software ID
    /\b(10SW[0-9]{6})\b/,
    // Denso / Toyota calibration ID
    /\b(3[0-9][A-Z0-9]{6,9})\b/,
    // Explicit SW / CAL label
    /\b(?:SW|CAL(?:ID)?)[:\s=-]+([A-Z0-9._-]{5,20})\b/i,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const value = match[1].trim();
      // Ignore false-positive generic words
      if (!/^(VER|VERSION|INFO|DATA|AREA|CODE)$/i.test(value)) {
        return value;
      }
    }
  }
  return null;
}

export function analyzeEcuFile(buffer: Buffer, originalName: string): EcuAnalysisResult {
  const safeName = path.basename(originalName || 'ecu-file.bin');
  const ext = path.extname(safeName).toLowerCase();
  const fileSize = buffer.length;
  const fileSizeLabel = formatBytes(fileSize);
  const headerSlice = buffer.subarray(0, Math.min(16, buffer.length));
  const headerHex = Array.from(headerSlice)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  const notes: string[] = [];

  if (ARCHIVE_EXTENSIONS.has(ext)) {
    notes.push('الملف بصيغة أرشيف مضغوط، لذا يتعذر استخراج نصوص وحدة التحكم من داخله تلقائياً. يمكنك إرساله مباشرة أو رفع الملف المفكوك (BIN/ORI) للتحليل.');
    return {
      fileName: safeName,
      fileSize,
      fileSizeLabel,
      fileType: 'archive',
      expectedReadType: inferExpectedReadType(fileSize, true),
      headerHex,
      blankRatioPercent: 0,
      looksBlank: false,
      confidence: 'low',
      detectedMake: findMakeFromText(safeName),
      detectedMakeSource: findMakeFromText(safeName) ? 'filename' : 'none',
      ecuBrand: null,
      ecuFamily: findEcuFamilyFromText(safeName)?.family ?? null,
      hardwareNumber: matchHardwareNumber(safeName.toUpperCase()),
      softwareNumber: matchSoftwareNumber(safeName.toUpperCase()),
      vin: null,
      vinRegion: null,
      mcuHint: null,
      extractedTokens: [],
      notes,
    };
  }

  const decodedHex = ext === '.hex' ? decodeIntelHexIfApplicable(buffer) : null;
  const fileType: EcuAnalysisResult['fileType'] = decodedHex ? 'intel_hex' : 'binary';
  const inspectBuffer = decodedHex ?? buffer;

  if (decodedHex) {
    notes.push('تم فك ترميز سطور ملف Intel HEX وتحليل البيانات الثنائية المستخرجة بنجاح.');
  }

  const {blankRatioPercent, looksBlank} = computeBlankStats(inspectBuffer);
  if (looksBlank) {
    notes.push('نسبة عالية جداً من القيم الفارغة (FF أو 00). تأكد من نجاح عملية سحب الملف قبل الإرسال.');
  }

  const rawStrings = extractPrintableStrings(inspectBuffer);
  const combinedBinaryText = rawStrings.join(' \n ');

  // 1. VIN extraction (highest confidence for car make)
  const vinMatch = findVin(combinedBinaryText);
  let detectedMake: string | null = null;
  let detectedMakeSource: EcuAnalysisResult['detectedMakeSource'] = 'none';

  if (vinMatch) {
    detectedMake = vinMatch.make;
    detectedMakeSource = 'vin';
  } else {
    const fromBin = findMakeFromText(combinedBinaryText);
    if (fromBin) {
      detectedMake = fromBin;
      detectedMakeSource = 'binary';
    } else {
      const fromName = findMakeFromText(safeName);
      if (fromName) {
        detectedMake = fromName;
        detectedMakeSource = 'filename';
      }
    }
  }

  // 2. ECU Family & Brand
  const ecuMatch =
    findEcuFamilyFromText(combinedBinaryText) ?? findEcuFamilyFromText(safeName);
  const ecuBrand = ecuMatch?.brand ?? null;
  const ecuFamily = ecuMatch?.family ?? null;

  // 3. Hardware & Software numbers
  const upperBin = combinedBinaryText.toUpperCase();
  const upperName = safeName.toUpperCase();
  const hardwareNumber = matchHardwareNumber(upperBin) ?? matchHardwareNumber(upperName);
  const softwareNumber = matchSoftwareNumber(upperBin) ?? matchSoftwareNumber(upperName);

  // 4. MCU hint
  let mcuHint: string | null = null;
  for (const mcu of MCU_PATTERNS) {
    if (mcu.regex.test(combinedBinaryText) || mcu.regex.test(safeName)) {
      mcuHint = mcu.label;
      break;
    }
  }

  // 5. Collect up to 8 relevant technical ASCII tokens as inspectable evidence
  const interestingRegex =
    /(BOSCH|SIEMENS|CONTINENTAL|DELPHI|DENSO|MARELLI|ACDELCO|EDC1[567]|MED17|MEVD17|MD1|MG1|SIMOS|SID[0-9]|DCM[0-9]|PCR2|0281\d|0261\d|1037\d|10SW\d|8966\d|03L906|04L906|A2C\d|TC17\d|MPC55\d|MPC56\d|SH70\d|SH72\d)/i;
  const tokenSet = new Set<string>();
  for (const str of rawStrings) {
    if (interestingRegex.test(str) && str.length <= 120) {
      tokenSet.add(str);
      if (tokenSet.size >= 8) break;
    }
  }
  const extractedTokens = Array.from(tokenSet);

  // 6. Confidence score
  let signalCount = 0;
  if (vinMatch) signalCount += 2;
  else if (detectedMakeSource === 'binary') signalCount += 1;
  if (ecuFamily) signalCount += 2;
  if (hardwareNumber) signalCount += 2;
  if (softwareNumber) signalCount += 2;
  if (mcuHint) signalCount += 1;

  let confidence: EcuAnalysisResult['confidence'] = 'low';
  if (signalCount >= 4) confidence = 'high';
  else if (signalCount >= 2) confidence = 'medium';

  if (signalCount === 0 && !looksBlank) {
    notes.push('لم تُعثر على نصوص قياسية واضحة داخل الملف (قد يكون الملف مشفّراً بواسطة أداة القراءة أو مضغوطاً داخلياً). لا يزال بإمكانك تعبئة البيانات يدوياً وإرساله عبر تيليجرام.');
  } else if (detectedMakeSource === 'filename') {
    notes.push('تم استنتاج نوع السيارة من اسم الملف؛ يرجى التحقق من صحته قبل الإرسال.');
  }

  return {
    fileName: safeName,
    fileSize,
    fileSizeLabel,
    fileType,
    expectedReadType: inferExpectedReadType(inspectBuffer.length, false),
    headerHex,
    blankRatioPercent,
    looksBlank,
    confidence,
    detectedMake,
    detectedMakeSource,
    ecuBrand,
    ecuFamily,
    hardwareNumber,
    softwareNumber,
    vin: vinMatch?.vin ?? null,
    vinRegion: vinMatch?.region ?? null,
    mcuHint,
    extractedTokens,
    notes,
  };
}

function findMakeFromText(text: string): string | null {
  for (const entry of MAKE_KEYWORDS) {
    for (const pattern of entry.patterns) {
      if (pattern.test(text)) {
        return entry.make;
      }
    }
  }
  return null;
}

function findEcuFamilyFromText(text: string): {brand: string; family: string} | null {
  for (const entry of ECU_FAMILY_PATTERNS) {
    const match = text.match(entry.regex);
    if (match && match[1]) {
      return {brand: entry.brand, family: match[1].toUpperCase()};
    }
  }
  return null;
}
