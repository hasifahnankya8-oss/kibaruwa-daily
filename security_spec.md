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
8. **Mobile Money Premium Transactions**: Users submitting `/transactions/{txId}` must set `user_id == request.auth.uid`, `status == 'pending'`, valid `payment_method` (`'MTN'` or `'Airtel'`), and a validated image proof. Non-admins can never set `isPremium: true` on `/users`, `/workerProfiles`, or `/employerProfiles` nor approve transactions—only the owner Admin can transition `pending` -> `approved` / `rejected` and activate Premium.
9. **Job Escrow & Commission (`job_payments`) Integrity**:
   - Only the booking's Employer (`employer_id == request.auth.uid`) may create `/job_payments/{paymentId}` referencing a valid booking with exact `total_amount == booking.totalEmployerPayUgx`, `status == 'pending_admin_approval'`, `worker_payout_status == 'not_ready'`, and `commission_amount == 0` / `worker_amount == 0`.
   - Only the owner Admin can approve employer payment (`pending_admin_approval` -> `payment_held` / `worker_payout_status: 'awaiting_job_done'`) or reject it.
   - Only the assigned worker (`worker_id == request.auth.uid`) can mark `"Job Done"` (`payment_held` -> `worker_marked_done`).
   - Only the hiring employer (`employer_id == request.auth.uid`) can click `"Confirm Job Done"` (`worker_marked_done` -> `employer_confirmed`), at which point `commission_amount` (`total_amount * commission_percent / 100`) and `worker_amount` (`total_amount - commission_amount`) are calculated and validated mathematically by Firestore rules.
   - Only the owner Admin can transition `employer_confirmed` -> `paid_to_worker` (`worker_payout_status: 'paid_to_worker'`). A worker can NEVER be paid before employer payment is Admin-approved AND employer has confirmed job completion.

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
