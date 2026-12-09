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

export interface AdminNotification {
  id: string;
  type: 'worker_hired' | 'worker_paid_commission' | 'premium_upgrade' | 'review_posted';
  title: string;
  message: string;
  bookingId: string;
  actorUid: string;
  amountUgx: number;
  commissionUgx: number;
  isRead: boolean;
}
