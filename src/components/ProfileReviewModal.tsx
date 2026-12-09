import { Star, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { ProfilePageTarget, ProfileReview, UserProfile } from '../types/kibaruwa';

interface ProfileReviewModalProps {
  target: ProfilePageTarget | null;
  reviews: ProfileReview[];
  currentUser: UserProfile | null;
  onClose: () => void;
  onRequireAuth: (roleTab: 'employee' | 'employer') => void;
  onSubmitReview: (data: {
    target: ProfilePageTarget;
    rating: number;
    comment: string;
    shiftTitle?: string;
  }) => Promise<void>;
}

export function ProfileReviewModal({
  target,
  reviews,
  currentUser,
  onClose,
  onRequireAuth,
  onSubmitReview,
}: ProfileReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [shiftTitle, setShiftTitle] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (target) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, onClose]);

  if (!target) return null;

  const targetReviews = reviews.filter((r) => r.targetUid === target.uid);
  const avgRating =
    targetReviews.length > 0
      ? (targetReviews.reduce((sum, r) => sum + r.rating, 0) / targetReviews.length).toFixed(1)
      : null;

  const isOwnProfile = currentUser?.uid === target.uid;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth(target.role === 'employer' ? 'employee' : 'employer');
      return;
    }
    if (comment.trim().length < 3) {
      setError('Please write a brief review (at least 3 characters).');
      return;
    }
    setError('');
    setSubmitting(true);
    await onSubmitReview({
      target,
      rating,
      comment: comment.trim(),
      shiftTitle: shiftTitle.trim() || undefined,
    });
    setSubmitting(false);
    setComment('');
    setShiftTitle('');
    setRating(5);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-page-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Profile Page Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              {target.role === 'employer' ? 'Employer Profile Page' : 'Employee Profile Page'}
              {target.location ? ` · ${target.location}` : ''}
              {target.sex ? ` · ${target.sex}` : ''}
              {target.isPremium ? ' · Priority Verified' : ''}
            </p>
            <h3 id="profile-page-title" className="font-display mt-1 text-2xl font-bold text-slate-900">
              {target.name}
            </h3>
            {target.subtitle && (
              <p className="mt-1 text-sm font-medium text-slate-700">{target.subtitle}</p>
            )}
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-slate-900">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {avgRating ? `${avgRating} / 5.0` : 'No ratings yet'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {targetReviews.length} {targetReviews.length === 1 ? 'review' : 'reviews'}
              </span>
              {target.expectedDailyUgx ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-medium text-emerald-800">
                    UGX {target.expectedDailyUgx.toLocaleString('en-US')} / day
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            aria-label="Close profile page"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* About & Skills */}
        {(target.bio || target.skillsLine) && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
            {target.bio && <p className="text-sm leading-relaxed text-slate-700">{target.bio}</p>}
            {target.skillsLine && (
              <p className="mt-2 text-xs font-medium text-slate-600">{target.skillsLine}</p>
            )}
          </div>
        )}

        {/* Mutual Reviews List */}
        <div className="mt-6">
          <h4 className="font-display text-base font-bold text-slate-900">
            {target.role === 'employer'
              ? 'Reviews From Employees Who Worked Here'
              : 'Reviews From Employers Who Hired This Worker'}
          </h4>

          {targetReviews.length === 0 ? (
            <p className="mt-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-4 text-sm text-slate-600">
              No reviews have been posted on this profile yet. Leave the first verified review
              below.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {targetReviews.map((review) => (
                <li
                  key={review.id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {review.reviewerName}
                      <span className="ml-2 text-xs font-normal capitalize text-slate-500">
                        · {review.reviewerRole}
                      </span>
                    </p>
                    <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-3.5 w-3.5 ${
                            star <= review.rating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {review.shiftTitle && (
                    <p className="mt-1 text-xs text-emerald-800">{review.shiftTitle}</p>
                  )}
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{review.comment}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Write a Review Form */}
        {!isOwnProfile && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <h4 className="font-display text-base font-bold text-slate-900">
              Review {target.name}
            </h4>

            {!currentUser ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
                <p className="text-sm text-slate-600">
                  Sign in as an {target.role === 'employer' ? 'Employee' : 'Employer'} to submit a
                  verified review on this profile.
                </p>
                <button
                  type="button"
                  onClick={() => onRequireAuth(target.role === 'employer' ? 'employee' : 'employer')}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  Sign In to Review
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-3 space-y-3">
                {error && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700">Rating</span>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="rounded p-1 hover:bg-slate-100 cursor-pointer"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= rating
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 min-w-[200px]">
                    <label htmlFor="review-shift" className="block text-xs font-semibold text-slate-700">
                      Shift / Context (optional)
                    </label>
                    <input
                      id="review-shift"
                      type="text"
                      value={shiftTitle}
                      onChange={(e) => setShiftTitle(e.target.value)}
                      placeholder="e.g. Warehouse Offloading Shift"
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="review-comment" className="block text-xs font-semibold text-slate-700">
                    Your Experience
                  </label>
                  <textarea
                    id="review-comment"
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      target.role === 'employer'
                        ? 'Did they pay on time and treat workers fairly?'
                        : 'Did the worker arrive on time and complete the shift reliably?'
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    required
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Posting Review...' : 'Post Review'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
