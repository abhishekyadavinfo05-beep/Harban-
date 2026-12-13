import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { BadgeCheck, ChevronLeft, ChevronRight, MessageSquarePlus } from 'lucide-react'
import { SectionHead, Stars } from './ui'
import { sliderTestimonials } from '../data/products'
import { useShop } from '../store/shop'

const ReviewComposer = lazy(() => import('./ReviewComposer'))

/* ----------------------------------------------- scrolling stat strip */

export function TrustMarquee() {
  const { marqueeStats } = useShop()
  const repeatedStats = [
    ...marqueeStats,
    ...marqueeStats,
    ...marqueeStats,
    ...marqueeStats,
  ]

  const Track = ({ hidden = false }) => (
    <div
      className="flex items-center gap-10 pr-10 animate-marquee shrink-0"
      aria-hidden={hidden || undefined}
    >
      {repeatedStats.map(([value, label], idx) => (
        <div key={`${label}-${idx}`} className="text-center px-1 leading-tight shrink-0">
          <p className="font-display font-black text-[17px] text-[#E8C547] leading-none whitespace-nowrap">
            {value}
          </p>
          <p className="text-[11px] text-white/60 font-semibold whitespace-nowrap mt-0.5">
            {label}
          </p>
        </div>
      ))}
    </div>
  )

  return (
    <section className="bg-[#0C1B2E] text-white overflow-hidden mt-8">
      <div className="max-w-7xl mx-auto py-3 flex overflow-hidden marquee-wrap select-none">
        <Track />
        <Track hidden />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------ reviews */

const AUTOPLAY_MS = 2400
const RESUME_AFTER_MS = 4000

export function Reviews({
  filterProductIds = null,
  title = 'Loved Across India',
  sub = null,
} = {}) {
  const { testimonials, products, orders, go } = useShop()
  const trackRef = useRef(null)
  const touchStartX = useRef(null)
  const cooldownTimer = useRef(null)

  const filterKey = Array.isArray(filterProductIds)
    ? filterProductIds.join(',')
    : 'all'

  const combinedTestimonials = useMemo(() => {
    const real = Array.isArray(testimonials) ? testimonials : []
    return [...real, ...sliderTestimonials]
  }, [testimonials])

  const filteredReviews = useMemo(() => {
    if (!Array.isArray(filterProductIds) || filterProductIds.length === 0) {
      return combinedTestimonials
    }
    const idSet = new Set(filterProductIds.map((id) => String(id).toLowerCase()))
    const nameSet = new Set(
      products
        .filter((p) => idSet.has(String(p.id).toLowerCase()))
        .map((p) => String(p.name || '').toLowerCase()),
    )
    const matched = combinedTestimonials.filter(
      (r) =>
        (r.productId && idSet.has(String(r.productId).toLowerCase())) ||
        (r.p && nameSet.has(String(r.p).toLowerCase())),
    )
    if (matched.length === 0) return combinedTestimonials
    if (matched.length < 3) {
      const matchedSet = new Set(matched)
      return [...matched, ...combinedTestimonials.filter((r) => !matchedSet.has(r))]
    }
    return matched
  }, [combinedTestimonials, products, filterKey])

  const total = filteredReviews.length
  /* Append the first 3 cards at the end so the 3-column desktop track
     glides forward continuously and resets invisibly at the seam. */
  const slides =
    total > 1
      ? [...filteredReviews, ...filteredReviews.slice(0, Math.min(3, total))]
      : filteredReviews

  const [step, setStep] = useState(0)
  const [index, setIndex] = useState(0)
  const [animate, setAnimate] = useState(true)
  const [cooldown, setCooldown] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [writing, setWriting] = useState(false)

  useEffect(() => {
    setAnimate(false)
    setIndex(0)
  }, [filterKey])

  const summaryMeta = useMemo(() => {
    const scopeIds =
      Array.isArray(filterProductIds) && filterProductIds.length > 0
        ? new Set(filterProductIds.map((id) => String(id).toLowerCase()))
        : null
    const active = products.filter(
      (p) =>
        p.isActive !== false &&
        (!scopeIds || scopeIds.has(String(p.id).toLowerCase())),
    )
    const countSum = active.reduce((s, p) => s + (Number(p.reviews) || 0), 0)
    const weightedSum = active.reduce(
      (s, p) => s + (Number(p.rating) || 0) * (Number(p.reviews) || 0),
      0,
    )
    const avg = countSum > 0 ? (weightedSum / countSum).toFixed(1) : '0.0'
    return {
      avg,
      count: countSum,
    }
  }, [products, filterKey])

  const purchasedProductIds = useMemo(() => {
    const ids = new Set()
    if (Array.isArray(orders)) {
      for (const o of orders) {
        if (o.cancelled || !Array.isArray(o.items)) continue
        for (const item of o.items) {
          if (item?.id) ids.add(String(item.id).toLowerCase())
        }
      }
    }
    return ids
  }, [orders])

  /* Measure exact distance between consecutive cards (width + responsive gap) */
  useEffect(() => {
    const track = trackRef.current
    if (!track || total < 2) {
      setStep(0)
      return
    }
    const measure = () => {
      const first = track.children[0]
      const second = track.children[1]
      if (!first) return
      if (second) {
        setStep(second.getBoundingClientRect().left - first.getBoundingClientRect().left)
      } else {
        const gap = parseFloat(getComputedStyle(track).columnGap || '0') || 0
        setStep(first.getBoundingClientRect().width + gap)
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(track)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [total, filterKey])

  const holdAutoplay = () => {
    setCooldown(true)
    if (cooldownTimer.current) window.clearTimeout(cooldownTimer.current)
    cooldownTimer.current = window.setTimeout(() => {
      setCooldown(false)
    }, RESUME_AFTER_MS)
  }

  useEffect(() => {
    return () => {
      if (cooldownTimer.current) window.clearTimeout(cooldownTimer.current)
    }
  }, [])

  /* Advance smoothly by 1 card */
  useEffect(() => {
    if (cooldown || hovering || writing || !step || total < 2) return
    const t = window.setInterval(() => {
      setAnimate(true)
      setIndex((i) => (i >= total ? 1 : i + 1))
    }, AUTOPLAY_MS)
    return () => window.clearInterval(t)
  }, [cooldown, hovering, writing, step, total])

  /* When the seamless clone at `index === total` finishes gliding into place,
     snap instantaneously back to `index = 0` without transition. */
  const handleTransitionEnd = (e) => {
    if (e.target !== trackRef.current || e.propertyName !== 'transform') return
    if (index >= total) {
      setAnimate(false)
      setIndex(0)
    }
  }

  /* Re-enable transition on the frame after an invisible seam reset */
  useEffect(() => {
    if (animate) return
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setAnimate(true))
    })
    return () => cancelAnimationFrame(raf)
  }, [animate])

  const goTo = (nextIdx) => {
    if (total < 2) return
    holdAutoplay()
    setAnimate(true)
    if (nextIdx < 0) {
      setIndex(total - 1)
    } else if (nextIdx >= total) {
      setIndex(total)
    } else {
      setIndex(nextIdx)
    }
  }

  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX
  }

  const onTouchEnd = (e) => {
    if (touchStartX.current == null) return
    const dx = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(dx) > 40) {
      goTo(dx < 0 ? index + 1 : index - 1)
    }
    touchStartX.current = null
  }

  const activeDot = total > 0 ? index % total : 0
  const dotCount = Math.min(9, total)
  const activeDotSegment =
    total > 0 && dotCount > 0 ? Math.floor((activeDot * dotCount) / total) : 0

  return (
    <section
      className="max-w-7xl mx-auto px-4 mt-10"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <SectionHead
        title={title}
        sub={
          sub ||
          (summaryMeta.count > 0
            ? `${summaryMeta.avg} average from ${summaryMeta.count.toLocaleString('en-IN')} customer review${summaryMeta.count === 1 ? '' : 's'}.`
            : 'Honest words from men who switched to HARBAN.')
        }
        action={
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWriting((v) => !v)}
              className="inline-flex items-center gap-1.5 bg-[#1D5CAD] hover:bg-[#16467E] text-white text-[12.5px] font-bold px-3.5 py-2 rounded-full transition cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus size={14} />
              {writing ? 'Close' : 'Write a Review'}
            </button>
            {total > 1 && (
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => goTo(activeDot - 1)}
                  aria-label="Previous reviews"
                  className="grid place-items-center w-9 h-9 rounded-full bg-white border border-black/10 hover:border-[#1D5CAD] hover:text-[#1D5CAD] transition cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(activeDot + 1)}
                  aria-label="Next reviews"
                  className="grid place-items-center w-9 h-9 rounded-full bg-white border border-black/10 hover:border-[#1D5CAD] hover:text-[#1D5CAD] transition cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>
        }
      />

      {writing && (
        <div className="mb-5">
          <Suspense
            fallback={
              <div className="bg-white rounded-2xl border border-black/5 p-6 text-sm text-neutral-500">
                Loading review form...
              </div>
            }
          >
            <ReviewComposer
              title="Share Your HARBAN Experience"
              onSubmitted={() => {
                setWriting(false)
                setAnimate(false)
                setIndex(0)
                holdAutoplay()
              }}
              onCancel={() => setWriting(false)}
            />
          </Suspense>
        </div>
      )}

      {total > 0 ? (
        <>
          {/* viewport + GPU-animated track sliding smoothly */}
          <div
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="overflow-hidden py-1 -my-1"
          >
            <div
              ref={trackRef}
              onTransitionEnd={handleTransitionEnd}
              style={{
                transform: `translate3d(-${index * step}px, 0, 0)`,
                transition: animate
                  ? 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              }}
              className="flex items-stretch gap-3 sm:gap-4 will-change-transform"
            >
              {slides.map((r, idx) => {
                const isVerified =
                  r.isVerified === true ||
                  (r.productId &&
                    purchasedProductIds.has(String(r.productId).toLowerCase()))
            const matchedProduct =
              (r.productId &&
                products.find((p) => String(p.id).toLowerCase() === String(r.productId).toLowerCase())) ||
              products.find((p) => String(p.name).toLowerCase() === String(r.p || '').toLowerCase())
            return (
              <div
                key={`${r.id ?? r.n}-${idx}`}
                className="shrink-0 flex w-[85%] sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)]"
              >
                <div
                  className={`w-full bg-white rounded-2xl p-4 sm:p-5 border flex flex-col transition-all duration-500 hover:shadow-[0_12px_30px_-18px_rgba(12,27,46,0.28)] ${
                    total > 0 && idx % total === activeDot
                      ? 'border-[#1D5CAD]/25 shadow-[0_8px_24px_-18px_rgba(29,92,173,0.45)]'
                      : 'border-black/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Stars rating={r.rating || 5} size={14} />
                    <span className="text-[11.5px] font-bold text-[#0C1B2E] tabular-nums">
                      {Number(r.rating || 5).toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[13.5px] text-neutral-700 leading-relaxed mt-2.5">
                    &ldquo;{r.t}&rdquo;
                  </p>
                  <p className="text-[12.5px] font-bold mt-auto pt-3">
                    {r.n}{' '}
                    <span className="font-normal text-neutral-400">· {r.c}</span>
                  </p>
                  <p className="text-[11.5px] font-bold text-[#174A8B] flex items-center gap-1 mt-0.5 flex-wrap">
                    {isVerified ? (
                      <>
                        <BadgeCheck size={13} className="shrink-0" /> Verified buyer ·{' '}
                      </>
                    ) : (
                      <>Customer review · </>
                    )}
                    {matchedProduct ? (
                      <button
                        type="button"
                        onClick={() => go(`product:${matchedProduct.id}`)}
                        className="hover:underline cursor-pointer text-left"
                      >
                        {r.p}
                      </button>
                    ) : (
                      <span>{r.p}</span>
                    )}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* compact pagination dots */}
      {dotCount > 1 && (
        <div className="flex justify-center gap-2 mt-3.5">
          {Array.from({ length: dotCount }).map((_, d) => {
            const targetIdx = Math.round((d * total) / dotCount)
            const isActive = d === activeDotSegment
            return (
              <button
                key={`dot-${d}`}
                type="button"
                onClick={() => goTo(targetIdx)}
                aria-label={`Go to review group ${d + 1}`}
                aria-current={isActive || undefined}
                className={`h-[6px] rounded-full transition-all duration-500 cursor-pointer ${
                  isActive
                    ? 'w-6 bg-[#1D5CAD]'
                    : 'w-[6px] bg-neutral-300 hover:bg-neutral-400'
                }`}
              />
            )
          })}
        </div>
      )}
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-black/15 p-6 sm:p-8 text-center">
          <div className="flex justify-center">
            <Stars rating={0} size={18} />
          </div>
          <p className="text-[15px] font-bold text-[#0C1B2E] mt-2.5">
            No customer reviews yet (0)
          </p>
          <p className="text-[13px] text-neutral-500 mt-1 max-w-md mx-auto">
            We display only genuine customer reviews. Used a HARBAN product? Share your honest experience to help other buyers.
          </p>
          {!writing && (
            <button
              type="button"
              onClick={() => setWriting(true)}
              className="mt-4 inline-flex items-center gap-2 bg-[#1D5CAD] hover:bg-[#16467E] text-white text-[13px] font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
            >
              <MessageSquarePlus size={15} />
              Write the First Review
            </button>
          )}
        </div>
      )}
    </section>
  )
}
