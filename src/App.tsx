/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminAuthView } from './components/AdminAuthGate';
import { AdminPortal } from './components/AdminPortal';
import { AuthAndOnboardingModal } from './components/AuthAndOnboardingModal';
import { EscrowPaymentModal } from './components/EscrowPaymentModal';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { MarketplaceBoard } from './components/MarketplaceBoard';
import { MemberPortal } from './components/MemberPortal';
import {
  ApplyShiftModal,
  HireConfirmModal,
  PaymentReceiptModal,
  PostShiftModal,
  ShiftDetailsModal,
  computeCommissionBreakdown,
} from './components/Modals';
import { Navbar } from './components/Navbar';
import { PremiumUpgradeModal } from './components/PremiumUpgradeModal';
import { ProfileReviewModal } from './components/ProfileReviewModal';
import { RoleWorkspace } from './components/RoleWorkspace';
import { TrustAndProofSection } from './components/TrustAndProofSection';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import {
  AccountRole,
  AdminNotification,
  AudienceMode,
  BookingRecord,
  CommissionRecord,
  DailyShift,
  JobPayment,
  MobileMoneyNetwork,
  MobileMoneyTransaction,
  PremiumTransaction,
  ProfilePageTarget,
  ProfileReview,
  SexOption,
  ShiftApplicationRecord,
  UserProfile,
  ValidCategory,
  ValidLocation,
} from './types/kibaruwa';

function generateSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  window.crypto.getRandomValues(buf);
  const num = 100000 + (buf[0] % 900000);
  return String(num);
}

function toMillis(ts: unknown): number | undefined {
  if (!ts || typeof ts !== 'object') return undefined;
  const maybe = ts as { toMillis?: () => number; toDate?: () => Date; seconds?: number };
  if (typeof maybe.toMillis === 'function') return maybe.toMillis();
  if (typeof maybe.toDate === 'function') return maybe.toDate().getTime();
  if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  return undefined;
}

