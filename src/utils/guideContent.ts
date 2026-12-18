import { LanguageMode } from '../types/contact';

export interface GuideStep {
  title: string;
  description: string;
}

export interface GuideSection {
  id: 'user' | 'admin';
  badge: string;
  heading: string;
  intro: string;
  steps: GuideStep[];
}

export function getGuideContent(lang: LanguageMode): {
  title: string;
  subtitle: string;
  sections: GuideSection[];
} {
  if (lang === 'en') {
    return {
      title: 'User & Admin Guide',
      subtitle:
        'Simple step-by-step instructions for batchmates, event coordinators, and admins of STAT 2nd Batch · JnU.',
      sections: [
        {
          id: 'user',
          badge: 'For Batchmates',
          heading: 'General User Guide',
          intro:
            'Anyone in the batch can easily find friends, make direct phone calls, save contacts to their phone, and register for events.',
          steps: [
            {
              title: '1. Find Friends Quickly',
              description:
                'Use the search box on the home page to search by name, workplace, mobile number, email, or blood group. You can switch between Table, Card, and Workplace views, or filter by professional sector and blood group.',
            },
            {
              title: '2. Direct Call, WhatsApp & Email',
              description:
                'Tap the "Call" button next to any phone number to dial directly from your phone, tap "WhatsApp" to start a chat, or tap "Copy" to copy a friend’s mobile number, email, or full details.',
            },
            {
              title: '3. Save Numbers to Your Phone (With Photo & Batch Tag)',
              description:
                'Tap "Save to Phone" next to a friend—or "Save All Contacts" at the top—to download the contact file. Opening it on your phone saves friends with their photo, workplace, Facebook link, and the "STAT 2nd Batch" label so you can find anyone by searching STAT 2nd Batch in your phone contacts.',
            },
            {
              title: '4. Emergency Blood Bank',
              description:
                'Open the "Blood Bank" tab, pick the required blood group, and immediately call or message matching batchmates on WhatsApp.',
            },
            {
              title: '5. Update Your Info, Upload Photo & Add New Friends',
              description:
                'Sign in with Google (Gmail) and click "Update / Edit" on any friend’s profile to submit updated mobile numbers, passport photo, workplace, blood group, or Facebook profile link. To add a missing batchmate, click "New Member Entry" and submit their details. Updates appear in the directory once approved by an Admin.',
            },
            {
              title: '6. Events, Reunion & Batch Elections',
              description:
                'Register for upcoming events directly from the home page or the "Events & Reunion" tab—even without signing in. If you sign in with Google, your name, mobile, workplace, and member ID fill in automatically. Save your registration code to check approval or payment status anytime. For Elections, sign in with Google to cast one ballot per member.',
            },
            {
              title: '7. Install as a Phone App',
              description:
                'Tap the "Install" banner at the top (or choose "Add to Home Screen" from your mobile browser menu) to keep this portal on your phone’s home screen like a regular app.',
            },
          ],
        },
        {
          id: 'admin',
          badge: 'For Admins & Event Coordinators',
          heading: 'Admin, Super Admin & Event Coordinator Guide',
          intro:
            'Authorized admins and assigned event coordinators can approve updates, manage events, oversee event funds, and control directory visibility.',
          steps: [
            {
              title: '1. Approve or Reject Member Updates & New Members',
              description:
                'Open the "Approvals" tab to review pending profile updates and new member submissions. Click "Approve" to publish changes immediately to the directory, or "Reject" with an optional note. Admins can also edit any friend’s profile directly.',
            },
            {
              title: '2. Create Events & Assign an Event Coordinator',
              description:
                'In the "Events & Reunion" tab, click "Create New Event" to set the event title, date, venue, categories, and fees. You can pick any friend from the batch list (or enter their name and Gmail) as the coordinator for that specific event.',
            },
            {
              title: '3. Event Management Console (Coordinator & Admin)',
              description:
                'When an assigned coordinator signs in with their designated Gmail, the "Manage" console unlocks for their assigned event. From there, they can approve or reject registrations, check guests in, add walk-in spot entries, edit fee categories, record donations and expenses in the isolated event fund, and download reports.',
            },
            {
              title: '4. Create & Manage Elections',
              description:
                'In the "Elections" section inside "Events & Reunion", Admins can create a new ballot, add candidates from the batch directory or manually, and open or close voting.',
            },
            {
              title: '5. Super Admin Controls (Admins & Visibility Switch)',
              description:
                'From the Super Admin section inside "Approvals", the Super Admin can grant or remove Admin access for batchmates and switch directory visibility between "Public View" (open to everyone) and "Login-Only View" (requires Google sign-in).',
            },
          ],
        },
      ],
    };
  }

  return {
    title: 'ব্যবহার নির্দেশিকা',
    subtitle:
      'জগন্নাথ বিশ্ববিদ্যালয় · পরিসংখ্যান বিভাগ (STAT 2nd Batch) অ্যাপটি ব্যবহারের সহজ নিয়মাবলি — সাধারণ ব্যবহারকারী ও অ্যাডমিনদের জন্য।',
    sections: [
      {
        id: 'user',
        badge: 'সকল বন্ধুর জন্য',
        heading: 'সাধারণ ব্যবহারকারীর নির্দেশিকা',
        intro:
          'ব্যাচের যেকোনো বন্ধু খুব সহজে এই অ্যাপ থেকে অন্য বন্ধুদের খোঁজা, সরাসরি কল করা, নাম্বার সেভ করা এবং অনুষ্ঠানে অংশগ্রহণ করতে পারবেন।',
        steps: [
          {
            title: '১. বন্ধুদের তথ্য ও নাম্বার খোঁজা',
            description:
              'হোম পেজের সার্চ বক্সে বন্ধুর নাম, কর্মস্থল, মোবাইল নাম্বার, ইমেইল বা রক্তের গ্রুপ লিখলেই ফলাফল চলে আসবে। চাইলে ‘তালিকা’, ‘কার্ড’ বা ‘কর্মস্থল’ ভিউ পরিবর্তন করে দেখতে পারবেন এবং সেক্টর বা রক্তের গ্রুপ অনুযায়ী আলাদা করতে পারবেন।',
          },
          {
            title: '২. সরাসরি কল, হোয়াটসঅ্যাপ ও কপি করা',
            description:
              'যেকোনো বন্ধুর নামের পাশে থাকা ‘কল করুন’ বাটনে চাপ দিলে সরাসরি ফোনের ডায়ালার খুলে যাবে এবং ‘হোয়াটসঅ্যাপ’ বাটনে চাপ দিলে হোয়াটসঅ্যাপ চ্যাট চালু হবে। পাশাপাশি এক ক্লিকেই নাম্বার, ইমেইল বা সব তথ্য কপি করা যাবে।',
          },
          {
            title: '৩. মোবাইলে ছবি ও ট্যাগসহ নাম্বার সেভ করা',
            description:
              'একজন বন্ধুর পাশে থাকা ‘মোবাইলে সেভ করুন’ অথবা ওপরের ‘সব নাম্বার সেভ করুন’ বাটনে চাপ দিলে একটি কন্টাক্ট ফাইল ডাউনলোড হবে। ফাইলটি মোবাইলে ওপেন করলেই প্রত্যেকের নামের পাশে "STAT 2nd Batch" ট্যাগ, ছবি, কর্মস্থল ও ফেসবুক লিংকসহ সেভ হয়ে যাবে। পরে ফোনের কন্টাক্টে গিয়ে STAT 2nd Batch লিখে খুঁজলেই সব বন্ধুদের সহজে পাওয়া যাবে।',
          },
          {
            title: '৪. জরুরি ব্লাড ব্যাংক ব্যবহার',
            description:
              'ওপরের ‘ব্লাড ব্যাংক’ মেনুতে গিয়ে প্রয়োজনীয় রক্তের গ্রুপ নির্বাচন করলে সেই গ্রুপের সকল বন্ধুর তালিকা সামনে চলে আসবে এবং সাথে সাথেই কল বা হোয়াটসঅ্যাপ করা যাবে।',
          },
          {
            title: '৫. নিজের তথ্য আপডেট, ছবি আপলোড ও নতুন বন্ধু যোগ',
            description:
              'ওপরের ‘গুগল দিয়ে লগইন করুন’ বাটনে ক্লিক করে আপনার জিমেইল দিয়ে লগইন করুন। এরপর যেকোনো বন্ধুর প্রোফাইলের ‘আপডেট / এডিট’ বাটনে গিয়ে মোবাইল নাম্বার, পাসপোর্ট ছবি, কর্মস্থল, রক্তের গ্রুপ ও ফেসবুক লিংক পরিবর্তনের আবেদন করতে পারবেন। নতুন কাউকে যুক্ত করতে ‘নতুন সদস্য এন্ট্রি’ বাটন ব্যবহার করুন। অ্যাডমিন অনুমোদন করলেই তথ্য সবার তালিকায় যুক্ত হয়ে যাবে।',
          },
          {
            title: '৬. অনুষ্ঠান, পুনর্মিলনী ও নির্বাচনে অংশগ্রহণ',
            description:
              'হোম পেজের আসন্ন অনুষ্ঠানের অংশ থেকে বা ‘অনুষ্ঠান ও পুনর্মিলনী’ পাতায় গিয়ে লগইন ছাড়াই ‘হ্যাঁ, উপস্থিত হব’ বা ‘উপস্থিত হব না’ ক্লিক করে নিবন্ধন করা যাবে। আর জিমেইল দিয়ে লগইন থাকলে আপনার নাম, মোবাইল ও ব্যাচ আইডি অটোমেটিক চলে আসবে। নিবন্ধনের পর পাওয়া কোড ও মোবাইল নাম্বার দিয়ে যেকোনো সময় আপনার অনুমোদন ও পেমেন্টের অবস্থা যাচাই করতে পারবেন। ‘নির্বাচন ও ভোটিং’ অংশে জিমেইল দিয়ে লগইন করে প্রতিটি নির্বাচনে ১টি করে ভোট দেওয়া যাবে।',
          },
          {
            title: '৭. মোবাইলে অ্যাপ হিসেবে ইনস্টল করা',
            description:
              'অ্যাপের ওপরে থাকা ‘ইনস্টল’ বাটনে চাপ দিয়ে (অথবা ফোনের ব্রাউজার মেনু থেকে "Add to Home Screen" বেছে নিয়ে) এটিকে আপনার মোবাইলের হোম স্ক্রিনে সাধারণ অ্যাপের মতো রেখে ব্যবহার করতে পারবেন।',
          },
        ],
      },
      {
        id: 'admin',
        badge: 'অ্যাডমিন ও পরিচালকদের জন্য',
        heading: 'অ্যাডমিন, সুপার অ্যাডমিন ও অনুষ্ঠান পরিচালকের নির্দেশিকা',
        intro:
          'দায়িত্বপ্রাপ্ত অ্যাডমিন, সুপার অ্যাডমিন এবং নির্দিষ্ট অনুষ্ঠানের পরিচালকেরা নিচের ধাপগুলো অনুসরণ করে সকল কার্যক্রম পরিচালনা করতে পারবেন।',
        steps: [
          {
            title: '১. তথ্য পরিবর্তন ও নতুন সদস্য অনুমোদন',
            description:
              'অ্যাডমিন হিসেবে জিমেইল দিয়ে লগইন করলে ওপরের ‘অ্যাপ্রুভাল’ পাতায় বন্ধুদের পাঠানো সকল আবেদন দেখা যাবে। তথ্য যাচাই করে ‘Approve’ বাটনে চাপ দিলেই তা মূল তালিকায় প্রকাশ পাবে, অথবা ‘Reject’ করে মন্তব্য লিখে দেওয়া যাবে। এছাড়া অ্যাডমিন চাইলে যেকোনো বন্ধুর তথ্য সরাসরি এডিট করে সাথে সাথে প্রকাশ করতে পারবেন।',
          },
          {
            title: '২. নতুন অনুষ্ঠান তৈরি ও পরিচালক নির্ধারণ',
            description:
              '‘অনুষ্ঠান ও পুনর্মিলনী’ পাতায় গিয়ে ‘নতুন অনুষ্ঠান যোগ করুন’ বাটনে ক্লিক করে অনুষ্ঠানের নাম, তারিখ, স্থান, অংশগ্রহণ ফি ও বিবরণ লিখে সেভ করুন। একই ফর্মে ব্যাচের তালিকা থেকে অথবা নাম ও জিমেইল লিখে যেকোনো একজন বন্ধুকে ওই নির্দিষ্ট অনুষ্ঠানের ‘দায়িত্বপ্রাপ্ত পরিচালক’ হিসেবে নিয়োগ দেওয়া যাবে।',
          },
          {
            title: '৩. অনুষ্ঠান পরিচালনা প্যানেল (পরিচালক ও অ্যাডমিন)',
            description:
              'দায়িত্বপ্রাপ্ত বন্ধু তাঁর নির্ধারিত জিমেইল দিয়ে লগইন করলেই ওপরের দিকে ‘পরিচালনা প্যানেল’ বাটনটি দেখতে পাবেন। সেখানে প্রবেশ করে তিনি শুধুমাত্র নিজের দায়িত্বপ্রাপ্ত অনুষ্ঠানের আবেদন অনুমোদন বা বাতিল, পেমেন্ট যাচাই, গেটে উপস্থিতি নিশ্চিত করা, নগদ স্পট এন্ট্রি যোগ করা, ক্যাটাগরি ও ফি নির্ধারণ, আলাদা অনুষ্ঠান ফান্ডের অনুদান ও খরচের হিসাব রাখা এবং রিপোর্ট ডাউনলোড করতে পারবেন।',
          },
          {
            title: '৪. নির্বাচন তৈরি ও পরিচালনা',
            description:
              '‘অনুষ্ঠান ও পুনর্মিলনী’ পাতার ভেতরে থাকা ‘নির্বাচন ও ভোটিং’ অংশে গিয়ে অ্যাডমিন নতুন নির্বাচন তৈরি করতে, ব্যাচের তালিকা থেকে বা লিখে প্রার্থীদের নাম যোগ করতে এবং ভোট গ্রহণ চালু বা বন্ধ করতে পারবেন।',
          },
          {
            title: '৫. সুপার অ্যাডমিন নিয়ন্ত্রণ (অ্যাডমিন নিয়োগ ও তালিকা দৃশ্যমানতা)',
            description:
              'সুপার অ্যাডমিন ‘অ্যাপ্রুভাল’ প্যানেলের ভেতর থেকে লগইন করা যেকোনো বন্ধুকে অ্যাডমিন দায়িত্ব দিতে বা দায়িত্ব থেকে অব্যাহতি দিতে পারবেন। পাশাপাশি ‘তালিকার দৃশ্যমানতা’ সুইচের মাধ্যমে মূল তালিকাটি সবার জন্য উন্মুক্ত (পাবলিক ভিউ) অথবা শুধু লগইন করা বন্ধুদের জন্য সংরক্ষিত (লগইন-সংরক্ষিত ভিউ) রাখতে পারবেন।',
          },
        ],
      },
    ],
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    arr[i] = raw.charCodeAt(i);
  }
  return arr;
}

