export interface LessonItem {
  id: string;
  emoji: string;
  titleEn: string;
  titleTe: string;
  color: string;
  bg: string;
  descEn: string;
  descTe: string;
  tipsEn: string[];
  tipsTe: string[];
}

export const LESSONS: LessonItem[] = [
  {
    id: 'otp-safety',
    emoji: '🔑',
    titleEn: 'Never Share Your OTP',
    titleTe: 'మీ OTPని ఎప్పుడూ పంచుకోవద్దు',
    color: '#dc2626',
    bg: '#fee2e2',
    descEn:
      "An OTP (One-Time Password) is a temporary code sent to your phone to verify it's really you. No bank, government office, or company will ever ask you to share it.",
    descTe:
      'OTP (వన్-టైమ్ పాస్‌వర్డ్) అనేది మీ ఫోన్‌కు పంపిన తాత్కాలిక కోడ్. ఏ బ్యాంకు, ప్రభుత్వ కార్యాలయం లేదా సంస్థ మీ OTPని అడగవు.',
    tipsEn: [
      'An OTP lasts only a few minutes.',
      'If anyone asks for your OTP — hang up immediately.',
      'No refund, delivery, or account fix requires your OTP.',
    ],
    tipsTe: [
      'OTP కేవలం కొన్ని నిమిషాలు మాత్రమే చెల్లుతుంది.',
      'ఎవరైనా మీ OTP అడిగితే — వెంటనే ఫోన్ పెట్టేయండి.',
      'రిఫండ్, డెలివరీ లేదా ఖాతా సమస్యకు OTP అవసరం లేదు.',
    ],
  },
  {
    id: 'fake-kyc',
    emoji: '🪪',
    titleEn: 'How to Recognise Fake KYC Messages',
    titleTe: 'నకిలీ KYC సందేశాలను ఎలా గుర్తించాలి',
    color: '#b45309',
    bg: '#fef3c7',
    descEn:
      'KYC (Know Your Customer) is a real bank process. But scammers send fake KYC messages with urgent deadlines and links to steal your information.',
    descTe:
      'KYC (కస్టమర్‌ను తెలుసుకో) నిజమైన బ్యాంకు ప్రక్రియ. కానీ మోసగాళ్ళు మీ సమాచారాన్ని దొంగిలించడానికి నకిలీ KYC సందేశాలు పంపుతారు.',
    tipsEn: [
      'Real KYC happens in the bank branch or official app.',
      'Banks never ask you to click a link in an SMS.',
      'If in doubt, visit your nearest branch in person.',
    ],
    tipsTe: [
      'నిజమైన KYC బ్యాంకు శాఖలో లేదా అధికారిక యాప్‌లో జరుగుతుంది.',
      'బ్యాంకులు SMS లోని లింక్‌ను నొక్కమని ఎప్పుడూ అడగవు.',
      'సందేహం ఉంటే, దగ్గరలోని శాఖను వ్యక్తిగతంగా సందర్శించండి.',
    ],
  },
  {
    id: 'link-literacy',
    emoji: '🔗',
    titleEn: 'How to Identify Suspicious Links',
    titleTe: 'అనుమానాస్పద లింక్‌లను ఎలా గుర్తించాలి',
    color: '#0369a1',
    bg: '#e0f2fe',
    descEn:
      'Scammers create fake websites that look almost identical to real ones. Learning to read a URL can protect you.',
    descTe: 'మోసగాళ్ళు నిజమైన వెబ్‌సైట్‌లలాగా కనిపించే నకిలీ వెబ్‌సైట్‌లు సృష్టిస్తారు.',
    tipsEn: [
      'Always check: the part just before ".com" or ".in" is the real domain.',
      'Beware of: sbi-secure-login.in, hdfc-kyc-update.com',
      'Never click links in SMS — type the bank website yourself.',
    ],
    tipsTe: [
      'ఎల్లప్పుడూ తనిఖీ చేయండి: ".com" లేదా ".in" కి ముందున్న భాగమే నిజమైన డొమైన్.',
      'జాగ్రత్త: sbi-secure-login.in, hdfc-kyc-update.com వంటివి.',
      'SMS లోని లింక్‌లు ఎప్పుడూ నొక్కవద్దు — మీరే బ్యాంకు వెబ్‌సైట్ టైప్ చేయండి.',
    ],
  },
  {
    id: 'upi-scams',
    emoji: '📱',
    titleEn: 'How UPI Scams Work',
    titleTe: 'UPI మోసాలు ఎలా పని చేస్తాయి',
    color: '#065f46',
    bg: '#d1fae5',
    descEn:
      'UPI is safe when used correctly. Scammers exploit it by sending you COLLECT requests or fake QR codes that take money FROM you.',
    descTe:
      'UPI సరిగ్గా ఉపయోగించినప్పుడు సురక్షితం. మోసగాళ్ళు కలెక్ట్ అభ్యర్థనలు లేదా నకిలీ QR కోడ్‌లు పంపి మీ నుండి డబ్బు తీసుకుంటారు.',
    tipsEn: [
      'You should NEVER enter your UPI PIN to receive money — only to send.',
      'Scanning a QR code can take money FROM you, not give it to you.',
      'If someone says "I\'m sending you money, just enter your PIN" — it\'s a scam.',
    ],
    tipsTe: [
      'డబ్బు స్వీకరించడానికి UPI PIN నమోదు చేయాల్సిన అవసరం లేదు — కేవలం పంపడానికి మాత్రమే.',
      'QR కోడ్ స్కాన్ చేయడం మీకు డబ్బు ఇవ్వదు — మీ నుండి తీసుకుంటుంది.',
      '"నేను మీకు డబ్బు పంపుతున్నాను, PIN నమోదు చేయండి" అంటే — అది మోసం.',
    ],
  },
  {
    id: 'verify-habit',
    emoji: '✅',
    titleEn: 'The Most Important Safety Habit',
    titleTe: 'అత్యంత ముఖ్యమైన భద్రతా అలవాటు',
    color: '#5b21b6',
    bg: '#ede9fe',
    descEn:
      'The single most important thing you can do: always verify using a channel you already knew — not one provided in the suspicious message.',
    descTe:
      'మీరు చేయగలిగే అతి ముఖ్యమైన పని: అనుమానాస్పద సందేశంలో అందించిన ఛానెల్ ద్వారా కాకుండా, మీకు ముందే తెలిసిన ఛానెల్ ద్వారా ధృవీకరించండి.',
    tipsEn: [
      'Step 1: What is the claim? (Your account is blocked)',
      'Step 2: Which organisation? (SBI)',
      "Step 3: Open SBI's official app or type sbi.co.in yourself",
      'Step 4: Is the problem actually there? Usually not.',
    ],
    tipsTe: [
      'దశ 1: దాబు ఏమిటి? (మీ ఖాతా బ్లాక్ అయింది)',
      'దశ 2: ఏ సంస్థ? (SBI)',
      'దశ 3: SBI అధికారిక యాప్ తెరవండి లేదా sbi.co.in మీరే టైప్ చేయండి',
      'దశ 4: సమస్య నిజంగా అక్కడ ఉందా? సాధారణంగా ఉండదు.',
    ],
  },
  {
    id: 'after-sending-money',
    emoji: '🆘',
    titleEn: 'What To Do After Sending Money to a Scammer',
    titleTe: 'మోసగాళ్ళకు డబ్బు పంపిన తర్వాత ఏమి చేయాలి',
    color: '#991b1b',
    bg: '#fee2e2',
    descEn: 'If you already sent money — act fast. The first 30 minutes can make a difference.',
    descTe: 'మీరు ఇప్పటికే డబ్బు పంపితే — వేగంగా వ్యవహరించండి. మొదటి 30 నిమిషాలు తేడా చేయవచ్చు.',
    tipsEn: [
      'Call your bank immediately and ask them to block/freeze the transaction.',
      'Call Cybercrime Helpline 1930 to report.',
      'Save all messages and call records as evidence.',
      'Do NOT pay any more money — even if they promise to return it.',
    ],
    tipsTe: [
      'వెంటనే మీ బ్యాంకుకు కాల్ చేసి లావాదేవీని బ్లాక్/ఫ్రీజ్ చేయమని అడగండి.',
      'నివేదించడానికి సైబర్ క్రైమ్ హెల్ప్‌లైన్ 1930కు కాల్ చేయండి.',
      'అన్ని సందేశాలు మరియు కాల్ రికార్డులను సాక్ష్యంగా సేవ్ చేయండి.',
      'మరింత డబ్బు చెల్లించవద్దు — వారు తిరిగి ఇస్తామని వాగ్దానం చేసినా.',
    ],
  },
];
