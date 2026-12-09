# Security Specification — KIBARUWA DAILY

## Data Invariants

1. **Identity & Role Integrity**: A user creating `/users/{userId}` may only set `uid == request.auth.uid`, `role` to `'employee'` or `'employer'` (never `'admin'`, except the single owner email `hasifahnankya8@gmail.com` for their own admin profile), `status: 'active'`, and cannot self-assign `isPremium: true` at registration. Once saved, non-admins cannot change their `role` or `status`. Only the owner Admin can change user roles (between `'employee'` and `'employer'`) or suspend/delete users.
2. **PII & Directory Isolation**: Private phone numbers and email addresses in `/users/{userId}` can only be read by the document owner or the owner Admin. Listing `/users`, `/workerProfiles`, and `/employerProfiles` is strictly restricted to the owner Admin; non-admins can never scrape all users.
3. **Shift Ownership & Employer Isolation**: Only verified active Employers (or Admin) may create shifts in `/shifts/{shiftId}` (`employerUid == request.auth.uid`). Employers cannot list other employers' shifts; only Employees, guests, and Admin can list open shifts, while Employers can list only their own shifts (`employerUid == request.auth.uid`). Only the shift's Employer or Admin may update or delete a shift.
4. **Application Privacy**: A `/shiftApplications/{appId}` record is visible only to the applying employee, the shift's employer, or Admin. Once `status` becomes `'accepted'` or `'rejected'`, non-admins cannot revert it.
5. **Booking OTP & Terminal Payment Lock**:
   - A `/bookings/{bookingId}` can only be created by the booking employer (`employerUid == request.auth.uid`) with `status == 'pending_otp'` and `otpVerified == false`.
   - Transitioning `pending_otp` -> `hired_verified` requires the employer to supply `otpVerified == true` (verified against `otpCode`) and cannot alter `dailyPayUgx`, `workerPayUgx`, or `commissionUgx`.
   - Transitioning `hired_verified` -> `paid` is terminal; once `status == 'paid'`, non-admins cannot mutate the booking again.
6. **Commission & Settings Integrity**: `/commissions/{commissionId}` can only be created by the paying employer with `commissionUgx >= 0` referencing an existing booking owned by that employer, and cannot be deleted or edited by non-admins. `/platformSettings/{settingId}` is publicly readable (`get`) for transparent fee disclosure and writable exclusively by the owner Admin.
7. **Admin Notifications**: Non-admin users may create notifications in `/adminNotifications/{notifId}` with `actorUid == request.auth.uid` and `isRead == false`, but only Admin can read, list, mark as read, or delete notifications.

## The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. Unauthenticated read of `/users/user-123` (missing auth).
2. Non-owner reading `/users/other-user-uid` (PII cross-read).
3. User creating `/users/{uid}` with `role: "admin"` (privilege escalation).
4. User creating `/users/{uid}` with `uid: "victim-uid"` (identity spoofing).
5. User updating `/users/{uid}` with shadow field `extraFlag: true` (shadow field injection).
6. Unverified email user (`email_verified: false`) attempting to create `/shifts/s1` (email spoofing / unverified write).
7. Employee modifying someone else's shift in `/shifts/s1` (unauthorized mutation).
8. Employer creating `/bookings/b1` directly with `status: "paid"` and `otpVerified: true` (state shortcutting).
9. Employer updating `/bookings/b1` when `status` is already `"paid"` (terminal state bypass).
10. Employer tampering with `commissionUgx: 0` during booking payment update (financial tampering).
11. Non-admin reading or listing `/adminNotifications` (admin alert snooping).
12. Path variable poisoning: creating `/shifts/` with a >128-char or special-character document ID.