function parseAdminHash(hash: string): { view: AdminAuthView; resetToken: string | null } {
  if (!hash.startsWith('#/admin')) {
    return { view: 'login', resetToken: null };
  }
  const [pathPart, queryPart = ''] = hash.split('?');
  if (pathPart === '#/admin/forgot-password') {
    return { view: 'forgot', resetToken: null };
  }
  if (pathPart === '#/admin/reset-password') {
    const params = new URLSearchParams(queryPart);
    return { view: 'reset', resetToken: params.get('token') };
  }
  return { view: 'login', resetToken: null };
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    window.location.hash.startsWith('#/admin')
  );
  const [adminAuthRoute, setAdminAuthRoute] = useState<{
    view: AdminAuthView;
    resetToken: string | null;
  }>(() => parseAdminHash(window.location.hash));
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [isMemberPortalRoute, setIsMemberPortalRoute] = useState<boolean>(() =>
    window.location.hash.startsWith('#/portal')
  );
  const [memberPortalRoleTab, setMemberPortalRoleTab] = useState<'employee' | 'employer'>(() =>
    window.location.hash.includes('/employer') ? 'employer' : 'employee'
  );
  const [memberPortalSection, setMemberPortalSection] = useState<'signin' | 'profile' | 'desk'>(
    'desk'
  );

  const [audienceMode, setAudienceMode] = useState<AudienceMode>('youth');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [myWorkerMeta, setMyWorkerMeta] = useState<{
    bio?: string;
    availableStatus?: 'Ready Today' | 'Ready Tomorrow';
  }>({});

  const [commissionPercent, setCommissionPercent] = useState<number>(10);

  const [liveShifts, setLiveShifts] = useState<DailyShift[]>([]);
  const [reviews, setReviews] = useState<ProfileReview[]>([]);

  const [employeeApplications, setEmployeeApplications] = useState<ShiftApplicationRecord[]>([]);
  const [employerApplications, setEmployerApplications] = useState<ShiftApplicationRecord[]>([]);
  const [employeeBookings, setEmployeeBookings] = useState<BookingRecord[]>([]);
  const [employerBookings, setEmployerBookings] = useState<BookingRecord[]>([]);
  const [employerJobPayments, setEmployerJobPayments] = useState<JobPayment[]>([]);
  const [workerJobPayments, setWorkerJobPayments] = useState<JobPayment[]>([]);

  const [adminAllApplications, setAdminAllApplications] = useState<ShiftApplicationRecord[]>([]);
  const [adminAllBookings, setAdminAllBookings] = useState<BookingRecord[]>([]);
  const [adminAllJobPayments, setAdminAllJobPayments] = useState<JobPayment[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [adminCommissions, setAdminCommissions] = useState<CommissionRecord[]>([]);
  const [adminPremiumTxs, setAdminPremiumTxs] = useState<PremiumTransaction[]>([]);
  const [userTransactions, setUserTransactions] = useState<MobileMoneyTransaction[]>([]);
  const [adminAllTransactions, setAdminAllTransactions] = useState<MobileMoneyTransaction[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authRoleTab, setAuthRoleTab] = useState<'employee' | 'employer' | 'admin'>('employee');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);
  const [premiumSubmitting, setPremiumSubmitting] = useState(false);
  const [selectedBookingForEscrow, setSelectedBookingForEscrow] = useState<BookingRecord | null>(
    null
  );
  const [escrowSubmitting, setEscrowSubmitting] = useState(false);

  const [selectedProfileTarget, setSelectedProfileTarget] = useState<ProfilePageTarget | null>(
    null
  );
  const [selectedShiftForDetails, setSelectedShiftForDetails] = useState<DailyShift | null>(null);
  const [selectedShiftForApply, setSelectedShiftForApply] = useState<DailyShift | null>(null);
  const [selectedAppForHireConfirm, setSelectedAppForHireConfirm] =
    useState<ShiftApplicationRecord | null>(null);
  const [selectedReceiptBooking, setSelectedReceiptBooking] = useState<BookingRecord | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);

  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [isRefreshingShifts, setIsRefreshingShifts] = useState(false);
  const [pendingWelcomeRole, setPendingWelcomeRole] = useState<'employee' | 'employer' | null>(
    null
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('kibaruwa_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('kibaruwa_theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified && firebaseUser?.email === ADMIN_BOOTSTRAP_EMAIL
  );

  // Clear any legacy shift/worker cache from localStorage on startup
  useEffect(() => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        const lower = key?.toLowerCase() ?? '';
        if (
          key &&
          !key.startsWith('firebase:') &&
          (lower.includes('shift') || lower.includes('worker') || lower.includes('youth'))
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Ignore storage access errors in restricted frames
    }
  }, []);

  const navigateToAdminPortal = useCallback(() => {
    if (firebaseUser && !isAdmin) {
      const targetTab = userProfile?.role === 'employer' ? 'employer' : 'employee';
      window.location.hash = targetTab === 'employer' ? '#/portal/employer' : '#/portal/employee';
      setIsAdminRoute(false);
      setIsMemberPortalRoute(true);
      setMemberPortalRoleTab(targetTab);
      setMemberPortalSection('desk');
      setFeedbackBanner("You don't have access to this page.");
      return;
    }
    window.location.hash = '#/admin';
    setAdminAuthRoute({ view: 'login', resetToken: null });
    setIsAdminRoute(true);
    setIsMemberPortalRoute(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [firebaseUser, isAdmin, userProfile]);

  const navigateAdminAuthView = useCallback((view: AdminAuthView, token?: string) => {
    if (view === 'forgot') {
      window.location.hash = '#/admin/forgot-password';
    } else if (view === 'reset') {
      window.location.hash = token
        ? `#/admin/reset-password?token=${encodeURIComponent(token)}`
        : '#/admin/reset-password';
    } else {
      window.location.hash = '#/admin';
    }
    setIsAdminRoute(true);
    setIsMemberPortalRoute(false);
    setAdminAuthRoute(parseAdminHash(window.location.hash));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const exitAdminPortal = useCallback(() => {
    window.location.hash = '#top';
    setIsAdminRoute(false);
  }, []);

  const navigateToMemberPortal = useCallback(
    (
      roleTab: 'employee' | 'employer' = 'employee',
      section: 'signin' | 'profile' | 'desk' = 'desk'
    ) => {
      if (userProfile?.role === 'employee' && roleTab === 'employer') {
        setMemberPortalRoleTab('employee');
        setMemberPortalSection('desk');
        window.location.hash = '#/portal/employee';
        setIsMemberPortalRoute(true);
        setIsAdminRoute(false);
        setFeedbackBanner("You don't have access to this page.");
        return;
      }
      if (userProfile?.role === 'employer' && roleTab === 'employee') {
        setMemberPortalRoleTab('employer');
        setMemberPortalSection('desk');
        window.location.hash = '#/portal/employer';
        setIsMemberPortalRoute(true);
        setIsAdminRoute(false);
        setFeedbackBanner("You don't have access to this page.");
        return;
      }
      setAuthError(null);
      setMemberPortalRoleTab(roleTab);
      setMemberPortalSection(section);
      window.location.hash = roleTab === 'employer' ? '#/portal/employer' : '#/portal/employee';
      setIsMemberPortalRoute(true);
      setIsAdminRoute(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [userProfile]
  );

  const exitMemberPortal = useCallback(() => {
    window.location.hash = '#top';
    setIsMemberPortalRoute(false);
  }, []);

  // Enforce RBAC URL/hash guard whenever hash or userProfile changes
  const enforceRouteGuard = useCallback(
    (hash: string) => {
      const adminRoute = hash.startsWith('#/admin');
      const portalRoute = hash.startsWith('#/portal');

      if (adminRoute) {
        if (firebaseUser && profileLoaded && !isAdmin) {
          const ownRole = userProfile?.role === 'employer' ? 'employer' : 'employee';
          window.location.hash = ownRole === 'employer' ? '#/portal/employer' : '#/portal/employee';
          setIsAdminRoute(false);
          setIsMemberPortalRoute(true);
          setMemberPortalRoleTab(ownRole);
          setMemberPortalSection('desk');
          setFeedbackBanner("You don't have access to this page.");
          return;
        }
        setAdminAuthRoute(parseAdminHash(hash));
        setIsAdminRoute(true);
        setIsMemberPortalRoute(false);
        return;
      }

      if (userProfile?.role === 'employee') {
        if (hash.startsWith('#/portal/employer') || hash === '#post-shift') {
          window.location.hash = '#/portal/employee';
          setIsAdminRoute(false);
          setIsMemberPortalRoute(true);
          setMemberPortalRoleTab('employee');
          setMemberPortalSection('desk');
          setFeedbackBanner("You don't have access to this page.");
          return;
        }
      }

      if (userProfile?.role === 'employer') {
        if (hash.startsWith('#/portal/employee') || hash === '#daily-board') {
          window.location.hash = '#/portal/employer';
          setIsAdminRoute(false);
          setIsMemberPortalRoute(true);
          setMemberPortalRoleTab('employer');
          setMemberPortalSection('desk');
          setFeedbackBanner("You don't have access to this page.");
          return;
        }
      }

      setIsAdminRoute(false);
      setIsMemberPortalRoute(portalRoute);
      if (hash.startsWith('#/portal/employer')) {
        setMemberPortalRoleTab('employer');
      } else if (hash.startsWith('#/portal/employee')) {
        setMemberPortalRoleTab('employee');
      }
    },
    [firebaseUser, profileLoaded, isAdmin, userProfile]
  );

  useEffect(() => {
    const onHashChange = () => enforceRouteGuard(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [enforceRouteGuard]);

  useEffect(() => {
    if (!authReady) return;
    enforceRouteGuard(window.location.hash);
  }, [authReady, userProfile, enforceRouteGuard]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setAdminSessionToken(null);
        setUserProfile(null);
        setProfileLoaded(true);
        setMyWorkerMeta({});
        setEmployeeApplications([]);
        setEmployerApplications([]);
        setEmployeeBookings([]);
        setEmployerBookings([]);
        setEmployerJobPayments([]);
        setWorkerJobPayments([]);
        setAdminAllApplications([]);
        setAdminAllBookings([]);
        setAdminAllJobPayments([]);
        setAdminNotifications([]);
        setAdminCommissions([]);
        setAdminPremiumTxs([]);
        setUserTransactions([]);
        setAdminAllTransactions([]);
        setAdminUsers([]);
        setSelectedBookingForEscrow(null);
      } else {
        setProfileLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  // Platform settings (commission percent) + Public reviews listener
  useEffect(() => {
    if (!authReady) return;

    const unsubSettings = onSnapshot(
      doc(db, 'platformSettings', 'commission'),
      (snap) => {
        if (snap.exists()) {
          const val = Number(snap.data().commissionPercent);
          if (Number.isFinite(val) && val >= 0 && val <= 50) {
            setCommissionPercent(val);
          }
        }
      },
      (error) =>
        handleFirestoreError(error, OperationType.GET, 'platformSettings/commission')
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snap) => {
        setReviews(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ProfileReview, 'id'>) }))
            .reverse()
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'reviews')
    );

    return () => {
      unsubSettings();
      unsubReviews();
    };
  }, [authReady]);

  // Shifts listener strictly scoped by role (employers only see their own shifts)
  useEffect(() => {
    if (!authReady || !profileLoaded) return;

    const shiftsQuery =
      firebaseUser && userProfile?.role === 'employer'
        ? query(collection(db, 'shifts'), where('employerUid', '==', firebaseUser.uid))
        : collection(db, 'shifts');

    const unsub = onSnapshot(
      shiftsQuery,
      (snap) => {
        const items: DailyShift[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            employerUid: String(raw.employerUid ?? ''),
            title: String(raw.title ?? ''),
            employer: String(raw.employer ?? ''),
            employerVerified: true,
            category: raw.category as ValidCategory,
            location: raw.location as ValidLocation,
            shiftDate: String(raw.shiftDate ?? 'Today'),
            shiftHours: String(raw.shiftHours ?? '08:00 – 17:00'),
            dailyPayUgx: Number(raw.dailyPayUgx ?? 35000),
            slotsOpen: Number(raw.slotsOpen ?? 1),
            slotsTotal: Number(raw.slotsTotal ?? 1),
            payoutMethod: String(raw.payoutMethod ?? 'Same-day Mobile Money'),
            requirements: String(raw.requirements ?? 'National ID required'),
            description: String(raw.description ?? ''),
            urgentToday: Boolean(raw.urgentToday),
            expressFiveMin: Boolean(raw.expressFiveMin),
            status: (raw.status as DailyShift['status']) ?? 'open',
            isLive: true,
            createdAtMs: toMillis(raw.createdAt),
          };
        });
        items.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setLiveShifts(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'shifts')
    );

    return () => unsub();
  }, [authReady, profileLoaded, firebaseUser, userProfile?.role]);

  // Authenticated user-scoped Firestore listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', firebaseUser.uid),
        (snap) => {
          setProfileLoaded(true);
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setUserProfile(data);
            if (data.role === 'employer') {
              setAudienceMode('employer');
            } else if (data.role === 'employee') {
              setAudienceMode('youth');
              getDoc(doc(db, 'workerProfiles', firebaseUser.uid))
                .then((wSnap) => {
                  if (wSnap.exists()) {
                    const wRaw = wSnap.data();
                    setMyWorkerMeta({
                      bio: wRaw.bio ? String(wRaw.bio) : undefined,
                      availableStatus:
                        wRaw.availableStatus === 'Ready Tomorrow'
                          ? 'Ready Tomorrow'
                          : 'Ready Today',
                    });
                  }
                })
                .catch(() => {});
            }
          } else {
            setUserProfile(null);
          }
        },
        (error) => {
          setProfileLoaded(true);
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'shiftApplications'), where('employeeUid', '==', firebaseUser.uid)),
        (snap) => {
          setEmployeeApplications(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShiftApplicationRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'shiftApplications')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'shiftApplications'), where('employerUid', '==', firebaseUser.uid)),
        (snap) => {
          setEmployerApplications(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShiftApplicationRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'shiftApplications')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'bookings'), where('employeeUid', '==', firebaseUser.uid)),
        (snap) => {
          setEmployeeBookings(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookingRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'bookings')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'bookings'), where('employerUid', '==', firebaseUser.uid)),
        (snap) => {
          setEmployerBookings(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookingRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'bookings')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'job_payments'), where('employer_id', '==', firebaseUser.uid)),
        (snap) => {
          const list: JobPayment[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<JobPayment, 'id'>),
              created_at_ms: toMillis(raw.created_at),
              approved_at_ms: toMillis(raw.approved_at),
              worker_done_at_ms: toMillis(raw.worker_done_at),
              employer_confirmed_at_ms: toMillis(raw.employer_confirmed_at),
              paid_to_worker_at_ms: toMillis(raw.paid_to_worker_at),
            };
          });
          list.sort((a, b) => (b.created_at_ms ?? 0) - (a.created_at_ms ?? 0));
          setEmployerJobPayments(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'job_payments')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'job_payments'), where('worker_id', '==', firebaseUser.uid)),
        (snap) => {
          const list: JobPayment[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<JobPayment, 'id'>),
              created_at_ms: toMillis(raw.created_at),
              approved_at_ms: toMillis(raw.approved_at),
              worker_done_at_ms: toMillis(raw.worker_done_at),
              employer_confirmed_at_ms: toMillis(raw.employer_confirmed_at),
              paid_to_worker_at_ms: toMillis(raw.paid_to_worker_at),
            };
          });
          list.sort((a, b) => (b.created_at_ms ?? 0) - (a.created_at_ms ?? 0));
          setWorkerJobPayments(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'job_payments')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'transactions'), where('user_id', '==', firebaseUser.uid)),
        (snap) => {
          const list: MobileMoneyTransaction[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<MobileMoneyTransaction, 'id'>),
              created_at_ms: toMillis(raw.created_at),
              reviewed_at_ms: toMillis(raw.reviewed_at),
            };
          });
          list.sort((a, b) => (b.created_at_ms ?? 0) - (a.created_at_ms ?? 0));
          setUserTransactions(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, firebaseUser]);

  // Prompt Admin bio modal only after both password session + Google owner check are verified on #/admin
  useEffect(() => {
    if (
      authReady &&
      isAdmin &&
      adminSessionToken &&
      isAdminRoute &&
      adminAuthRoute.view === 'login' &&
      profileLoaded &&
      !userProfile
    ) {
      setAuthRoleTab('admin');
      setIsAuthModalOpen(true);
    }
  }, [
    authReady,
    isAdmin,
    adminSessionToken,
    isAdminRoute,
    adminAuthRoute.view,
    profileLoaded,
    userProfile,
  ]);

  // Owner Admin global monitoring listeners (only attached when both Admin password session & Owner Google auth are verified)
  useEffect(() => {
    if (!authReady || !isAdmin || !adminSessionToken) {
      setAdminAllApplications([]);
      setAdminAllBookings([]);
      setAdminAllJobPayments([]);
      setAdminNotifications([]);
      setAdminCommissions([]);
      setAdminPremiumTxs([]);
      setAdminAllTransactions([]);
      setAdminUsers([]);
      return;
    }

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'job_payments'),
        (snap) => {
          const list: JobPayment[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<JobPayment, 'id'>),
              created_at_ms: toMillis(raw.created_at),
              approved_at_ms: toMillis(raw.approved_at),
              worker_done_at_ms: toMillis(raw.worker_done_at),
              employer_confirmed_at_ms: toMillis(raw.employer_confirmed_at),
              paid_to_worker_at_ms: toMillis(raw.paid_to_worker_at),
            };
          });
          list.sort((a, b) => (b.created_at_ms ?? 0) - (a.created_at_ms ?? 0));
          setAdminAllJobPayments(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'job_payments')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'adminNotifications'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AdminNotification, 'id'>),
          }));
          setAdminNotifications(list.reverse());
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'adminNotifications')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'bookings'),
        (snap) => {
          const list: BookingRecord[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<BookingRecord, 'id'>),
              createdAtMs: toMillis(raw.createdAt),
              hiredAtMs: toMillis(raw.hiredAt),
              paidAtMs: toMillis(raw.paidAt),
            };
          });
          list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setAdminAllBookings(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'bookings')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'shiftApplications'),
        (snap) => {
          const list: ShiftApplicationRecord[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<ShiftApplicationRecord, 'id'>),
              createdAtMs: toMillis(raw.createdAt),
            };
          });
          list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setAdminAllApplications(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'shiftApplications')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'commissions'),
        (snap) => {
          const list: CommissionRecord[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<CommissionRecord, 'id'>),
              createdAtMs: toMillis(raw.createdAt),
            };
          });
          list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setAdminCommissions(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'commissions')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'premiumTransactions'),
        (snap) => {
          setAdminPremiumTxs(
            snap.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<PremiumTransaction, 'id'>),
              }))
              .reverse()
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'premiumTransactions')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'transactions'),
        (snap) => {
          const list: MobileMoneyTransaction[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...(raw as Omit<MobileMoneyTransaction, 'id'>),
              created_at_ms: toMillis(raw.created_at),
              reviewed_at_ms: toMillis(raw.reviewed_at),
            };
          });
          list.sort((a, b) => (b.created_at_ms ?? 0) - (a.created_at_ms ?? 0));
          setAdminAllTransactions(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list: UserProfile[] = snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...(raw as UserProfile),
              createdAtMs: toMillis(raw.createdAt),
            };
          });
          list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          setAdminUsers(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'users')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, isAdmin, adminSessionToken]);

  const combinedShifts = useMemo(() => {
    return liveShifts.filter((s) => s.status !== 'closed');
  }, [liveShifts]);

  const myPostedShifts = useMemo(() => {
    if (!firebaseUser) return [];
    return liveShifts.filter((s) => s.employerUid === firebaseUser.uid);
  }, [liveShifts, firebaseUser]);

  const allMyApplications = useMemo(() => {
    if (userProfile?.role === 'employer') return employerApplications;
    if (userProfile?.role === 'employee') return employeeApplications;
    return [];
  }, [userProfile?.role, employerApplications, employeeApplications]);

  const allMyBookings = useMemo(() => {
    if (userProfile?.role === 'employer') return employerBookings;
    if (userProfile?.role === 'employee') return employeeBookings;
    return [];
  }, [userProfile?.role, employerBookings, employeeBookings]);

  const allMyJobPayments = useMemo(() => {
    if (userProfile?.role === 'employer') return employerJobPayments;
    if (userProfile?.role === 'employee') return workerJobPayments;
    return [];
  }, [userProfile?.role, employerJobPayments, workerJobPayments]);

  const findJobPaymentForBooking = useCallback(
    (bookingId: string, sourceList: JobPayment[]): JobPayment | null => {
      return (
        sourceList.find((jp) => jp.booking_id === bookingId && jp.status !== 'rejected') ??
        sourceList.find((jp) => jp.booking_id === bookingId) ??
        null
      );
    },
    []
  );

  const appliedShiftIds = useMemo(
    () => employeeApplications.map((a) => a.shiftId),
    [employeeApplications]
  );

  const openAuthFor = useCallback(
    (roleTab: 'employee' | 'employer' | 'admin' = 'employee') => {
      setAuthError(null);
      if (roleTab === 'admin') {
        if (firebaseUser && !isAdmin) {
          setFeedbackBanner("You don't have access to this page.");
          return;
        }
        setAuthRoleTab('admin');
        setIsAuthModalOpen(true);
        return;
      }
      navigateToMemberPortal(roleTab, userProfile ? 'profile' : 'signin');
    },
    [firebaseUser, isAdmin, navigateToMemberPortal, userProfile]
  );

  const requireRoleAccess = useCallback(
    (requiredRole: 'employee' | 'employer'): boolean => {
      if (!firebaseUser || !userProfile) {
        navigateToMemberPortal(requiredRole, 'signin');
        return false;
      }
      if (userProfile.status === 'suspended') {
        setFeedbackBanner('Your account is suspended. Contact platform support.');
        return false;
      }
      if (userProfile.role !== 'admin' && userProfile.role !== requiredRole) {
        navigateToMemberPortal(
          userProfile.role === 'employer' ? 'employer' : 'employee',
          'desk'
        );
        setFeedbackBanner("You don't have access to this page.");
        return false;
      }
      return true;
    },
    [firebaseUser, userProfile, navigateToMemberPortal]
  );

  const handleOpenPostShift = useCallback(() => {
    if (requireRoleAccess('employer')) {
      setIsPostModalOpen(true);
    }
  }, [requireRoleAccess]);

  const handleOpenApplyShift = useCallback(
    (shift: DailyShift) => {
      if (requireRoleAccess('employee')) {
        setSelectedShiftForApply(shift);
      }
    },
    [requireRoleAccess]
  );

  const handleJumpToBoard = useCallback(() => {
    if (userProfile?.role === 'employer') {
      navigateToMemberPortal('employer', 'desk');
      setFeedbackBanner("You don't have access to this page.");
      return;
    }
    setAudienceMode('youth');
    document.getElementById('daily-board')?.scrollIntoView({ behavior: 'smooth' });
  }, [userProfile?.role, navigateToMemberPortal]);

  const handleJumpToPortal = useCallback(() => {
    if (userProfile?.role === 'admin') {
      navigateToAdminPortal();
      return;
    }
    navigateToMemberPortal(userProfile?.role === 'employer' ? 'employer' : 'employee', 'desk');
  }, [userProfile?.role, navigateToAdminPortal, navigateToMemberPortal]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSaveProfile = async (data: {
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
    availableStatus?: 'Ready Today' | 'Ready Tomorrow';
    workerBio?: string;
  }) => {
    if (!firebaseUser || !firebaseUser.email) return;
    setAuthSubmitting(true);
    setAuthError(null);

    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', firebaseUser.uid);

      // Lock role on existing profile (non-admin cannot change their own role)
      const effectiveRole: AccountRole = userProfile
        ? userProfile.role
        : data.role === 'admin' && isAdmin
        ? 'admin'
        : data.role === 'employer'
        ? 'employer'
        : 'employee';

      const safeFullName = data.fullName.trim().slice(0, 100);
      const safePhone = data.phoneNumber.trim().slice(0, 20);
      const safeCompanyName = (data.companyName ?? safeFullName).trim().slice(0, 120);
      const safeBusinessBio = (
        data.businessBio ||
        `Verified employer in ${data.location} offering daily shifts and prompt Mobile Money payouts.`
      )
        .trim()
        .slice(0, 300);
      const safeSkillsLine = (data.skillsLine || 'Ready for daily shifts').trim().slice(0, 200);
      const safeWorkerBio = (
        data.workerBio ||
        `Verified daily worker based in ${data.location}. Ready for same-day shifts.`
      )
        .trim()
        .slice(0, 300);
      const safeAvailableStatus = data.availableStatus ?? 'Ready Today';

      if (userProfile) {
        const updatePayload: Record<string, unknown> = {
          role: effectiveRole,
          fullName: safeFullName,
          phoneNumber: safePhone,
          location: data.location,
          sex: data.sex,
          updatedAt: serverTimestamp(),
        };
        if (effectiveRole === 'admin') {
          if (data.adminTitle) updatePayload.adminTitle = data.adminTitle.trim().slice(0, 100);
          if (data.adminBio) updatePayload.adminBio = data.adminBio.trim().slice(0, 400);
        }
        if (effectiveRole === 'employer' && data.companyName) {
          updatePayload.companyName = safeCompanyName;
          if (data.businessBio) updatePayload.businessBio = safeBusinessBio;
        }
        if (effectiveRole === 'employee') {
          if (data.primaryTrade) updatePayload.primaryTrade = data.primaryTrade;
          if (data.skillsLine) updatePayload.skillsLine = safeSkillsLine;
          if (data.expectedDailyUgx) updatePayload.expectedDailyUgx = data.expectedDailyUgx;
        }
        batch.update(userRef, updatePayload);
      } else {
        const createPayload: Record<string, unknown> = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          role: effectiveRole,
          status: 'active',
          fullName: safeFullName,
          phoneNumber: safePhone,
          location: data.location,
          sex: data.sex,
          isPremium: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (effectiveRole === 'admin') {
          if (data.adminTitle) createPayload.adminTitle = data.adminTitle.trim().slice(0, 100);
          if (data.adminBio) createPayload.adminBio = data.adminBio.trim().slice(0, 400);
        }
        if (effectiveRole === 'employer' && data.companyName) {
          createPayload.companyName = safeCompanyName;
          if (data.businessBio) createPayload.businessBio = safeBusinessBio;
        }
        if (effectiveRole === 'employee') {
          createPayload.primaryTrade = data.primaryTrade ?? 'Warehouse & Logistics';
          createPayload.skillsLine = safeSkillsLine;
          createPayload.expectedDailyUgx = data.expectedDailyUgx ?? 35000;
        }
        batch.set(userRef, createPayload);
      }

      if (effectiveRole === 'admin') {
        const adminRef = doc(db, 'admins', firebaseUser.uid);
        let adminExists = false;
        try {
          const existingAdminSnap = await getDoc(adminRef);
          adminExists = existingAdminSnap.exists();
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `admins/${firebaseUser.uid}`);
        }
        const safeTitle = (data.adminTitle || 'Founder & Platform Operations Admin').slice(0, 100);
        const safeBio = (
          data.adminBio || 'Overseeing Kibaruwa Daily operations and payouts.'
        ).slice(0, 400);
        const adminBasePayload: Record<string, unknown> = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          fullName: safeFullName,
          phoneNumber: safePhone,
          location: data.location,
          sex: data.sex,
          adminTitle: safeTitle,
          adminBio: safeBio,
          updatedAt: serverTimestamp(),
        };
        if (adminExists) {
          batch.update(adminRef, adminBasePayload);
        } else {
          batch.set(adminRef, {
            ...adminBasePayload,
            createdAt: serverTimestamp(),
          });
        }
      } else if (effectiveRole === 'employee') {
        const workerRef = doc(db, 'workerProfiles', firebaseUser.uid);
        const wSnap = await getDoc(workerRef);
        if (wSnap.exists()) {
          batch.update(workerRef, {
            fullName: safeFullName,
            location: data.location,
            sex: data.sex,
            primaryTrade: data.primaryTrade ?? 'Warehouse & Logistics',
            skillsLine: safeSkillsLine,
            expectedDailyUgx: data.expectedDailyUgx ?? 35000,
            availableStatus: safeAvailableStatus,
            bio: safeWorkerBio,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(workerRef, {
            uid: firebaseUser.uid,
            fullName: safeFullName,
            location: data.location,
            sex: data.sex,
            primaryTrade: data.primaryTrade ?? 'Warehouse & Logistics',
            skillsLine: safeSkillsLine,
            expectedDailyUgx: data.expectedDailyUgx ?? 35000,
            shiftsCompleted: 0,
            onTimeRate: 100,
            availableStatus: safeAvailableStatus,
            isPremium: false,
            bio: safeWorkerBio,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setMyWorkerMeta({ bio: safeWorkerBio, availableStatus: safeAvailableStatus });
      } else {
        const employerRef = doc(db, 'employerProfiles', firebaseUser.uid);
        const eSnap = await getDoc(employerRef);
        if (eSnap.exists()) {
          batch.update(employerRef, {
            companyName: safeCompanyName,
            contactPerson: safeFullName,
            location: data.location,
            sex: data.sex,
            bio: safeBusinessBio,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(employerRef, {
            uid: firebaseUser.uid,
            companyName: safeCompanyName,
            contactPerson: safeFullName,
            location: data.location,
            sex: data.sex,
            isPremium: false,
            bio: safeBusinessBio,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const isFirstSignUp = !userProfile;
      await batch.commit();
      setIsAuthModalOpen(false);
      if (effectiveRole === 'admin') {
        navigateToAdminPortal();
        setFeedbackBanner(
          `Admin bio data saved for ${safeFullName} (${data.location} · ${data.sex}).`
        );
      } else {
        setMemberPortalRoleTab(effectiveRole);
        setMemberPortalSection('desk');
        if (isFirstSignUp) {
          let alreadyWelcomed = false;
          try {
            alreadyWelcomed = Boolean(
              window.localStorage.getItem(`kibaruwa_welcome_seen_${firebaseUser.uid}`)
            );
          } catch {
            alreadyWelcomed = false;
          }
          if (!alreadyWelcomed) {
            setPendingWelcomeRole(effectiveRole);
          }
        }
        setFeedbackBanner(
          `Profile saved for ${safeFullName} (${effectiveRole} · ${data.location}).`
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleDismissWelcome = () => {
    const role = pendingWelcomeRole;
    if (firebaseUser) {
      try {
        window.localStorage.setItem(`kibaruwa_welcome_seen_${firebaseUser.uid}`, '1');
      } catch {
        // Ignore storage errors
      }
    }
    setPendingWelcomeRole(null);
    if (role === 'employee') {
      setIsMemberPortalRoute(false);
      setAudienceMode('youth');
      window.location.hash = '#daily-board';
      setTimeout(() => {
        document.getElementById('daily-board')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else if (role === 'employer') {
      navigateToMemberPortal('employer', 'desk');
    }
  };

  const handleSignOut = async () => {
    setAdminSessionToken(null);
    await signOut(auth);
    setPendingWelcomeRole(null);
    setFeedbackBanner('Signed out cleanly.');
  };

  const handleRefreshShifts = async () => {
    setIsRefreshingShifts(true);
    try {
      const q =
        firebaseUser && userProfile?.role === 'employer'
          ? query(collection(db, 'shifts'), where('employerUid', '==', firebaseUser.uid))
          : collection(db, 'shifts');
      const snap = await getDocsFromServer(q);
      const items: DailyShift[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          employerUid: String(raw.employerUid ?? ''),
          title: String(raw.title ?? ''),
          employer: String(raw.employer ?? ''),
          employerVerified: true,
          category: raw.category as ValidCategory,
          location: raw.location as ValidLocation,
          shiftDate: String(raw.shiftDate ?? 'Today'),
          shiftHours: String(raw.shiftHours ?? '08:00 – 17:00'),
          dailyPayUgx: Number(raw.dailyPayUgx ?? 35000),
          slotsOpen: Number(raw.slotsOpen ?? 1),
          slotsTotal: Number(raw.slotsTotal ?? 1),
          payoutMethod: String(raw.payoutMethod ?? 'Same-day Mobile Money'),
          requirements: String(raw.requirements ?? 'National ID required'),
          description: String(raw.description ?? ''),
          urgentToday: Boolean(raw.urgentToday),
          expressFiveMin: Boolean(raw.expressFiveMin),
          status: (raw.status as DailyShift['status']) ?? 'open',
          isLive: true,
          createdAtMs: toMillis(raw.createdAt),
        };
      });
      items.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      setLiveShifts(items);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'shifts');
    } finally {
      setIsRefreshingShifts(false);
    }
  };

  const handleCreateShift = async (data: {
    title: string;
    employer: string;
    category: ValidCategory;
    location: ValidLocation;
    dailyPayUgx: number;
    workersNeeded: number;
    shiftDate: string;
    shiftHours: string;
    requirements: string;
    description: string;
    expressFiveMin: boolean;
  }) => {
    if (!firebaseUser || !userProfile) return;
    if (userProfile.status === 'suspended') {
      setFeedbackBanner('Your account is suspended.');
      return;
    }
    const shiftId = `shift_${Date.now()}`;
    try {
      await setDoc(doc(db, 'shifts', shiftId), {
        employerUid: firebaseUser.uid,
        title: data.title,
        employer: data.employer,
        category: data.category,
        location: data.location,
        shiftDate: data.shiftDate,
        shiftHours: data.shiftHours,
        dailyPayUgx: data.dailyPayUgx,
        slotsOpen: data.workersNeeded,
        slotsTotal: data.workersNeeded,
        payoutMethod: 'Same-day MTN / Airtel Money',
        requirements: data.requirements,
        description: data.description,
        urgentToday: data.shiftDate === 'Today',
        expressFiveMin: data.expressFiveMin,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setIsPostModalOpen(false);
      setFeedbackBanner(
        `Shift published: "${data.title}" (${data.location}) paying UGX ${data.dailyPayUgx.toLocaleString('en-US')}/day.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `shifts/${shiftId}`);
    }
  };

  const handleSubmitApplication = async (data: {
    shift: DailyShift;
    fullName: string;
    phone: string;
    location: ValidLocation;
    sex: SexOption;
    experienceNote: string;
  }) => {
    if (!firebaseUser || !data.shift.employerUid) return;

    const appId = `app_${Date.now()}`;
    const breakdown = computeCommissionBreakdown(data.shift.dailyPayUgx, commissionPercent);

    try {
      await setDoc(doc(db, 'shiftApplications', appId), {
        shiftId: data.shift.id,
        shiftTitle: data.shift.title,
        employerUid: data.shift.employerUid,
        employerName: data.shift.employer,
        employeeUid: firebaseUser.uid,
        employeeName: data.fullName,
        employeePhone: data.phone,
        employeeLocation: data.location,
        employeeSex: data.sex,
        dailyPayUgx: breakdown.grossPayUgx,
        commissionPercent: breakdown.rate,
        commissionUgx: breakdown.commissionUgx,
        netPayUgx: breakdown.netWorkerPayUgx,
        experienceNote: data.experienceNote || 'National ID verified and ready for shift.',
        hasNationalId: true,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedShiftForApply(null);
      setFeedbackBanner(
        `Application sent to ${data.shift.employer} for "${data.shift.title}". Track it in your Employee Dashboard.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `shiftApplications/${appId}`);
    }
  };

  const handleConfirmHire = async (app: ShiftApplicationRecord) => {
    if (!firebaseUser || !userProfile) return;
    if (userProfile.status === 'suspended') {
      setFeedbackBanner('Your account is suspended.');
      return;
    }

    const bookingId = `book_${Date.now()}`;
    const otpCode = generateSixDigitOtp();
    const rate = commissionPercent;
    const breakdown = computeCommissionBreakdown(app.dailyPayUgx, rate);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'shiftApplications', app.id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });

      const locationVal: ValidLocation = (
        ['Kampala Central', 'Nakawa', 'Ntinda', 'Industrial Area', 'Wakiso', 'Entebbe'].includes(
          app.employeeLocation
        )
          ? app.employeeLocation
          : userProfile.location
      ) as ValidLocation;

      const newBooking: BookingRecord = {
        id: bookingId,
        shiftId: app.shiftId,
        shiftTitle: app.shiftTitle,
        employerUid: firebaseUser.uid,
        employerName: userProfile.companyName || userProfile.fullName,
        employerPhone: userProfile.phoneNumber,
        employeeUid: app.employeeUid,
        employeeName: app.employeeName,
        employeePhone: app.employeePhone,
        location: locationVal,
        employeeSex: app.employeeSex,
        dailyPayUgx: breakdown.netWorkerPayUgx,
        workerPayUgx: breakdown.netWorkerPayUgx,
        commissionPercent: breakdown.rate,
        commissionUgx: breakdown.commissionUgx,
        totalEmployerPayUgx: breakdown.totalEmployerPayUgx,
        otpCode,
        otpVerified: false,
        expressFiveMin: Boolean(userProfile.isPremium),
        taskSummary: `Shift application accepted for ${app.shiftTitle}`,
        status: 'pending_otp',
      };

      batch.set(doc(db, 'bookings', bookingId), {
        shiftId: newBooking.shiftId,
        shiftTitle: newBooking.shiftTitle,
        employerUid: newBooking.employerUid,
        employerName: newBooking.employerName,
        employerPhone: newBooking.employerPhone,
        employeeUid: newBooking.employeeUid,
        employeeName: newBooking.employeeName,
        employeePhone: newBooking.employeePhone,
        location: newBooking.location,
        employeeSex: newBooking.employeeSex,
        dailyPayUgx: newBooking.dailyPayUgx,
        workerPayUgx: newBooking.workerPayUgx,
        commissionPercent: newBooking.commissionPercent,
        commissionUgx: newBooking.commissionUgx,
        totalEmployerPayUgx: newBooking.totalEmployerPayUgx,
        otpCode: newBooking.otpCode,
        otpVerified: false,
        expressFiveMin: newBooking.expressFiveMin,
        taskSummary: newBooking.taskSummary,
        status: 'pending_otp',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setSelectedAppForHireConfirm(null);
      setSelectedBookingForEscrow(newBooking);
      setFeedbackBanner(
        `Hired ${app.employeeName}! Please submit the full Mobile Money escrow payment (UGX ${breakdown.totalEmployerPayUgx.toLocaleString('en-US')}) so Admin can hold it safely.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
    }
  };

  const handleDeclineApplication = async (appId: string) => {
    try {
      await updateDoc(doc(db, 'shiftApplications', appId), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `shiftApplications/${appId}`);
    }
  };

  const handleVerifyBookingOtp = async (
    booking: BookingRecord,
    enteredOtp: string
  ): Promise<boolean> => {
    if (!firebaseUser) return false;
    if (enteredOtp.trim() !== booking.otpCode) {
      return false;
    }

    const notifId = `notif_hire_${Date.now()}`;
    const workerPay =
      booking.workerPayUgx ?? Math.max(0, booking.totalEmployerPayUgx - booking.commissionUgx);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', booking.id), {
        status: 'hired_verified',
        otpVerified: true,
        hiredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'worker_hired',
        title: `${booking.employeeName} OTP verified by ${booking.employerName}`,
        message: `OTP verified for "${booking.shiftTitle}" in ${booking.location}. Worker Pay: UGX ${workerPay.toLocaleString('en-US')}, Admin Commission: UGX ${booking.commissionUgx.toLocaleString('en-US')}.`,
        bookingId: booking.id,
        actorUid: firebaseUser.uid,
        amountUgx: booking.totalEmployerPayUgx,
        commissionUgx: booking.commissionUgx,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setFeedbackBanner(
        `OTP verified! ${booking.employeeName} is confirmed on site, and Admin has been notified.`
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `bookings/${booking.id}`);
      return false;
    }
  };

  const handlePayBookingAndCommission = async (booking: BookingRecord) => {
    if (!firebaseUser) return;
    const commissionId = `comm_${Date.now()}`;
    const notifId = `notif_paid_${Date.now()}`;
    const workerPay =
      booking.workerPayUgx ?? Math.max(0, booking.totalEmployerPayUgx - booking.commissionUgx);
    const rate = booking.commissionPercent ?? commissionPercent;

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', booking.id), {
        status: 'paid',
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'commissions', commissionId), {
        bookingId: booking.id,
        employerUid: booking.employerUid,
        employerName: booking.employerName,
        employeeUid: booking.employeeUid,
        employeeName: booking.employeeName,
        shiftTitle: booking.shiftTitle,
        wageUgx: workerPay,
        grossPayUgx: booking.totalEmployerPayUgx,
        commissionPercent: rate,
        commissionUgx: booking.commissionUgx,
        status: 'collected',
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'worker_paid_commission',
        title: `Payout & Commission Settled: ${booking.employeeName}`,
        message: `${booking.employerName} paid UGX ${booking.totalEmployerPayUgx.toLocaleString('en-US')} total (Worker Pay: UGX ${workerPay.toLocaleString('en-US')}, Admin Commission ${rate}%: UGX ${booking.commissionUgx.toLocaleString('en-US')}).`,
        bookingId: booking.id,
        actorUid: firebaseUser.uid,
        amountUgx: booking.totalEmployerPayUgx,
        commissionUgx: booking.commissionUgx,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setFeedbackBanner(
        `Settled UGX ${booking.totalEmployerPayUgx.toLocaleString('en-US')} total (Worker Pay UGX ${workerPay.toLocaleString('en-US')} + ${rate}% Admin Commission UGX ${booking.commissionUgx.toLocaleString('en-US')}).`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `bookings/${booking.id}`);
    }
  };

  const handleSubmitEscrowProof = async (data: {
    booking: BookingRecord;
    payment_method: MobileMoneyNetwork;
    payer_phone: string;
    employer_momo_id: string;
    screenshot_url: string;
  }): Promise<boolean> => {
    if (!firebaseUser || !userProfile || userProfile.role === 'admin') return false;
    if (userProfile.status === 'suspended') {
      setFeedbackBanner('Your account is suspended. Contact platform support.');
      return false;
    }

    setEscrowSubmitting(true);
    const jpId = `jp_${Date.now()}`;
    const notifId = `notif_escrow_${Date.now()}`;
    const rate = data.booking.commissionPercent ?? commissionPercent;
    const safeEmployerName = (data.booking.employerName || userProfile.companyName || userProfile.fullName)
      .trim()
      .slice(0, 120);
    const safeEmployerPhone = (data.booking.employerPhone || userProfile.phoneNumber || '').trim();
    const safeWorkerName = data.booking.employeeName.trim().slice(0, 100);
    const safeWorkerPhone = (data.booking.employeePhone || '').trim();
    const safeJobTitle = data.booking.shiftTitle.trim().slice(0, 120);

    try {
      const batch = writeBatch(db);
      const payload: Record<string, unknown> = {
        id: jpId,
        job_id: data.booking.shiftId,
        booking_id: data.booking.id,
        employer_id: firebaseUser.uid,
        worker_id: data.booking.employeeUid,
        total_amount: data.booking.totalEmployerPayUgx,
        commission_percent: rate,
        commission_amount: 0,
        worker_amount: 0,
        payment_method: data.payment_method,
        payer_phone: data.payer_phone.slice(0, 20),
        employer_momo_id: data.employer_momo_id.slice(0, 80),
        screenshot_url: data.screenshot_url,
        worker_payout_status: 'not_ready',
        status: 'pending_admin_approval',
        created_at: serverTimestamp(),
      };
      if (safeJobTitle.length >= 2) payload.job_title = safeJobTitle;
      if (safeEmployerName.length >= 2) payload.employer_name = safeEmployerName;
      if (safeEmployerPhone.length >= 9 && safeEmployerPhone.length <= 20) {
        payload.employer_phone = safeEmployerPhone;
      }
      if (safeWorkerName.length >= 2) payload.worker_name = safeWorkerName;
      if (safeWorkerPhone.length >= 9 && safeWorkerPhone.length <= 20) {
        payload.worker_phone = safeWorkerPhone;
      }

      batch.set(doc(db, 'job_payments', jpId), payload);

      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'escrow_payment_submitted',
        title: `Escrow Deposit: ${safeEmployerName} (${data.payment_method})`.slice(0, 120),
        message: `${safeEmployerName} paid full escrow UGX ${data.booking.totalEmployerPayUgx.toLocaleString('en-US')} via ${data.payment_method} (Ref: ${data.employer_momo_id}) for "${safeJobTitle}" (${safeWorkerName}). Confirm receipt to hold funds.`.slice(
          0,
          350
        ),
        bookingId: data.booking.id,
        actorUid: firebaseUser.uid,
        amountUgx: data.booking.totalEmployerPayUgx,
        commissionUgx: 0,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setSelectedBookingForEscrow(null);
      setFeedbackBanner(
        `Escrow payment proof submitted (${data.employer_momo_id}). Admin will confirm and hold the payment safely.`
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `job_payments/${jpId}`);
      return false;
    } finally {
      setEscrowSubmitting(false);
    }
  };

  const handleApproveJobPayment = async (jp: JobPayment) => {
    if (!isAdmin || !firebaseUser || jp.status !== 'pending_admin_approval') return;
    try {
      await updateDoc(doc(db, 'job_payments', jp.id), {
        status: 'payment_held',
        worker_payout_status: 'awaiting_job_done',
        approved_at: serverTimestamp(),
        reviewed_by: firebaseUser.uid,
      });
      setFeedbackBanner(
        `Approved & held UGX ${jp.total_amount.toLocaleString('en-US')} for "${jp.job_title || jp.job_id}" (${jp.worker_name || 'Worker'} can now work and mark Job Done).`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `job_payments/${jp.id}`);
    }
  };

  const handleRejectJobPayment = async (jp: JobPayment) => {
    if (!isAdmin || !firebaseUser || jp.status !== 'pending_admin_approval') return;
    try {
      await updateDoc(doc(db, 'job_payments', jp.id), {
        status: 'rejected',
        rejection_reason: 'Payment not confirmed, contact support',
        reviewed_by: firebaseUser.uid,
      });
      setFeedbackBanner(
        `Rejected escrow proof (${jp.employer_momo_id}) for ${jp.employer_name || jp.payer_phone}. Payment was not held.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `job_payments/${jp.id}`);
    }
  };

  const handleWorkerMarkJobDone = async (jp: JobPayment) => {
    if (!firebaseUser || !userProfile) return;
    if (userProfile.status === 'suspended') {
      setFeedbackBanner('Your account is suspended.');
      return;
    }
    if (jp.status !== 'payment_held' || jp.worker_id !== firebaseUser.uid) return;

    const notifId = `notif_jdone_${Date.now()}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'job_payments', jp.id), {
        status: 'worker_marked_done',
        worker_payout_status: 'awaiting_employer_confirm',
        worker_done_at: serverTimestamp(),
      });
      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'escrow_job_done',
        title: `Job Marked Done: ${jp.worker_name || userProfile.fullName}`.slice(0, 120),
        message: `${jp.worker_name || userProfile.fullName} marked "${jp.job_title || jp.job_id}" as Job Done. Waiting for ${jp.employer_name || 'Employer'} to click Confirm Job Done.`.slice(
          0,
          350
        ),
        bookingId: jp.booking_id,
        actorUid: firebaseUser.uid,
        amountUgx: jp.total_amount,
        commissionUgx: 0,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setFeedbackBanner(
        `Marked "${jp.job_title || 'Shift'}" as Job Done! Waiting for the Employer to click "Confirm Job Done".`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `job_payments/${jp.id}`);
    }
  };

  const handleEmployerConfirmJobDone = async (jp: JobPayment) => {
    if (!firebaseUser || !userProfile) return;
    if (userProfile.status === 'suspended') {
      setFeedbackBanner('Your account is suspended.');
      return;
    }
    if (jp.status !== 'worker_marked_done' || jp.employer_id !== firebaseUser.uid) return;

    const rate = jp.commission_percent;
    const commissionAmount = Math.round((jp.total_amount * rate) / 100);
    const workerAmount = Math.max(0, jp.total_amount - commissionAmount);
    const notifId = `notif_econf_${Date.now()}`;

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'job_payments', jp.id), {
        status: 'employer_confirmed',
        worker_payout_status: 'ready_for_payout',
        commission_amount: commissionAmount,
        worker_amount: workerAmount,
        employer_confirmed_at: serverTimestamp(),
      });
      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'escrow_confirmed',
        title: `Ready for Worker Payout: ${jp.worker_name || 'Worker'}`.slice(0, 120),
        message: `${jp.employer_name || userProfile.fullName} confirmed Job Done for "${jp.job_title || jp.job_id}". Commission (${rate}%): UGX ${commissionAmount.toLocaleString('en-US')}. Send Worker Pay: UGX ${workerAmount.toLocaleString('en-US')} to ${jp.worker_phone || 'worker phone'}.`.slice(
          0,
          350
        ),
        bookingId: jp.booking_id,
        actorUid: firebaseUser.uid,
        amountUgx: jp.total_amount,
        commissionUgx: commissionAmount,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setFeedbackBanner(
        `Job confirmed! Kibaruwa Commission (${rate}%): UGX ${commissionAmount.toLocaleString('en-US')}, Worker Pay: UGX ${workerAmount.toLocaleString('en-US')}. Admin will now send Mobile Money to the worker.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `job_payments/${jp.id}`);
    }
  };

  const handleAdminPayWorkerEscrow = async (jp: JobPayment, payoutMomoRef?: string) => {
    if (!isAdmin || !firebaseUser || jp.status !== 'employer_confirmed') return;
    const safeRef = (payoutMomoRef ?? '').trim().slice(0, 80);
    const commId = `comm_${Date.now()}`;

    try {
      const bookingRef = doc(db, 'bookings', jp.booking_id);
      const bookingSnap = await getDoc(bookingRef);

      const batch = writeBatch(db);
      const jpUpdate: Record<string, unknown> = {
        status: 'paid_to_worker',
        worker_payout_status: 'paid_to_worker',
        paid_to_worker_at: serverTimestamp(),
        reviewed_by: firebaseUser.uid,
      };
      if (safeRef) {
        jpUpdate.payout_momo_ref = safeRef;
      }
      batch.update(doc(db, 'job_payments', jp.id), jpUpdate);

      if (bookingSnap.exists() && bookingSnap.data().status !== 'paid') {
        const bData = bookingSnap.data();
        batch.update(bookingRef, {
          status: 'paid',
          otpVerified: true,
          hiredAt: bData.hiredAt || serverTimestamp(),
          paidAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'commissions', commId), {
        bookingId: jp.booking_id,
        employerUid: jp.employer_id,
        employerName: (jp.employer_name || 'Employer').slice(0, 120),
        employeeUid: jp.worker_id,
        employeeName: (jp.worker_name || 'Worker').slice(0, 100),
        shiftTitle: (jp.job_title || 'Daily Shift').slice(0, 120),
        grossPayUgx: jp.total_amount,
        wageUgx: jp.worker_amount,
        commissionPercent: jp.commission_percent,
        commissionUgx: jp.commission_amount,
        status: 'collected',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setFeedbackBanner(
        `Paid UGX ${jp.worker_amount.toLocaleString('en-US')} to ${jp.worker_name || 'Worker'} and recorded UGX ${jp.commission_amount.toLocaleString('en-US')} (${jp.commission_percent}%) commission.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `job_payments/${jp.id}`);
    }
  };

  const handleSubmitMobileMoneyPayment = async (data: {
    plan: string;
    amount: number;
    payment_method: MobileMoneyNetwork;
    payer_phone: string;
    momo_transaction_id: string;
    screenshot_url: string;
  }): Promise<boolean> => {
    if (!firebaseUser || !userProfile || userProfile.role === 'admin') return false;
    if (userProfile.status === 'suspended') {
      setFeedbackBanner('Your account is suspended. Contact platform support.');
      return false;
    }

    setPremiumSubmitting(true);
    const txId = `tx_${Date.now()}`;
    const notifId = `notif_prem_${Date.now()}`;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        user_id: firebaseUser.uid,
        user_name: userProfile.fullName.slice(0, 100),
        user_role: userProfile.role,
        plan: data.plan.slice(0, 100),
        amount: data.amount,
        payment_method: data.payment_method,
        payer_phone: data.payer_phone,
        momo_transaction_id: data.momo_transaction_id,
        screenshot_url: data.screenshot_url,
        status: 'pending',
        created_at: serverTimestamp(),
      });

      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'premium_upgrade',
        title: `Mobile Money Claim: ${userProfile.fullName} (${data.payment_method})`.slice(0, 120),
        message: `${userProfile.fullName} submitted ${data.payment_method} payment proof (UGX ${data.amount.toLocaleString('en-US')}, Ref: ${data.momo_transaction_id}, Phone: ${data.payer_phone}) for "${data.plan}". Awaiting Admin approval.`.slice(0, 350),
        bookingId: txId,
        actorUid: firebaseUser.uid,
        amountUgx: data.amount,
        commissionUgx: 0,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setIsPremiumModalOpen(false);
      setFeedbackBanner(
        'Mobile Money proof submitted (Pending). Admin will confirm your payment before activating Premium.'
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
      return false;
    } finally {
      setPremiumSubmitting(false);
    }
  };

  const handleApproveTransaction = async (tx: MobileMoneyTransaction) => {
    if (!isAdmin || !firebaseUser || tx.status !== 'pending') return;
    try {
      const [wSnap, eSnap] = await Promise.all([
        getDoc(doc(db, 'workerProfiles', tx.user_id)),
        getDoc(doc(db, 'employerProfiles', tx.user_id)),
      ]);

      const batch = writeBatch(db);
      batch.update(doc(db, 'transactions', tx.id), {
        status: 'approved',
        reviewed_at: serverTimestamp(),
        reviewed_by: firebaseUser.uid,
      });

      batch.update(doc(db, 'users', tx.user_id), {
        isPremium: true,
        premiumPlan: tx.plan.slice(0, 80),
        updatedAt: serverTimestamp(),
      });

      if (wSnap.exists()) {
        batch.update(doc(db, 'workerProfiles', tx.user_id), {
          isPremium: true,
          updatedAt: serverTimestamp(),
        });
      }
      if (eSnap.exists()) {
        batch.update(doc(db, 'employerProfiles', tx.user_id), {
          isPremium: true,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setFeedbackBanner(
        `Approved ${tx.payment_method} payment (${tx.momo_transaction_id}) and activated Premium for ${tx.user_name || tx.payer_phone}.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.id}`);
    }
  };

  const handleRejectTransaction = async (tx: MobileMoneyTransaction) => {
    if (!isAdmin || !firebaseUser || tx.status !== 'pending') return;
    try {
      await updateDoc(doc(db, 'transactions', tx.id), {
        status: 'rejected',
        rejection_reason: 'Payment not confirmed, contact support',
        reviewed_at: serverTimestamp(),
        reviewed_by: firebaseUser.uid,
      });
      setFeedbackBanner(
        `Rejected Mobile Money claim (${tx.momo_transaction_id}) for ${tx.user_name || tx.payer_phone}. Premium was not activated.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.id}`);
    }
  };

  const handleSubmitReview = async (data: {
    target: ProfilePageTarget;
    rating: number;
    comment: string;
    shiftTitle?: string;
  }) => {
    if (!firebaseUser || !userProfile) return;
    const reviewId = `rev_${Date.now()}`;
    const notifId = `notif_rev_${Date.now()}`;
    const reviewerDisplayName =
      userProfile.role === 'employer'
        ? userProfile.companyName || userProfile.fullName
        : userProfile.fullName;

    try {
      const batch = writeBatch(db);
      const reviewPayload: Record<string, unknown> = {
        targetUid: data.target.uid,
        targetName: data.target.name,
        targetRole: data.target.role,
        reviewerUid: firebaseUser.uid,
        reviewerName: reviewerDisplayName,
        reviewerRole: userProfile.role,
        rating: data.rating,
        comment: data.comment,
        createdAt: serverTimestamp(),
      };
      if (data.shiftTitle) {
        reviewPayload.shiftTitle = data.shiftTitle;
      }

      batch.set(doc(db, 'reviews', reviewId), reviewPayload);

      batch.set(doc(db, 'adminNotifications', notifId), {
        type: 'review_posted',
        title: `${reviewerDisplayName} reviewed ${data.target.name}`,
        message: `${data.rating}/5 star review on ${data.target.role} profile: "${data.comment}"`,
        bookingId: reviewId,
        actorUid: firebaseUser.uid,
        amountUgx: 0,
        commissionUgx: 0,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setFeedbackBanner(`Review posted on ${data.target.name}'s profile page.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'adminNotifications', notifId), {
        isRead: true,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `adminNotifications/${notifId}`);
    }
  };

  const handleMarkAllAdminRead = async () => {
    const unread = adminNotifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'adminNotifications', n.id), { isRead: true });
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'adminNotifications');
    }
  };

  const handleAdminCloseShift = async (shiftId: string) => {
    try {
      await updateDoc(doc(db, 'shifts', shiftId), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
      setFeedbackBanner('Shift closed by Admin.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `shifts/${shiftId}`);
    }
  };

  const handleAdminDeleteShift = async (shiftId: string) => {
    try {
      await deleteDoc(doc(db, 'shifts', shiftId));
      setFeedbackBanner('Shift permanently deleted by Admin.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `shifts/${shiftId}`);
    }
  };

  const handleAdminChangeUserRole = async (uid: string, nextRole: 'employee' | 'employer') => {
    if (!isAdmin) return;
    try {
      const targetUser = adminUsers.find((u) => u.uid === uid);
      if (!targetUser || targetUser.email === ADMIN_BOOTSTRAP_EMAIL || targetUser.role === 'admin') {
        return;
      }
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });

      if (nextRole === 'employer') {
        batch.set(
          doc(db, 'employerProfiles', uid),
          {
            uid,
            companyName: targetUser.companyName || targetUser.fullName,
            contactPerson: targetUser.fullName,
            location: targetUser.location,
            sex: targetUser.sex,
            isPremium: Boolean(targetUser.isPremium),
            bio: targetUser.businessBio || `Verified local employer in ${targetUser.location}.`,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        batch.set(
          doc(db, 'workerProfiles', uid),
          {
            uid,
            fullName: targetUser.fullName,
            location: targetUser.location,
            sex: targetUser.sex,
            primaryTrade: targetUser.primaryTrade || 'Warehouse & Logistics',
            skillsLine: targetUser.skillsLine || 'Ready for daily shifts',
            expectedDailyUgx: targetUser.expectedDailyUgx || 35000,
            shiftsCompleted: 0,
            onTimeRate: 100,
            availableStatus: 'Ready Today',
            isPremium: Boolean(targetUser.isPremium),
            bio: `Verified daily worker based in ${targetUser.location}.`,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await batch.commit();
      setFeedbackBanner(`Updated ${targetUser.fullName}'s role to ${nextRole}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleAdminToggleSuspendUser = async (targetUser: UserProfile) => {
    if (!isAdmin || targetUser.role === 'admin' || targetUser.email === ADMIN_BOOTSTRAP_EMAIL) {
      return;
    }
    const nextStatus = targetUser.status === 'suspended' ? 'active' : 'suspended';
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setFeedbackBanner(
        `${targetUser.fullName} has been ${nextStatus === 'suspended' ? 'suspended' : 'reactivated'}.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleAdminDeleteUser = async (targetUser: UserProfile) => {
    if (!isAdmin || targetUser.role === 'admin' || targetUser.email === ADMIN_BOOTSTRAP_EMAIL) {
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', targetUser.uid));
      batch.delete(doc(db, 'workerProfiles', targetUser.uid));
      batch.delete(doc(db, 'employerProfiles', targetUser.uid));
      await batch.commit();
      setFeedbackBanner(`User account ${targetUser.fullName} deleted.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${targetUser.uid}`);
    }
  };

  const handleUpdateCommissionPercent = async (newRate: number) => {
    if (!isAdmin || !firebaseUser) return;
    try {
      await setDoc(doc(db, 'platformSettings', 'commission'), {
        commissionPercent: newRate,
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      setCommissionPercent(newRate);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'platformSettings/commission');
    }
  };

  // STANDALONE OWNER ADMIN PORTAL ROUTE (#/admin)
  if (isAdminRoute) {
    return (
      <>
        <AdminPortal
          firebaseUser={firebaseUser}
          userProfile={userProfile}
          isAdmin={isAdmin}
          adminSessionToken={adminSessionToken}
          initialAuthView={adminAuthRoute.view}
          resetToken={adminAuthRoute.resetToken}
          commissionPercent={commissionPercent}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          authError={authError}
          authSubmitting={authSubmitting}
          shifts={liveShifts}
          applications={adminAllApplications}
          bookings={adminAllBookings}
          commissions={adminCommissions}
          premiumTxs={adminPremiumTxs}
          transactions={adminAllTransactions}
          jobPayments={adminAllJobPayments}
          notifications={adminNotifications}
          users={adminUsers}
          reviews={reviews}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onExitAdminPortal={exitAdminPortal}
          onAdminLoginSuccess={setAdminSessionToken}
          onClearAdminSession={() => setAdminSessionToken(null)}
          onNavigateAdminView={navigateAdminAuthView}
          onEditAdminBio={() => openAuthFor('admin')}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllAdminRead}
          onCloseShift={handleAdminCloseShift}
          onDeleteShift={handleAdminDeleteShift}
          onChangeUserRole={handleAdminChangeUserRole}
          onToggleSuspendUser={handleAdminToggleSuspendUser}
          onDeleteUser={handleAdminDeleteUser}
          onUpdateCommissionPercent={handleUpdateCommissionPercent}
          onApproveTransaction={handleApproveTransaction}
          onRejectTransaction={handleRejectTransaction}
          onApproveJobPayment={handleApproveJobPayment}
          onRejectJobPayment={handleRejectJobPayment}
          onPayWorkerEscrow={handleAdminPayWorkerEscrow}
          onOpenReceipt={(booking) => setSelectedReceiptBooking(booking)}
          feedbackBanner={feedbackBanner}
          onDismissFeedback={() => setFeedbackBanner(null)}
        />
        <AuthAndOnboardingModal
          isOpen={isAuthModalOpen}
          firebaseUser={firebaseUser}
          existingProfile={userProfile}
          initialRoleTab="admin"
          authError={authError}
          isSubmitting={authSubmitting}
          onClose={() => setIsAuthModalOpen(false)}
          onGoogleSignIn={handleGoogleSignIn}
          onSaveProfile={handleSaveProfile}
        />
        <PaymentReceiptModal
          booking={selectedReceiptBooking}
          jobPayment={
            selectedReceiptBooking
              ? findJobPaymentForBooking(selectedReceiptBooking.id, adminAllJobPayments)
              : null
          }
          viewerRole="admin"
          defaultCommissionPercent={commissionPercent}
          onClose={() => setSelectedReceiptBooking(null)}
        />
      </>
    );
  }

  const openShiftsCount = combinedShifts.reduce((sum, shift) => sum + shift.slotsOpen, 0);
  const unreadAdminCount = adminNotifications.filter((n) => !n.isRead).length;

  // FIRST SIGN-UP WELCOME SCREEN
  if (pendingWelcomeRole) {
    return (
      <WelcomeScreen
        role={pendingWelcomeRole}
        fullName={userProfile?.fullName}
        onContinue={handleDismissWelcome}
      />
    );
  }

  // STANDALONE EMPLOYEE & EMPLOYER PORTAL ROUTE (#/portal)
  if (isMemberPortalRoute) {
    return (
      <>
        <MemberPortal
          firebaseUser={firebaseUser}
          userProfile={userProfile}
          isAdmin={isAdmin}
          commissionPercent={commissionPercent}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          existingWorkerBio={myWorkerMeta.bio}
          existingWorkerStatus={myWorkerMeta.availableStatus}
          initialRoleTab={memberPortalRoleTab}
          initialSection={memberPortalSection}
          authError={authError}
          isSubmitting={authSubmitting}
          myPostedShifts={myPostedShifts}
          myApplications={allMyApplications}
          myBookings={allMyBookings}
          jobPayments={allMyJobPayments}
          userTransactions={userTransactions}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onSaveProfile={handleSaveProfile}
          onExitPortal={exitMemberPortal}
          onOpenAdminPortal={navigateToAdminPortal}
          onOpenPostModal={handleOpenPostShift}
          onOpenPremiumModal={() => setIsPremiumModalOpen(true)}
          onOpenProfilePage={(target) => setSelectedProfileTarget(target)}
          onRequestHireConfirm={(app) => setSelectedAppForHireConfirm(app)}
          onDeclineApplication={handleDeclineApplication}
          onVerifyBookingOtp={handleVerifyBookingOtp}
          onPayBookingAndCommission={handlePayBookingAndCommission}
          onOpenEscrowModal={(booking) => setSelectedBookingForEscrow(booking)}
          onWorkerMarkJobDone={handleWorkerMarkJobDone}
          onEmployerConfirmJobDone={handleEmployerConfirmJobDone}
          onOpenReceipt={(booking) => setSelectedReceiptBooking(booking)}
          feedbackBanner={feedbackBanner}
          onDismissFeedback={() => setFeedbackBanner(null)}
        />

        <PremiumUpgradeModal
          isOpen={isPremiumModalOpen}
          userProfile={userProfile}
          userTransactions={userTransactions}
          isSubmitting={premiumSubmitting}
          onClose={() => setIsPremiumModalOpen(false)}
          onSubmitPaymentProof={handleSubmitMobileMoneyPayment}
        />

        <EscrowPaymentModal
          booking={selectedBookingForEscrow}
          existingPayment={
            selectedBookingForEscrow
              ? findJobPaymentForBooking(selectedBookingForEscrow.id, employerJobPayments)
              : null
          }
          userProfile={userProfile}
          commissionPercent={commissionPercent}
          isSubmitting={escrowSubmitting}
          onClose={() => setSelectedBookingForEscrow(null)}
          onSubmitEscrowProof={handleSubmitEscrowProof}
        />

        <ProfileReviewModal
          target={selectedProfileTarget}
          reviews={reviews}
          currentUser={userProfile}
          onClose={() => setSelectedProfileTarget(null)}
          onRequireAuth={(roleTab) => {
            setSelectedProfileTarget(null);
            navigateToMemberPortal(roleTab, 'signin');
          }}
          onSubmitReview={handleSubmitReview}
        />

        <PostShiftModal
          isOpen={isPostModalOpen}
          userProfile={userProfile}
          commissionPercent={commissionPercent}
          onClose={() => setIsPostModalOpen(false)}
          onOpenPremiumModal={() => setIsPremiumModalOpen(true)}
          onCreateShift={handleCreateShift}
        />

        <HireConfirmModal
          application={selectedAppForHireConfirm}
          commissionPercent={commissionPercent}
          onClose={() => setSelectedAppForHireConfirm(null)}
          onConfirmHire={handleConfirmHire}
        />

        <PaymentReceiptModal
          booking={selectedReceiptBooking}
          jobPayment={
            selectedReceiptBooking
              ? findJobPaymentForBooking(selectedReceiptBooking.id, allMyJobPayments)
              : null
          }
          viewerRole={userProfile?.role === 'employer' ? 'employer' : 'employee'}
          defaultCommissionPercent={commissionPercent}
          onClose={() => setSelectedReceiptBooking(null)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111827]">
      <Navbar
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        userProfile={userProfile}
        unreadAdminCount={unreadAdminCount}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenAuthModal={() => navigateToMemberPortal('employee', 'signin')}
        onOpenMemberPortal={handleJumpToPortal}
        onOpenPostModal={handleOpenPostShift}
        onJumpToBoard={handleJumpToBoard}
        onJumpToPortal={handleJumpToPortal}
        onOpenAdminPortal={navigateToAdminPortal}
      />

      <main>
        <HeroSection
          userRole={userProfile?.role ?? null}
          isAdmin={isAdmin}
          commissionPercent={commissionPercent}
          audienceMode={audienceMode}
          onSelectMode={setAudienceMode}
          onJumpToBoard={handleJumpToBoard}
          onOpenPostModal={handleOpenPostShift}
          onOpenDashboard={handleJumpToPortal}
          onOpenAdminPortal={navigateToAdminPortal}
          openShiftsCount={openShiftsCount}
        />

        <RoleWorkspace
          firebaseUser={firebaseUser}
          userProfile={userProfile}
          isAdmin={isAdmin}
          commissionPercent={commissionPercent}
          myPostedShifts={myPostedShifts}
          myApplications={allMyApplications}
          myBookings={allMyBookings}
          jobPayments={allMyJobPayments}
          userTransactions={userTransactions}
          onOpenAuth={(roleTab) => openAuthFor(roleTab ?? 'employee')}
          onSignOut={handleSignOut}
          onOpenPostModal={handleOpenPostShift}
          onOpenPremiumModal={() => setIsPremiumModalOpen(true)}
          onOpenAdminPortal={navigateToAdminPortal}
          onOpenProfilePage={(target) => setSelectedProfileTarget(target)}
          onRequestHireConfirm={(app) => setSelectedAppForHireConfirm(app)}
          onDeclineApplication={handleDeclineApplication}
          onVerifyBookingOtp={handleVerifyBookingOtp}
          onPayBookingAndCommission={handlePayBookingAndCommission}
          onOpenEscrowModal={(booking) => setSelectedBookingForEscrow(booking)}
          onWorkerMarkJobDone={handleWorkerMarkJobDone}
          onEmployerConfirmJobDone={handleEmployerConfirmJobDone}
          onOpenReceipt={(booking) => setSelectedReceiptBooking(booking)}
        />

        <MarketplaceBoard
          userRole={userProfile?.role ?? null}
          commissionPercent={commissionPercent}
          shifts={combinedShifts}
          reviews={reviews}
          appliedShiftIds={appliedShiftIds}
          onViewShiftDetails={(shift) => setSelectedShiftForDetails(shift)}
          onApplyShift={handleOpenApplyShift}
          onOpenProfilePage={(target) => setSelectedProfileTarget(target)}
          onOpenPostModal={handleOpenPostShift}
          onRefreshShifts={handleRefreshShifts}
          isRefreshingShifts={isRefreshingShifts}
          feedbackBanner={feedbackBanner}
          onDismissFeedback={() => setFeedbackBanner(null)}
        />

        <HowItWorksSection
          userRole={userProfile?.role ?? null}
          onJumpToBoard={handleJumpToBoard}
          onOpenPostModal={handleOpenPostShift}
        />

        <TrustAndProofSection
          userRole={userProfile?.role ?? null}
          commissionPercent={commissionPercent}
          onJumpToBoard={handleJumpToBoard}
          onOpenPostModal={handleOpenPostShift}
        />
      </main>

      <Footer
        userRole={userProfile?.role ?? null}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        commissionPercent={commissionPercent}
        onJumpToBoard={handleJumpToBoard}
        onOpenPostModal={handleOpenPostShift}
        onOpenAdminPortal={navigateToAdminPortal}
      />

      <AuthAndOnboardingModal
        isOpen={isAuthModalOpen}
        firebaseUser={firebaseUser}
        existingProfile={userProfile}
        existingWorkerBio={myWorkerMeta.bio}
        existingWorkerStatus={myWorkerMeta.availableStatus}
        initialRoleTab={authRoleTab}
        authError={authError}
        isSubmitting={authSubmitting}
        onClose={() => setIsAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onSaveProfile={handleSaveProfile}
      />

      <PremiumUpgradeModal
        isOpen={isPremiumModalOpen}
        userProfile={userProfile}
        userTransactions={userTransactions}
        isSubmitting={premiumSubmitting}
        onClose={() => setIsPremiumModalOpen(false)}
        onSubmitPaymentProof={handleSubmitMobileMoneyPayment}
      />

      <EscrowPaymentModal
        booking={selectedBookingForEscrow}
        existingPayment={
          selectedBookingForEscrow
            ? findJobPaymentForBooking(selectedBookingForEscrow.id, employerJobPayments)
            : null
        }
        userProfile={userProfile}
        commissionPercent={commissionPercent}
        isSubmitting={escrowSubmitting}
        onClose={() => setSelectedBookingForEscrow(null)}
        onSubmitEscrowProof={handleSubmitEscrowProof}
      />

      <ProfileReviewModal
        target={selectedProfileTarget}
        reviews={reviews}
        currentUser={userProfile}
        onClose={() => setSelectedProfileTarget(null)}
        onRequireAuth={(roleTab) => {
          setSelectedProfileTarget(null);
          openAuthFor(roleTab);
        }}
        onSubmitReview={handleSubmitReview}
      />

      <ShiftDetailsModal
        shift={selectedShiftForDetails}
        commissionPercent={commissionPercent}
        isApplied={
          selectedShiftForDetails ? appliedShiftIds.includes(selectedShiftForDetails.id) : false
        }
        canApply={userProfile?.role !== 'employer'}
        onClose={() => setSelectedShiftForDetails(null)}
        onOpenEmployerProfile={(shift) =>
          setSelectedProfileTarget({
            uid: shift.employerUid || `emp_${shift.id}`,
            role: 'employer',
            name: shift.employer,
            subtitle: `Shift Host · ${shift.category}`,
            location: shift.location,
            bio: `Hiring daily workers in ${shift.location} for ${shift.title}.`,
            isPremium: shift.expressFiveMin,
          })
        }
        onApply={handleOpenApplyShift}
      />

      <ApplyShiftModal
        shift={selectedShiftForApply}
        userProfile={userProfile}
        commissionPercent={commissionPercent}
        onClose={() => setSelectedShiftForApply(null)}
        onSubmitApplication={handleSubmitApplication}
      />

      <PostShiftModal
        isOpen={isPostModalOpen}
        userProfile={userProfile}
        commissionPercent={commissionPercent}
        onClose={() => setIsPostModalOpen(false)}
        onOpenPremiumModal={() => setIsPremiumModalOpen(true)}
        onCreateShift={handleCreateShift}
      />

      <HireConfirmModal
        application={selectedAppForHireConfirm}
        commissionPercent={commissionPercent}
        onClose={() => setSelectedAppForHireConfirm(null)}
        onConfirmHire={handleConfirmHire}
      />

      <PaymentReceiptModal
        booking={selectedReceiptBooking}
        jobPayment={
          selectedReceiptBooking
            ? findJobPaymentForBooking(selectedReceiptBooking.id, allMyJobPayments)
            : null
        }
        viewerRole={userProfile?.role === 'employer' ? 'employer' : 'employee'}
        defaultCommissionPercent={commissionPercent}
        onClose={() => setSelectedReceiptBooking(null)}
      />
    </div>
  );
}
