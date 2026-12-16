import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, Star } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export const ReviewsPage: React.FC = () => {
  const { reviews, products, firebaseUser, signInCustomerWithGoogle, settings } = useStudio();

  const [customerName, setCustomerName] = useState(firebaseUser?.displayName || '');
  const [rating, setRating] = useState(5);
  const [productId, setProductId] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const approvedReviews = reviews.filter((r) => r.status === 'approved');

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerName.trim() || comment.trim().length < 5) {
      setErrorMsg('Please enter your name and at least a short review message.');
      return;
    }

    let activeUser = firebaseUser;
    if (!activeUser) {
      try {
        activeUser = await signInCustomerWithGoogle();
      } catch {
        setErrorMsg('Please sign in with Google to submit a verified review (protects against spam).');
        return;
      }
    }

    setSubmitting(true);
    const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const matchedProduct = products.find((p) => p.id === productId);

    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: reviewId,
        userId: activeUser.uid,
        customerName: customerName.trim().slice(0, 100),
        rating,
        comment: comment.trim().slice(0, 1500),
        productId: matchedProduct ? matchedProduct.id : '',
        productName: matchedProduct ? matchedProduct.name : '',
        status: 'pending',
        isFeatured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubmittedSuccess(true);
      setComment('');
      setProductId('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
      } catch {
        setErrorMsg('Could not submit your review right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
          Words from Collectors
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#214B38]">
          Customer Reviews
        </h1>
        <p className="text-sm text-[#4A5D52] max-w-xl mx-auto">
          All submitted reviews are reviewed by {settings.ownerName} before appearing publicly to
          keep feedback authentic and spam-free.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Approved Reviews List */}
        <div className="lg:col-span-7 space-y-4">
          {!settings.showReviewsPublicly ? (
            <div className="bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
              Public review display is currently paused by the studio owner.
            </div>
          ) : approvedReviews.length > 0 ? (
            approvedReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white border border-[#B99A54]/40 rounded-xl p-6 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[#B99A54]">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  {rev.isFeatured && (
                    <span className="text-[11px] font-semibold text-[#743638]">
                      Featured Review
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base text-[#36493E] leading-relaxed">
                  {rev.comment}
                </p>
                <div className="pt-2 border-t border-[#E9E0D0] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#214B38]">{rev.customerName}</span>
                  {rev.productName && <span className="text-[#743638]">{rev.productName}</span>}
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center space-y-2">
              <p className="font-display text-2xl font-bold text-[#214B38]">
                No published reviews yet
              </p>
              <p className="text-sm text-[#4A5D52]">
                Submit your review on the right! Once approved in the owner dashboard, it will
                appear here.
              </p>
            </div>
          )}
        </div>

        {/* Right: Submit Review Form */}
        <div className="lg:col-span-5 bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#214B38]">
            Share Your Experience
          </h2>

          {submittedSuccess ? (
            <div className="p-4 bg-[#F7F2E8] border border-[#B99A54] rounded-xl space-y-2 text-sm text-[#214B38]">
              <p className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#214B38]" />
                Thank you for your review!
              </p>
              <p className="text-xs text-[#4A5D52]">
                Your review has been saved as pending and will appear on the website once approved
                by {settings.ownerName}.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedSuccess(false)}
                className="text-xs font-semibold text-[#743638] hover:underline pt-1"
              >
                Write another review
              </button>
            </div>
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              {errorMsg && (
                <p className="text-xs text-[#743638] bg-[#743638]/10 border border-[#743638]/30 rounded-lg p-2.5">
                  {errorMsg}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                  Star Rating *
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      aria-label={`Rate ${starVal} stars`}
                      className="p-1"
                    >
                      <Star
                        className={`h-6 w-6 transition-colors ${
                          starVal <= rating
                            ? 'text-[#B99A54] fill-current'
                            : 'text-[#E9E0D0]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                  Artwork Purchased (Optional)
                </label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                >
                  <option value="">General Studio Review</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                  Your Review *
                </label>
                <textarea
                  required
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share what you loved about the detailing, colours, or packaging..."
                  className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Submitting...'
                  : firebaseUser
                    ? 'Submit Review'
                    : 'Sign In with Google & Submit Review'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
