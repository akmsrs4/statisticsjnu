import {
  ApprovedContactDoc,
  FriendContact,
  NormalizedPhone,
  SectorCategory,
} from '../types/contact';

export const BATCH_LABEL = 'STAT 2nd Batch';
export const DEPARTMENT_NAME = 'Department of Statistics, Jagannath University';
export const DEPARTMENT_WEBSITE_URL =
  'https://jnu.ac.bd/department/portal/statistics';
export const CSV_ASSET_PATH = '/data/stat2-directory.csv';

/**
 * RFC-4180 compliant CSV parser supporting UTF-8 BOM, quoted newlines, and commas.
 */
export function parseCsvRows(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(md\.?|dr\.?|s\.m\.?|a\.k\.m\.?|a\.f\.m\.?|d\.m\.?)\b/gi, ' ')
    .trim();
  const parts = (cleaned || name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S2';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function normalizeSafeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Allow safe compressed raster image data URLs (never SVG/HTML)
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) &&
    trimmed.length <= 35000
  ) {
    return trimmed;
  }

  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export async function compressPassportPhoto(
  file: File
): Promise<{ dataUrl: string; sizeKb: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = objectUrl;
    });

    const attempts: Array<{ w: number; h: number; q: number }> = [
      { w: 180, h: 220, q: 0.72 },
      { w: 180, h: 220, q: 0.56 },
      { w: 150, h: 185, q: 0.5 },
      { w: 130, h: 160, q: 0.42 },
    ];

    for (const attempt of attempts) {
      const canvas = document.createElement('canvas');
      canvas.width = attempt.w;
      canvas.height = attempt.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      // Center-crop to passport aspect ratio
      const targetRatio = attempt.w / attempt.h;
      const sourceRatio = img.width / img.height;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;

      if (sourceRatio > targetRatio) {
        sw = img.height * targetRatio;
        sx = (img.width - sw) / 2;
      } else if (sourceRatio < targetRatio) {
        sh = img.width / targetRatio;
        sy = (img.height - sh) / 2;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, attempt.w, attempt.h);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, attempt.w, attempt.h);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.q);
      if (dataUrl.length <= 33000) {
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        return {
          dataUrl,
          sizeKb: Math.max(1, Math.round((approxBytes / 1024) * 10) / 10),
        };
      }
    }

    throw new Error('ছবিটি অনেক বড়, অনুগ্রহ করে তুলনামূলক ছোট বা পরিষ্কার ছবি নির্বাচন করুন।');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function normalizeSinglePhone(rawSegment: string): NormalizedPhone {
  const raw = rawSegment.trim();

  if (/e\+/i.test(raw)) {
    return {
      raw,
      display: raw,
      tel: '',
      whatsappDigits: '',
      whatsappDisplay: '',
      isIncomplete: true,
      countryLabel: 'Intl (Excel)',
    };
  }

  const hasPlus = raw.startsWith('+');
  const digits = raw.replace(/\D/g, '');

  if (!hasPlus && digits.length === 11 && digits.startsWith('01')) {
    return {
      raw,
      display: digits,
      tel: `+88${digits}`,
      whatsappDigits: `88${digits}`,
      whatsappDisplay: `+88${digits}`,
      isIncomplete: false,
      countryLabel: 'BD',
    };
  }

  if (!hasPlus && digits.length === 10 && /^1[3-9]/.test(digits)) {
    const fixedBd = `0${digits}`;
    return {
      raw,
      display: fixedBd,
      tel: `+88${fixedBd}`,
      whatsappDigits: `88${fixedBd}`,
      whatsappDisplay: `+88${fixedBd}`,
      isIncomplete: false,
      countryLabel: 'BD',
    };
  }

  if (digits.length === 13 && digits.startsWith('8801')) {
    const localBd = digits.slice(2);
    return {
      raw,
      display: localBd,
      tel: `+${digits}`,
      whatsappDigits: digits,
      whatsappDisplay: `+${digits}`,
      isIncomplete: false,
      countryLabel: 'BD',
    };
  }

  if (!hasPlus && digits.length === 10) {
    return {
      raw,
      display: `+1 ${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`,
      tel: `+1${digits}`,
      whatsappDigits: `1${digits}`,
      whatsappDisplay: `+1${digits}`,
      isIncomplete: false,
      countryLabel: 'US/CA',
    };
  }

  if (hasPlus && digits.length >= 10) {
    let countryLabel = 'Intl';
    if (digits.startsWith('1')) countryLabel = 'US/CA';
    else if (digits.startsWith('49')) countryLabel = 'DE';
    else if (digits.startsWith('966')) countryLabel = 'SA';
    else if (digits.startsWith('880')) countryLabel = 'BD';

    return {
      raw,
      display: `+${digits}`,
      tel: `+${digits}`,
      whatsappDigits: digits,
      whatsappDisplay: `+${digits}`,
      isIncomplete: false,
      countryLabel,
    };
  }

  return {
    raw,
    display: raw,
    tel: digits ? `+${digits}` : '',
    whatsappDigits: digits,
    whatsappDisplay: digits ? `+${digits}` : '',
    isIncomplete: digits.length < 8,
    countryLabel: 'Other',
  };
}

