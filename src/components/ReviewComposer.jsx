import { useMemo, useState } from 'react'
import { Star, X } from 'lucide-react'
import { useShop } from '../store/shop'

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
}

export default function ReviewComposer({
  product = null,
  onSubmitted,
  onCancel,
  title = 'Write a Review',
}) {
  const { products, user, submitReview } = useShop()

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive !== false),
    [products],
  )

  const defaultAddr = useMemo(
    () => user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0] || null,
    [user],
  )

  const [selectedProductId, setSelectedProductId] = useState(
    () => product?.id || activeProducts[0]?.id || '',
  )
  const [rating, setRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [name, setName] = useState(() => user?.name || '')
  const [city, setCity] = useState(() => defaultAddr?.city || '')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const targetProduct =
    product || activeProducts.find((p) => p.id === selectedProductId) || null
  const displayRating = hoverRating || rating

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanName = name.trim()
    const cleanCity = city.trim()
    const cleanComment = comment.trim()

    if (cleanName.length < 2) {
      setError('Please enter your name (at least 2 characters).')
      return
    }
    if (cleanComment.length < 5) {
      setError('Please write a review of at least 5 characters.')
      return
    }

    setSubmitting(true)
    const res = await submitReview({
      productId: targetProduct?.id || null,
      productName: targetProduct?.name || 'HARBAN Grooming',
      name: cleanName,
      city: cleanCity || 'India',
      rating,
      comment: cleanComment,
    })
    setSubmitting(false)

    if (!res?.ok) {
      setError(res?.error || 'Could not submit your review. Please try again.')
      return
    }

    setComment('')
    setRating(5)
    if (onSubmitted) onSubmitted(res.review)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-[#1D5CAD]/20 p-5 sm:p-6 shadow-[0_10px_30px_-20px_rgba(12,27,46,0.25)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display font-extrabold text-[17px] sm:text-[19px] text-[#0C1B2E]">
            {title}
          </h3>
          <p className="text-[12.5px] text-neutral-500 mt-0.5">
            {targetProduct
              ? `Share your experience with ${targetProduct.name}.`
              : 'Share how your HARBAN product performs in daily use.'}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close review form"
            className="grid place-items-center w-9 h-9 rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-[#0C1B2E] transition shrink-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Star rating selector */}
      <div className="mt-4">
        <label className="block text-[11.5px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
          Your Rating
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= displayRating
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  aria-pressed={rating === star}
                  className="grid place-items-center w-10 h-10 rounded-lg hover:bg-amber-50 transition cursor-pointer"
                >
                  <Star
                    size={22}
                    className={filled ? 'text-amber-400' : 'text-neutral-200'}
                    fill="currentColor"
                    strokeWidth={0}
                  />
                </button>
              )
            })}
          </div>
          <span className="text-[13px] font-bold text-[#0C1B2E] tabular-nums">
            {displayRating}/5 · {RATING_LABELS[displayRating]}
          </span>
        </div>
      </div>

      {/* Product selector when triggered outside a specific product page */}
      {!product && activeProducts.length > 0 && (
        <div className="mt-4">
          <label
            htmlFor="review-product-select"
            className="block text-[11.5px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5"
          >
            Product
          </label>
          <select
            id="review-product-select"
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-[#0C1B2E] focus:outline-none focus:border-[#1D5CAD]"
          >
            {activeProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Name + City */}
      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        <div>
          <label
            htmlFor="review-author-name"
            className="block text-[11.5px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5"
          >
            Your Name
          </label>
          <input
            id="review-author-name"
            type="text"
            maxLength={60}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rahul Sharma"
            className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-[13.5px] text-[#0C1B2E] placeholder:text-neutral-400 focus:outline-none focus:border-[#1D5CAD]"
          />
        </div>
        <div>
          <label
            htmlFor="review-author-city"
            className="block text-[11.5px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5"
          >
            City
          </label>
          <input
            id="review-author-city"
            type="text"
            maxLength={50}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Mumbai"
            className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-[13.5px] text-[#0C1B2E] placeholder:text-neutral-400 focus:outline-none focus:border-[#1D5CAD]"
          />
        </div>
      </div>

      {/* Review text */}
      <div className="mt-4">
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="review-comment-text"
            className="text-[11.5px] font-bold uppercase tracking-wider text-neutral-500"
          >
            Your Review
          </label>
          <span className="text-[11px] text-neutral-400 tabular-nums">
            {comment.length}/600
          </span>
        </div>
        <textarea
          id="review-comment-text"
          rows={3}
          maxLength={600}
          required
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Tell other customers about blade sharpness, battery life, build quality, or delivery..."
          className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-[13.5px] text-[#0C1B2E] placeholder:text-neutral-400 focus:outline-none focus:border-[#1D5CAD] resize-y"
        />
      </div>

      {error && (
        <p className="mt-3 text-[12.5px] font-semibold text-red-600" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 mt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-black/15 text-[13px] font-bold text-neutral-700 hover:bg-neutral-50 transition cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-[#1D5CAD] hover:bg-[#16467E] disabled:opacity-60 text-white text-[13.5px] font-bold transition cursor-pointer whitespace-nowrap"
        >
          {submitting ? 'Submitting...' : 'Submit Review'}
        </button>
      </div>
    </form>
  )
}
