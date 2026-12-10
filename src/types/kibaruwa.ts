export type AudienceMode = 'youth' | 'employer';

export type UserRole = 'employee' | 'employer';

export type AccountRole = 'employee' | 'employer' | 'admin';

export type WorkspaceTab = 'employee' | 'employer';

export type SexOption = 'Male' | 'Female' | 'Prefer not to say';

export type JobCategory =
  | 'All'
  | 'Warehouse & Logistics'
  | 'Events & Hospitality'
  | 'Trades & Maintenance'
  | 'Delivery & Errands'
  | 'Retail & Merchandising';

export type LocationArea =
  | 'All Areas'
  | 'Kampala Central'
  | 'Nakawa'
  | 'Ntinda'
  | 'Industrial Area'
  | 'Wakiso'
  | 'Entebbe';

export type ValidLocation = Exclude<LocationArea, 'All Areas'>;
export type ValidCategory = Exclude<JobCategory, 'All'>;

export interface UserProfile {
  uid: string;
  email: string;
  role: AccountRole;
  fullName: string;
  phoneNumber: string;
  location: ValidLocation;
  sex: SexOption;
  adminTitle?: string;
  adminBio?: string;
  companyName?: string;
  businessBio?: string;
  primaryTrade?: ValidCategory;
  skillsLine?: string;
  expectedDailyUgx?: number;
  isPremium: boolean;
  premiumPlan?: string;
  status?: 'active' | 'suspended';
  createdAtMs?: number;
}

export interface EmployerPublicProfile {
  uid: string;
  companyName: string;
  contactPerson: string;
  location: ValidLocation;
  sex: SexOption;
  isPremium: boolean;
  bio: string;
}

export interface ProfileReview {
  id: string;
  targetUid: string;
  targetName: string;
  targetRole: UserRole;
  reviewerUid: string;
  reviewerName: string;
  reviewerRole: AccountRole;
  rating: number;
  comment: string;
  shiftTitle?: string;
}

export interface ProfilePageTarget {
  uid: string;
  role: UserRole;
  name: string;
  subtitle?: string;
  location?: ValidLocation;
  sex?: SexOption;
  bio?: string;
  isPremium?: boolean;
  skillsLine?: string;
  expectedDailyUgx?: number;
}

export interface DailyShift {
  id: string;
  employerUid?: string;
  title: string;
  employer: string;
  employerVerified: boolean;
  category: ValidCategory;
  location: ValidLocation;
  shiftDate: string;
  shiftHours: string;
  dailyPayUgx: number;
  slotsOpen: number;
  slotsTotal: number;
  payoutMethod: string;
  requirements: string;
  description: string;
  urgentToday?: boolean;
  expressFiveMin?: boolean;
  status?: 'open' | 'filled' | 'closed';
  isLive?: boolean;
  createdAtMs?: number;
}

export interface VerifiedWorker {
  id: string;
  uid?: string;
  fullName: string;
  neighborhood: ValidLocation;
  sex?: SexOption;
  primaryTrade: ValidCategory;
  skillsLine: string;
  shiftsCompleted: number;
  onTimeRate: number;
  expectedDailyUgx: number;
  availableStatus: 'Ready Today' | 'Ready Tomorrow';
  idVerified: boolean;
  isPremium?: boolean;
  bio: string;
  isLive?: boolean;
}

export interface ShiftApplicationRecord {
  id: string;
  shiftId: string;
  shiftTitle: string;
  employerUid: string;
  employerName: string;
  employeeUid: string;
  employeeName: string;
  employeePhone: string;
  employeeLocation: string;
  employeeSex: SexOption;
  dailyPayUgx: number;
  commissionPercent?: number;
  commissionUgx?: number;
  netPayUgx?: number;
  experienceNote: string;
  hasNationalId: boolean;
  status: 'pending' | 'accepted' | 'rejected';
  createdAtMs?: number;
}

export interface BookingRecord {
  id: string;
  shiftId: string;
  shiftTitle: string;
  employerUid: string;
  employerName: string;
  employerPhone: string;
  employeeUid: string;
  employeeName: string;
  employeePhone?: string;
  location: ValidLocation;
  employeeSex: SexOption;
  dailyPayUgx: number;
  workerPayUgx?: number;
  commissionPercent?: number;
  commissionUgx: number;
  totalEmployerPayUgx: number;
  otpCode: string;
  otpVerified: boolean;
  expressFiveMin: boolean;
  taskSummary?: string;
  status: 'pending_otp' | 'hired_verified' | 'paid';
  createdAtMs?: number;
  hiredAtMs?: number;
  paidAtMs?: number;
}

export interface CommissionRecord {
  id: string;
  bookingId: string;
  employerUid: string;
  employerName: string;
  employeeUid: string;
  employeeName: string;
  shiftTitle: string;
  grossPayUgx?: number;
  wageUgx: number;
  commissionPercent?: number;
  commissionUgx: number;
  status: 'collected';
  createdAtMs?: number;
}

export interface PlatformSettings {
  commissionPercent: number;
  updatedBy?: string;
}

export interface PremiumTransaction {
  id: string;
  userUid: string;
  userName: string;
  userRole: UserRole;
  planName: string;
  amountUgx: number;
  paymentPhone: string;
  status: 'completed';
}

export type MobileMoneyNetwork = 'MTN' | 'Airtel';
export type TransactionStatus = 'pending' | 'approved' | 'rejected';

export interface MobileMoneyTransaction {
  id: string;
  user_id: string;
  user_name?: string;
  user_role?: UserRole;
  plan: string;
  amount: number;
  payment_method: MobileMoneyNetwork;
  payer_phone: string;
  momo_transaction_id: string;
  screenshot_url: string;
  status: TransactionStatus;
  rejection_reason?: string;
  reviewed_by?: string;
  reviewed_at_ms?: number;
  created_at_ms?: number;
}

export type JobPaymentStatus =
  | 'pending_admin_approval'
  | 'payment_held'
  | 'worker_marked_done'
  | 'employer_confirmed'
  | 'paid_to_worker'
  | 'rejected';

export type WorkerPayoutStatus =
  | 'not_ready'
  | 'awaiting_job_done'
  | 'awaiting_employer_confirm'
  | 'ready_for_payout'
  | 'paid_to_worker';

export interface JobPayment {
  id: string;
  job_id: string;
  booking_id: string;
  job_title?: string;
  employer_id: string;
  employer_name?: string;
  employer_phone?: string;
  worker_id: string;
  worker_name?: string;
  worker_phone?: string;
  total_amount: number;
  commission_percent: number;
  commission_amount: number;
  worker_amount: number;
  payment_method: MobileMoneyNetwork;
  payer_phone: string;
  employer_momo_id: string;
  screenshot_url: string;
  worker_payout_status: WorkerPayoutStatus;
  status: JobPaymentStatus;
  rejection_reason?: string;
  payout_momo_ref?: string;
  reviewed_by?: string;
  approved_at_ms?: number;
  worker_done_at_ms?: number;
  employer_confirmed_at_ms?: number;
  paid_to_worker_at_ms?: number;
  created_at_ms?: number;
}

export interface AdminNotification {
  id: string;
  type:
    | 'worker_hired'
    | 'worker_paid_commission'
    | 'premium_upgrade'
    | 'review_posted'
    | 'escrow_payment_submitted'
    | 'escrow_job_done'
    | 'escrow_confirmed';
  title: string;
  message: string;
  bookingId: string;
  actorUid: string;
  amountUgx: number;
  commissionUgx: number;
  isRead: boolean;
}