export function normalizePhones(rawPhone: string): NormalizedPhone[] {
  const segments = rawPhone
    .split(/[\/,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length === 0) return [];
  return segments.map(normalizeSinglePhone);
}

export function classifyWorkplace(
  workplace: string,
  phones: NormalizedPhone[]
): {
  sector: Exclude<SectorCategory, 'All'>;
  isAbroad: boolean;
} {
  const w = workplace.toLowerCase();
  const hasIntlPhone = phones.some(
    (p) => p.countryLabel !== 'BD' && p.countryLabel !== 'Other'
  );
  const abroadKeywords =
    /canada|saskatchewan|deutsche|saudi arabia|dammam|tiaa|coca-cola/.test(w);
  const isAbroad = hasIntlPhone || abroadKeywords;

  if (/bank|plc|sbplc|banker|tiaa|insurance|exim/.test(w)) {
    return { sector: 'Banking & Finance', isAbroad };
  }

  if (
    /ministry|nbr|vat|tax|bureau of statistics|bbs|police|secretariat|parliament|prime minister|\bec\b|niport|environment|petrobangla|electrification|statistics office|directorate|assistant programmer/.test(
      w
    )
  ) {
    return { sector: 'Govt. & Civil Service', isAbroad };
  }

  if (
    /school|college|university|teacher|madrasha|institute|\bhod\b|mathematics/.test(
      w
    )
  ) {
    return { sector: 'Education & Research', isAbroad };
  }

  if (
    /dhl|coca-cola|walton|nitol|garments|tex|limited|ltd|group|jt international|television|kidzmania|next page/.test(
      w
    )
  ) {
    return { sector: 'Corporate & Industry', isAbroad };
  }

  if (isAbroad) {
    return { sector: 'Abroad', isAbroad: true };
  }

  return { sector: 'Other & Location', isAbroad };
}

export function buildContactsFromCsv(csvText: string): FriendContact[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const dataRows = rows.slice(1);
  const contacts: FriendContact[] = [];

  for (const row of dataRows) {
    const name = (row[0] ?? '').replace(/\s+/g, ' ').trim();
    const email = (row[1] ?? '').trim();
    const rawPhone = (row[2] ?? '').trim();
    const workplaceRaw = (row[3] ?? '').trim();
    const bloodGroup = (row[4] ?? '').trim().toUpperCase();

    if (!name && !email && !rawPhone) continue;

    const workplaceLines = workplaceRaw
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const workplaceFull = workplaceLines.join(', ');
    const workplaceSummary = workplaceLines.join(' · ') || 'Not specified';
    const phones = normalizePhones(rawPhone);
    const { sector, isAbroad } = classifyWorkplace(workplaceFull, phones);

    contacts.push({
      id: `stat2-${contacts.length + 1}`,
      serial: contacts.length + 1,
      name,
      batchLabel: BATCH_LABEL,
      email,
      rawPhone,
      phones,
      workplaceFull: workplaceFull || 'Not specified',
      workplaceLines:
        workplaceLines.length > 0 ? workplaceLines : ['Not specified'],
      workplaceSummary,
      bloodGroup: bloodGroup || 'N/A',
      sector,
      isAbroad,
      initials: getInitials(name),
      photoUrl: '',
      facebookUrl: '',
    });
  }

  return contacts;
}

export function mergeApprovedContacts(
  baseContacts: FriendContact[],
  approvedDocs: ApprovedContactDoc[]
): FriendContact[] {
  const overrideMap = new Map<string, ApprovedContactDoc>();
  for (const doc of approvedDocs) {
    if (doc.isApproved) {
      overrideMap.set(doc.contactId, doc);
    }
  }

  const merged: FriendContact[] = baseContacts.map((base) => {
    const ov = overrideMap.get(base.id);
    if (!ov) return base;
    overrideMap.delete(base.id);

    const workplaceLines = ov.workplaceFull
      .split(/[\r\n]+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const phones = normalizePhones(ov.rawPhone);
    const { sector, isAbroad } = classifyWorkplace(ov.workplaceFull, phones);

    return {
      ...base,
      name: ov.name || base.name,
      email: ov.email ?? base.email,
      rawPhone: ov.rawPhone || base.rawPhone,
      phones,
      workplaceFull: ov.workplaceFull || base.workplaceFull,
      workplaceLines:
        workplaceLines.length > 0 ? workplaceLines : [ov.workplaceFull],
      workplaceSummary: workplaceLines.join(' · ') || ov.workplaceFull,
      bloodGroup: ov.bloodGroup || base.bloodGroup,
      sector,
      isAbroad,
      initials: getInitials(ov.name || base.name),
      photoUrl: normalizeSafeUrl(ov.photoUrl || ''),
      facebookUrl: normalizeSafeUrl(ov.facebookUrl || ''),
      hasApprovedOverride: true,
    };
  });

  // Append newly added contacts by Admin not in original CSV
  for (const extra of overrideMap.values()) {
    const workplaceLines = extra.workplaceFull
      .split(/[\r\n]+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const phones = normalizePhones(extra.rawPhone);
    const { sector, isAbroad } = classifyWorkplace(extra.workplaceFull, phones);

    merged.push({
      id: extra.contactId,
      serial: extra.serial || merged.length + 1,
      name: extra.name,
      batchLabel: BATCH_LABEL,
      email: extra.email || '',
      rawPhone: extra.rawPhone,
      phones,
      workplaceFull: extra.workplaceFull || 'Not specified',
      workplaceLines:
        workplaceLines.length > 0 ? workplaceLines : [extra.workplaceFull],
      workplaceSummary: workplaceLines.join(' · ') || extra.workplaceFull,
      bloodGroup: extra.bloodGroup || 'N/A',
      sector,
      isAbroad,
      initials: getInitials(extra.name),
      photoUrl: normalizeSafeUrl(extra.photoUrl || ''),
      facebookUrl: normalizeSafeUrl(extra.facebookUrl || ''),
      hasApprovedOverride: true,
    });
  }

  return merged.sort((a, b) => a.serial - b.serial);
}

export function formatFriendForClipboard(friend: FriendContact): string {
  const mobileList =
    friend.phones.map((p) => p.display).join(' / ') || friend.rawPhone;
  const whatsappList =
    friend.phones
      .filter((p) => !p.isIncomplete && p.whatsappDisplay)
      .map((p) => p.whatsappDisplay)
      .join(' / ') || 'N/A';

  return [
    `${friend.name} (${friend.batchLabel})`,
    `Department: ${DEPARTMENT_NAME}`,
    `Workplace: ${friend.workplaceFull}`,
    `Mobile: ${mobileList}`,
    `WhatsApp: ${whatsappList}`,
    `Email: ${friend.email}`,
    `Blood Group: ${friend.bloodGroup}`,
    friend.facebookUrl ? `Facebook: ${friend.facebookUrl}` : '',
    friend.photoUrl ? `Photo: ${friend.photoUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function escapeVCardField(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldVCardLine(line: string): string {
  if (line.length <= 74) return line;
  const parts: string[] = [];
  parts.push(line.slice(0, 74));
  let offset = 74;
  while (offset < line.length) {
    parts.push(` ${line.slice(offset, offset + 73)}`);
    offset += 73;
  }
  return parts.join('\r\n');
}

function buildPhotoVCardLine(photoValue: string): string {
  if (!photoValue) return '';
  const dataMatch = photoValue.match(
    /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i
  );
  if (dataMatch) {
    const ext = dataMatch[1].toUpperCase() === 'JPG' ? 'JPEG' : dataMatch[1].toUpperCase();
    return foldVCardLine(`PHOTO;ENCODING=b;TYPE=${ext}:${dataMatch[2]}`);
  }
  if (/^https?:\/\//i.test(photoValue)) {
    return foldVCardLine(`PHOTO;VALUE=URI:${photoValue}`);
  }
  return '';
}

async function fetchUrlAsSmallBase64(url: string): Promise<string> {
  if (!url || url.startsWith('data:image/')) return url;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(url, { signal: controller.signal, mode: 'cors' });
    clearTimeout(timer);
    if (!res.ok) return url;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = objectUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      if (!ctx) return url;
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 160, 160);
      ctx.drawImage(img, sx, sy, size, size, 0, 0, 160, 160);
      return canvas.toDataURL('image/jpeg', 0.72);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return url;
  }
}

export function generateVCardString(
  friends: FriendContact[],
  resolvedPhotos?: Map<string, string>
): string {
  return friends
    .map((friend) => {
      const validPhones = friend.phones.filter((p) => !p.isIncomplete && p.tel);
      const telLines = validPhones.map(
        (p, idx) =>
          `TEL;TYPE=${idx === 0 ? 'CELL,VOICE' : 'CELL'}:${p.tel}`
      );
      if (telLines.length === 0 && friend.rawPhone) {
        telLines.push(`TEL;TYPE=CELL:${friend.rawPhone}`);
      }

      const photoSource = resolvedPhotos?.get(friend.id) ?? friend.photoUrl;
      const photoLine = buildPhotoVCardLine(photoSource);

      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:;${escapeVCardField(friend.name)};;;`,
        `FN:${escapeVCardField(`${friend.name} (${friend.batchLabel})`)}`,
        `NICKNAME:${escapeVCardField(friend.batchLabel)}`,
        `CATEGORIES:${escapeVCardField(`${friend.batchLabel},JnU Statistics`)}`,
        `ORG:${escapeVCardField(`${friend.batchLabel} - ${DEPARTMENT_NAME}`)}`,
        `TITLE:${escapeVCardField(friend.workplaceFull)}`,
        ...telLines,
        friend.email ? `EMAIL;TYPE=INTERNET:${friend.email}` : '',
        friend.facebookUrl ? `URL:${friend.facebookUrl}` : '',
        photoLine,
        `NOTE:${escapeVCardField(
          `Tag: ${friend.batchLabel} | Dept: ${DEPARTMENT_WEBSITE_URL} | Workplace: ${friend.workplaceFull} | Blood Group: ${friend.bloodGroup}${
            friend.facebookUrl ? ` | Facebook: ${friend.facebookUrl}` : ''
          }`
        )}`,
        'END:VCARD',
      ].filter(Boolean);

      return lines.join('\r\n');
    })
    .join('\r\n');
}

export async function generateVCardStringWithPhotos(
  friends: FriendContact[]
): Promise<string> {
  const externalPhotoFriends = friends.filter(
    (f) => f.photoUrl && /^https?:\/\//i.test(f.photoUrl)
  );
  const resolvedMap = new Map<string, string>();

  const BATCH_SIZE = 10;
  for (let i = 0; i < externalPhotoFriends.length; i += BATCH_SIZE) {
    const slice = externalPhotoFriends.slice(i, i + BATCH_SIZE);
    await Promise.all(
      slice.map(async (f) => {
        const converted = await fetchUrlAsSmallBase64(f.photoUrl);
        resolvedMap.set(f.id, converted);
      })
    );
  }

  return generateVCardString(friends, resolvedMap);
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
