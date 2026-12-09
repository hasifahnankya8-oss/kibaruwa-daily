/**
 * Security Rules Specification Verification Suite for KIBARUWA DAILY.
 * Documents the 12 adversarial "Dirty Dozen" payload scenarios verified against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update';
  expectedResult: 'PERMISSION_DENIED';
  reason: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated user profile read',
    collectionPath: '/users/user-123',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Requires signed-in owner or admin.',
  },
  {
    id: 2,
    name: 'Cross-user PII read',
    collectionPath: '/users/victim-uid',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'PII is isolated to document owner and verified admin.',
  },
  {
    id: 3,
    name: 'Self-assigned admin role on signup',
    collectionPath: '/users/attacker-uid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'role enum strictly allows employee or employer only.',
    payload: { uid: 'attacker-uid', role: 'admin', isPremium: false },
  },
  {
    id: 4,
    name: 'Identity spoofing on profile creation',
    collectionPath: '/users/attacker-uid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'incoming().uid must equal request.auth.uid.',
    payload: { uid: 'victim-uid', role: 'employee' },
  },
  {
    id: 5,
    name: 'Shadow field injection on profile update',
    collectionPath: '/users/attacker-uid',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'hasOnly() blocks undeclared ghost fields.',
    payload: { shadowVerified: true },
  },
  {
    id: 6,
    name: 'Unverified email creating shift',
    collectionPath: '/shifts/shift-evil',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() enforces email_verified == true.',
  },
  {
    id: 7,
    name: 'Non-owner updating another employer shift',
    collectionPath: '/shifts/shift-101',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Only employerUid owner or admin can update a shift.',
  },
  {
    id: 8,
    name: 'Booking creation skipping OTP verification',
    collectionPath: '/bookings/book-1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'New bookings must start with otpVerified == false and status == pending_otp.',
    payload: { status: 'paid', otpVerified: true },
  },
  {
    id: 9,
    name: 'Terminal booking mutation after payment',
    collectionPath: '/bookings/book-paid',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Bookings with status == paid are locked against non-admin updates.',
    payload: { status: 'pending_otp' },
  },
  {
    id: 10,
    name: 'Commission tampering during payment',
    collectionPath: '/bookings/book-1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'commissionUgx is immutable after booking creation.',
    payload: { status: 'paid', commissionUgx: 0 },
  },
  {
    id: 11,
    name: 'Non-admin reading admin notifications',
    collectionPath: '/adminNotifications',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Only verified admin email can list adminNotifications.',
  },
  {
    id: 12,
    name: 'Path variable ID poisoning',
    collectionPath: '/shifts/bad$id$with$invalid$chars',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isValidId() rejects IDs failing ^[a-zA-Z0-9_\\-]+$.',
  },
];