function buildPdfFromJpegPages(
  pages: Array<{ jpegBytes: Uint8Array; width: number; height: number }>
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (str: string) => {
    const b = encoder.encode(str);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const pageObjNums: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageObjNums.push(3 + i * 3);
  }

  // 1: Catalog
  offsets[1] = bytePos;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets[2] = bytePos;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums
      .map((n) => `${n} 0 R`)
      .join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  for (let i = 0; i < pages.length; i++) {
    const pageObj = 3 + i * 3;
    const contentObj = 4 + i * 3;
    const imageObj = 5 + i * 3;
    const pg = pages[i];
    const contentStream = `q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n`;

    // Page
    offsets[pageObj] = bytePos;
    pushStr(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );

    // Content stream
    offsets[contentObj] = bytePos;
    pushStr(
      `${contentObj} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
    );

    // Image XObject
    offsets[imageObj] = bytePos;
    pushStr(
      `${imageObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(pg.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  }

  const totalObjs = 2 + pages.length * 3;
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let objId = 1; objId <= totalObjs; objId++) {
    const off = String(offsets[objId] || 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  );

  const result = new Uint8Array(bytePos);
  let cursor = 0;
  for (const chunk of chunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }
  return result;
}

export async function downloadGuideAsPdf(lang: LanguageMode): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const guide = getGuideContent(lang);
  const PAGE_W = 1190;
  const PAGE_H = 1684;
  const MARGIN_X = 82;
  const MAX_TEXT_W = PAGE_W - MARGIN_X * 2;

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  const jpegPages: Array<{ jpegBytes: Uint8Array; width: number; height: number }> = [];
  let pageNumber = 1;

  const startNewPage = (withHeader: boolean) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, PAGE_W, 18);

    if (withHeader) {
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 20px "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
      ctx.fillText('STAT 2nd Batch · Jagannath University', MARGIN_X, 76);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 38px "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(guide.title, MARGIN_X, 128);

      ctx.fillStyle = '#475569';
      ctx.font = '22px "Noto Sans Bengali", "DM Sans", sans-serif';
      const subLines = wrapCanvasText(ctx, guide.subtitle, MAX_TEXT_W);
      let yPos = 172;
      for (const line of subLines) {
        ctx.fillText(line, MARGIN_X, yPos);
        yPos += 32;
      }

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, yPos + 10);
      ctx.lineTo(PAGE_W - MARGIN_X, yPos + 10);
      ctx.stroke();

      return yPos + 46;
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '18px "Noto Sans Bengali", "DM Sans", sans-serif';
    ctx.fillText(`${guide.title} — STAT 2nd Batch · JnU`, MARGIN_X, 66);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 82);
    ctx.lineTo(PAGE_W - MARGIN_X, 82);
    ctx.stroke();
    return 120;
  };

  const finalizeCurrentPage = () => {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px "Noto Sans Bengali", "DM Sans", sans-serif';
    const footerLabel =
      lang === 'bn'
        ? `পৃষ্ঠা ${pageNumber} · STAT 2nd Batch, পরিসংখ্যান বিভাগ, জগন্নাথ বিশ্ববিদ্যালয়`
        : `Page ${pageNumber} · STAT 2nd Batch, Dept. of Statistics, Jagannath University`;
    ctx.fillText(footerLabel, MARGIN_X, PAGE_H - 44);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const b64 = dataUrl.split(',')[1] || '';
    jpegPages.push({
      jpegBytes: base64ToUint8Array(b64),
      width: PAGE_W,
      height: PAGE_H,
    });
    pageNumber += 1;
  };

  let y = startNewPage(true);

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_H - 86) {
      finalizeCurrentPage();
      y = startNewPage(false);
    }
  };

  for (const section of guide.sections) {
    ensureSpace(130);

    // Section heading box
    ctx.fillStyle = section.id === 'user' ? '#f0fdfa' : '#ecfdf5';
    ctx.fillRect(MARGIN_X, y - 6, MAX_TEXT_W, 84);
    ctx.strokeStyle = section.id === 'user' ? '#99f6e4' : '#a7f3d0';
    ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN_X, y - 6, MAX_TEXT_W, 84);

    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 18px "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(section.badge, MARGIN_X + 20, y + 24);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(section.heading, MARGIN_X + 20, y + 60);
    y += 102;

    ctx.fillStyle = '#475569';
    ctx.font = '21px "Noto Sans Bengali", "DM Sans", sans-serif';
    const introLines = wrapCanvasText(ctx, section.intro, MAX_TEXT_W);
    for (const line of introLines) {
      ensureSpace(32);
      ctx.fillText(line, MARGIN_X, y);
      y += 30;
    }
    y += 14;

    for (const step of section.steps) {
      ctx.font = '21px "Noto Sans Bengali", "DM Sans", sans-serif';
      const descLines = wrapCanvasText(ctx, step.description, MAX_TEXT_W - 24);
      const blockHeight = 42 + descLines.length * 31 + 22;
      ensureSpace(blockHeight);

      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 24px "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(step.title, MARGIN_X, y);
      y += 36;

      ctx.fillStyle = '#1e293b';
      ctx.font = '21px "Noto Sans Bengali", "DM Sans", sans-serif';
      for (const line of descLines) {
        ctx.fillText(line, MARGIN_X + 18, y);
        y += 31;
      }
      y += 18;
    }

    y += 16;
  }

  finalizeCurrentPage();

  const pdfBytes = buildPdfFromJpegPages(jpegPages);
  const pdfCopy = new Uint8Array(pdfBytes.byteLength);
  pdfCopy.set(pdfBytes);
  const blob = new Blob([pdfCopy.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download =
    lang === 'bn'
      ? 'STAT_2nd_Batch_User_Guide_BN.pdf'
      : 'STAT_2nd_Batch_User_Guide_EN.pdf';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
