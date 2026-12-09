export interface InCallScenario {
  id: string;
  callerName: string;
  callerNumber: string;
  callerTag?: string;
  avatarBg?: string;
  transcript: string;
  scamType: string;
  threatMessage: string;
  isLiveMic?: boolean;
}

export function createLiveCallScenario(callerNumber: string, callerName?: string): InCallScenario {
  const cleanNumber = callerNumber.trim() || '+91 90000 12345';
  return {
    id: `live-${Date.now()}`,
    callerName: callerName?.trim() || 'Incoming Caller',
    callerNumber: cleanNumber,
    callerTag: 'Checking caller registry...',
    avatarBg: '#4338ca',
    transcript: '',
    scamType: 'OTHER_CALL_FRAUD',
    threatMessage: 'Suspicious scam language detected on this live call. Disconnect and verify independently.',
    isLiveMic: true,
  };
}

export const DEFAULT_CALL_SCENARIOS: InCallScenario[] = [
  {
    id: 'digital_arrest',
    callerName: 'Inspector Sharma (Cyber Narcotics)',
    callerNumber: '+91 99881 22334',
    callerTag: 'Suspected Cyber Impersonator',
    avatarBg: '#dc2626',
    transcript:
      'This is DCP Sharma from Mumbai Crime Branch. We have seized 16 passports and narcotics sent in your Aadhaar name. You are placed under immediate digital arrest. Do not hang up or contact anyone. Transfer 50,000 security fee to our reserve account to prove innocence.',
    scamType: 'DIGITAL_ARREST',
    threatMessage: 'CRITICAL: "Digital arrest" is fake! Police never arrest or demand money via phone or video call.',
  },
  {
    id: 'bank_kyc',
    callerName: 'SBI Customer Verification Cell',
    callerNumber: '+91 88001 55667',
    callerTag: 'Unverified Financial Caller',
    avatarBg: '#2563eb',
    transcript:
      'Hello customer, this is State Bank verification desk. Your YONO NetBanking will be suspended in 30 minutes because KYC is unlinked. Tell me the 6-digit OTP received on your mobile now to prevent account blockage.',
    scamType: 'BANK_IMPERSONATION',
    threatMessage: 'DANGER: Caller is attempting to steal your OTP. Real banks NEVER ask for OTPs or passwords.',
  },
  {
    id: 'electricity',
    callerName: 'State Electricity Department',
    callerNumber: '+91 77123 98450',
    callerTag: 'Suspected Bill Extortion',
    avatarBg: '#d97706',
    transcript:
      'Notice: Your previous month power bill is unpaid. Electricity connection will be cut tonight at 9:30 PM. Pay 1,840 rupees via UPI immediately to avoid disconnection.',
    scamType: 'ELECTRICITY_BILL_THREAT',
    threatMessage: 'SCAM DETECTED: Electricity boards do not demand personal UPI transfers or cut power on phone calls.',
  },
];
