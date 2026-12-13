import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Undo2,
} from 'lucide-react'
import Img from './Img'
import { Stars } from './ui'
import ReviewComposer from './ReviewComposer'
import { FrequentlyAdded } from './Drawers'
import BundleOfferSelector from './BundleOfferSelector'
import ProductSlider from './ProductSlider'
import { discountOf, formatINR, useShop } from '../store/shop'
import {
  calculateLineBundlePricing,
  isPrepaidEligible,
} from '../lib/pricing'

const REVIEW_AUTOPLAY_MS = 3000
const REVIEW_RESUME_MS = 4500

export default function ProductPage({ product }) {
  const {
    addToCart,
    buyNow,
    go,
    products,
    testimonials,
    orders,
    offerConfig,
  } = useShop()
  const [active, setActive] = useState(0)
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('features')
  const [showReviewForm, setShowReviewForm] = useState(false)
  const touchStartX = useRef(null)
  const reviewsRef = useRef(null)
  const variants = Array.isArray(product.variants)
    ? product.variants.filter((v) => v.isActive !== false)
    : []
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0)
  const selectedVariant = variants[selectedVariantIdx] || null

  const activePrice = selectedVariant ? Number(selectedVariant.price ?? product.price) : product.price
  const activeMrp = selectedVariant && Number(selectedVariant.mrp) > 0 ? Number(selectedVariant.mrp) : product.mrp
  const activeStock = selectedVariant
    ? typeof selectedVariant.stock === 'number'
      ? selectedVariant.stock
      : product.stock
    : product.stock
  const activeSku = selectedVariant?.sku || product.sku

  const off = activeMrp > activePrice ? Math.round(((activeMrp - activePrice) / activeMrp) * 100) : discountOf(product)
  const bundleSelection = calculateLineBundlePricing(activePrice, qty, activeMrp, offerConfig)
  const prepaidPerks = isPrepaidEligible(bundleSelection.lineTotal, offerConfig)
  const gallery =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [product.image]

  const related = [
    ...products.filter((p) => p.id !== product.id && p.category === product.category),
    ...products.filter((p) => p.id !== product.id && p.category !== product.category),
  ]

  const stepImage = (dir) => {
    if (gallery.length < 2) return
    setActive((i) => (i + dir + gallery.length) % gallery.length)
  }

  const onGalleryTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX
  }

  const onGalleryTouchEnd = (e) => {
    if (touchStartX.current == null) return
    const dx = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(dx) > 40) {
      stepImage(dx < 0 ? 1 : -1)
    }
    touchStartX.current = null
  }

  const productReviews = useMemo(() => {
    const pid = String(product.id || '').toLowerCase()
    const pname = String(product.name || '').toLowerCase()
    return testimonials.filter(
      (r) =>
        (r.productId && String(r.productId).toLowerCase() === pid) ||
        (r.p && String(r.p).toLowerCase() === pname),
    )
  }, [product.id, product.name, testimonials])

  const userHasPurchased = useMemo(() => {
    if (!Array.isArray(orders) || orders.length === 0) return false
    return orders.some(
      (o) =>
        !o.cancelled &&
        Array.isArray(o.items) &&
        o.items.some((item) => item.id === product.id),
    )
  }, [orders, product.id])

  const reviewCount = Math.max(0, Number(product.reviews) || productReviews.length || 0)
  const ratingVal =
    reviewCount > 0 ? Math.min(5, Math.max(0, Number(product.rating) || 0)) : 0

  const ratingBreakdown = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    for (const r of productReviews) {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)))
      counts[star] += 1
    }
    const totalListed = productReviews.length
    if (totalListed === 0) {
      return [5, 4, 3, 2, 1].map((star) => ({ star, pct: 0 }))
    }
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      pct: Math.round((counts[star] / totalListed) * 100),
    }))
  }, [productReviews])

  const slideTrackRef = useRef(null)
  const slideTouchX = useRef(null)
  const slideCooldownTimer = useRef(null)
  const [slideStep, setSlideStep] = useState(0)
  const [slideIndex, setSlideIndex] = useState(0)
  const [slideAnimate, setSlideAnimate] = useState(true)
  const [slideCooldown, setSlideCooldown] = useState(false)
  const [slideHover, setSlideHover] = useState(false)

  useEffect(() => {
    setActive(0)
    setQty(1)
    setSelectedVariantIdx(0)
    setSlideAnimate(false)
    setSlideIndex(0)
  }, [product.id])

  const totalSlides = productReviews.length
  const slides =
    totalSlides > 1
      ? [...productReviews, ...productReviews.slice(0, Math.min(2, totalSlides))]
      : productReviews

  useEffect(() => {
    const track = slideTrackRef.current
    if (!track || totalSlides < 2) {
      setSlideStep(0)
      return
    }
    const measure = () => {
      const first = track.children[0]
      const second = track.children[1]
      if (!first) return
      if (second) {
        setSlideStep(
          second.getBoundingClientRect().left - first.getBoundingClientRect().left,
        )
      } else {
        const gap = parseFloat(getComputedStyle(track).columnGap || '0') || 0
        setSlideStep(first.getBoundingClientRect().width + gap)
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
  }, [product.id, totalSlides])

  const holdSlideAutoplay = () => {
    setSlideCooldown(true)
    if (slideCooldownTimer.current) window.clearTimeout(slideCooldownTimer.current)
    slideCooldownTimer.current = window.setTimeout(() => {
      setSlideCooldown(false)
    }, REVIEW_RESUME_MS)
  }

  useEffect(() => {
    return () => {
      if (slideCooldownTimer.current) window.clearTimeout(slideCooldownTimer.current)
    }
  }, [])

  useEffect(() => {
    if (slideCooldown || slideHover || showReviewForm || !slideStep || totalSlides < 2) {
      return
    }
    const t = window.setInterval(() => {
      setSlideAnimate(true)
      setSlideIndex((i) => (i >= totalSlides ? 1 : i + 1))
    }, REVIEW_AUTOPLAY_MS)
    return () => window.clearInterval(t)
  }, [slideCooldown, slideHover, showReviewForm, slideStep, totalSlides])

  const handleSlideTransitionEnd = (e) => {
    if (e.target !== slideTrackRef.current || e.propertyName !== 'transform') return
    if (slideIndex >= totalSlides) {
      setSlideAnimate(false)
      setSlideIndex(0)
    }
  }

  useEffect(() => {
    if (slideAnimate) return
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setSlideAnimate(true))
    })
    return () => cancelAnimationFrame(raf)
  }, [slideAnimate])

  const goToReviewSlide = (nextIdx) => {
    if (totalSlides < 2) return
    holdSlideAutoplay()
    setSlideAnimate(true)
    if (nextIdx < 0) {
      setSlideIndex(totalSlides - 1)
    } else if (nextIdx >= totalSlides) {
      setSlideIndex(totalSlides)
    } else {
      setSlideIndex(nextIdx)
    }
  }

  const onSlideTouchStart = (e) => {
    slideTouchX.current = e.touches[0].clientX
  }

  const onSlideTouchEnd = (e) => {
    if (slideTouchX.current == null) return
    const dx = e.changedTouches[0].clientX - slideTouchX.current
    if (Math.abs(dx) > 40) {
      goToReviewSlide(dx < 0 ? slideIndex + 1 : slideIndex - 1)
    }
    slideTouchX.current = null
  }

  const activeReviewDot = totalSlides > 0 ? slideIndex % totalSlides : 0

  const scrollToReviews = (openForm = false) => {
    if (openForm) setShowReviewForm(true)
    reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const perks = [
    { icon: Truck, label: 'Free shipping' },
    { icon: ShieldCheck, label: '1-year warranty' },
    { icon: Undo2, label: '7-day returns' },
  ]

  return (
    <>
      <section className="max-w-7xl mx-auto px-4 py-6">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && window.history.length > 1) {
              window.history.back()
            } else {
              go('trimmers')
            }
          }}
          className="text-[12.5px] font-semibold text-neutral-500 hover:text-[#1D5CAD] transition cursor-pointer"
        >
          ← Back
        </button>

        <div className="grid lg:grid-cols-2 gap-6 lg:gap-8 mt-4 items-start">
          {/* 1:1 square gallery */}
          <div className="lg:sticky lg:top-24">
            <div
              onTouchStart={onGalleryTouchStart}
              onTouchEnd={onGalleryTouchEnd}
              className="relative aspect-square w-full max-w-[540px] mx-auto lg:mx-0 rounded-2xl overflow-hidden bg-[#EAEAEA] border border-black/5 select-none"
            >
              <Img
                src={gallery[active] || product.image}
                alt={product.name}
                className="w-full h-full aspect-square object-cover"
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepImage(-1)}
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 grid place-items-center w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0C1B2E] shadow-md transition cursor-pointer"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepImage(1)}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 grid place-items-center w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#0C1B2E] shadow-md transition cursor-pointer"
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                    {gallery.map((src, i) => (
                      <button
                        key={`${src}-dot-${i}`}
                        type="button"
                        onClick={() => setActive(i)}
                        aria-label={`View photo ${i + 1}`}
                        className={`h-[6px] rounded-full transition-all cursor-pointer ${
                          active === i
                            ? 'w-6 bg-[#1D5CAD]'
                            : 'w-[6px] bg-white/80 shadow'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="flex gap-2.5 mt-3 max-w-[540px] mx-auto lg:mx-0 overflow-x-auto no-scrollbar pb-1">
                {gallery.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setActive(i)}
                    className={`shrink-0 aspect-square w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden border-2 transition cursor-pointer bg-[#EAEAEA] ${
                      active === i ? 'border-[#1D5CAD]' : 'border-transparent hover:border-black/20'
                    }`}
                  >
                    <Img
                      src={src}
                      alt={`${product.name} view ${i + 1}`}
                      className="w-full h-full aspect-square object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* buy box */}
          <div>
            <div className="flex items-center gap-2">
              {product.badge && (
                <span className="bg-[#0C1B2E] text-white text-[10.5px] font-bold uppercase tracking-wider rounded-full px-2.5 py-1">
                  {product.badge}
                </span>
              )}
              {off > 0 && (
                <span className="bg-[#E8C547] text-[#0C1B2E] text-[10.5px] font-black uppercase tracking-wider rounded-full px-2.5 py-1">
                  {off}% off
                </span>
              )}
              {activeSku && (
                <span className="text-[11px] font-mono text-neutral-400">
                  SKU: {activeSku}
                </span>
              )}
            </div>

            <h1 className="font-display font-black text-[28px] sm:text-[34px] leading-tight mt-2.5">
              {product.name}
            </h1>
            <p className="text-[13.5px] text-neutral-500 mt-1">
              {product.tagline}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3">
              <button
                type="button"
                onClick={() => scrollToReviews(false)}
                className="inline-flex items-center gap-2 group cursor-pointer"
              >
                <Stars rating={ratingVal} size={15} />
                <span className="text-[12.5px] font-semibold text-neutral-500 group-hover:text-[#1D5CAD] transition tabular-nums">
                  {reviewCount > 0
                    ? `${ratingVal.toFixed(1)} · ${reviewCount.toLocaleString('en-IN')} review${reviewCount === 1 ? '' : 's'}`
                    : '0 reviews'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => scrollToReviews(true)}
                className="text-[12.5px] font-bold text-[#1D5CAD] hover:underline cursor-pointer"
              >
                Write a review
              </button>
            </div>

            <div className="flex items-baseline gap-3 mt-4">
              <span className="font-display font-black text-[30px] tabular-nums">
                {formatINR(activePrice)}
              </span>
              <span className="text-[16px] text-neutral-400 line-through tabular-nums">
                {formatINR(activeMrp)}
              </span>
              {off > 0 && (
                <span className="text-[13px] font-bold text-emerald-600 tabular-nums">
                  Save {formatINR(activeMrp - activePrice)}
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-neutral-500 mt-1">
              Inclusive of all taxes
            </p>

            {variants.length > 0 && (
              <div className="mt-4">
                <p className="text-[11.5px] font-bold uppercase tracking-wider text-neutral-600 mb-2">
                  Select Option
                </p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v, idx) => {
                    const label =
                      v.label || [v.size, v.color].filter(Boolean).join(' · ') || `Option ${idx + 1}`
                    const isSelected = selectedVariantIdx === idx
                    return (
                      <button
                        key={v.id || `${label}-${idx}`}
                        type="button"
                        onClick={() => setSelectedVariantIdx(idx)}
                        className={`px-3.5 py-2 rounded-xl border text-[12.5px] font-bold transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#0C1B2E] text-white border-[#0C1B2E]'
                            : 'bg-white text-neutral-700 border-black/15 hover:border-[#1D5CAD]'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <p className="text-[13.5px] text-neutral-600 leading-relaxed mt-4">
              {product.description}
            </p>

            <BundleOfferSelector
              unitPrice={activePrice}
              mrp={activeMrp}
              qty={qty}
              maxStock={activeStock}
              onSelectQty={(nextQty) => setQty(nextQty)}
            />

            <div className="flex items-center gap-3 mt-4">
              <div className="inline-flex items-center gap-1 bg-white rounded-full border border-black/10 px-2 py-1.5">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="grid place-items-center w-8 h-8 rounded-full hover:bg-neutral-100 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="font-bold w-7 text-center tabular-nums">{qty}</span>
                <button
                  onClick={() =>
                    setQty(
                      Math.min(
                        typeof activeStock === 'number'
                          ? Math.max(1, activeStock)
                          : 99,
                        qty + 1,
                      ),
                    )
                  }
                  className="grid place-items-center w-8 h-8 rounded-full hover:bg-neutral-100 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                disabled={activeStock === 0}
                onClick={() => addToCart(product, qty, 'add_to_cart', selectedVariant)}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-[#0C1B2E] hover:bg-[#1D5CAD] disabled:bg-neutral-300 disabled:text-neutral-600 text-white text-[14px] font-bold py-3.5 px-4 rounded-xl transition cursor-pointer tabular-nums"
              >
                <ShoppingCart size={17} />{' '}
                {activeStock === 0
                  ? 'Out of Stock'
                  : bundleSelection.bundleDiscount > 0
                    ? `Add ${qty} to Cart · ${formatINR(bundleSelection.lineTotal)}`
                    : 'Add to Cart'}
              </button>
            </div>

            <button
              disabled={activeStock === 0}
              onClick={() => buyNow(product, qty, selectedVariant)}
              className="mt-2.5 w-full bg-[#1D5CAD] hover:bg-[#16467E] disabled:opacity-50 text-white text-[14px] font-bold py-3.5 rounded-xl transition cursor-pointer tabular-nums"
            >
              {bundleSelection.bundleDiscount > 0
                ? `Buy Now (${qty} Pack) · ${formatINR(bundleSelection.lineTotal)} — Save ${formatINR(bundleSelection.bundleDiscount)}`
                : 'Buy Now'}
            </button>

            {activeStock !== 0 && prepaidPerks && (
              <p className="text-[11.5px] font-semibold text-emerald-700 text-center mt-2 tabular-nums">
                Pay online at checkout for extra {formatINR(offerConfig.prepaidDiscountInr)} OFF →{' '}
                <strong className="font-extrabold">
                  {formatINR(bundleSelection.lineTotal - offerConfig.prepaidDiscountInr)}
                </strong>
              </p>
            )}

            {product.meeshoUrl && (
              <a
                href={
                  /^https?:\/\//i.test(product.meeshoUrl.trim())
                    ? product.meeshoUrl.trim()
                    : `https://${product.meeshoUrl.trim().replace(/^\/+/, '')}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 w-full inline-flex items-center justify-center bg-white border border-black/15 hover:border-[#1D5CAD] text-[#0C1B2E] text-[13.5px] font-bold py-3 rounded-xl transition"
              >
                Buy on Meesho →
              </a>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5 mt-5">
              {perks.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 bg-white rounded-xl border border-black/5 px-3 py-2.5"
                >
                  <Icon size={16} className="text-[#1D5CAD] shrink-0" />
                  <span className="text-[12px] sm:text-[11.5px] font-bold leading-tight">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* details tabs */}
      <section className="max-w-7xl mx-auto px-4 mt-4">
        <div className="bg-white rounded-2xl border border-black/5 overflow-hidden">
          <div className="flex border-b border-black/5 overflow-x-auto no-scrollbar">
            {[
              ['features', 'Features'],
              ['specs', 'Specifications'],
              ['box', 'In the box'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-5 py-3.5 text-[13px] font-bold whitespace-nowrap transition border-b-2 -mb-px ${
                  tab === id
                    ? 'border-[#1D5CAD] text-[#1D5CAD]'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5">
            {tab === 'features' && (
              <ul className="grid sm:grid-cols-2 gap-2.5">
                {product.features.map((f) => (
                  <li key={f} className="text-[13px] text-neutral-700 flex gap-2">
                    <Check size={15} className="text-[#1D5CAD] shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
            )}

            {tab === 'specs' && (
              <dl className="grid sm:grid-cols-2 gap-x-8">
                {product.specs
                  .filter(
                    (s) =>
                      !['seo title', 'seo description', 'tags'].includes(
                        String(s.label || '').trim().toLowerCase(),
                      ),
                  )
                  .map((s) => (
                    <div
                      key={s.label}
                      className="flex justify-between gap-4 py-2.5 border-b border-black/5 text-[13px]"
                    >
                      <dt className="text-neutral-500 font-semibold">{s.label}</dt>
                      <dd className="font-semibold text-right">{s.value}</dd>
                    </div>
                  ))}
              </dl>
            )}

            {tab === 'box' && (
              <p className="text-[13px] text-neutral-600 leading-relaxed">
                {product.specs.find((s) => s.label === 'In the box')?.value ??
                  'See the specifications tab for full contents.'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Customer Reviews & Ratings */}
      <section
        id="product-reviews"
        ref={reviewsRef}
        className="max-w-7xl mx-auto px-4 mt-6 scroll-mt-24"
      >
        <div className="bg-white rounded-2xl border border-black/5 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-black/5">
            <div>
              <h2 className="font-display font-extrabold text-[20px] sm:text-[22px] text-[#0C1B2E]">
                Customer Reviews
              </h2>
              <p className="text-[13px] text-neutral-500 mt-0.5 tabular-nums">
                {reviewCount > 0
                  ? `${ratingVal.toFixed(1)} average rating from ${reviewCount.toLocaleString('en-IN')} customer${reviewCount === 1 ? '' : 's'}`
                  : 'No customer reviews yet — only genuine customer reviews are shown.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((v) => !v)}
              className="inline-flex items-center justify-center gap-2 bg-[#1D5CAD] hover:bg-[#16467E] text-white text-[13.5px] font-bold px-4 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <MessageSquarePlus size={16} />
              {showReviewForm ? 'Close Review Form' : 'Write a Review'}
            </button>
          </div>

          <div className="grid md:grid-cols-[240px_1fr] gap-6 mt-5 items-start">
            {/* Rating summary card */}
            <div className="rounded-xl bg-[#F6F8FB] border border-black/5 p-4">
              <div className="flex items-baseline gap-2">
                <span className="font-display font-black text-[34px] leading-none text-[#0C1B2E] tabular-nums">
                  {ratingVal.toFixed(1)}
                </span>
                <span className="text-[13px] font-semibold text-neutral-400 tabular-nums">
                  / 5
                </span>
              </div>
              <Stars rating={ratingVal} size={16} className="mt-2" />
              <p className="text-[12px] text-neutral-500 mt-1.5 tabular-nums">
                Based on {reviewCount.toLocaleString('en-IN')}{' '}
                {reviewCount === 1 ? 'rating' : 'ratings'}
              </p>

              <div className="space-y-1.5 mt-4">
                {ratingBreakdown.map(({ star, pct }) => (
                  <div key={star} className="flex items-center gap-2 text-[11.5px]">
                    <span className="inline-flex items-center gap-0.5 w-7 font-bold text-neutral-600 tabular-nums">
                      {star}
                      <Star
                        size={11}
                        className="text-amber-400"
                        fill="currentColor"
                        strokeWidth={0}
                      />
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-neutral-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1D5CAD]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-neutral-500 tabular-nums">
                      {pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right column: form + sliding review cards */}
            <div className="min-w-0 space-y-4">
              {showReviewForm && (
                <ReviewComposer
                  product={product}
                  title={`Review ${product.name}`}
                  onSubmitted={() => {
                    setShowReviewForm(false)
                    setSlideAnimate(false)
                    setSlideIndex(0)
                    holdSlideAutoplay()
                  }}
                  onCancel={() => setShowReviewForm(false)}
                />
              )}

              {totalSlides > 0 ? (
                <div
                  onMouseEnter={() => setSlideHover(true)}
                  onMouseLeave={() => setSlideHover(false)}
                >
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <p className="text-[12.5px] font-semibold text-neutral-500 tabular-nums">
                      {totalSlides} customer review{totalSlides === 1 ? '' : 's'} for{' '}
                      {product.name}
                    </p>
                    {totalSlides > 1 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => goToReviewSlide(activeReviewDot - 1)}
                          aria-label="Previous customer review"
                          className="grid place-items-center w-9 h-9 rounded-full bg-[#F6F8FB] border border-black/10 hover:border-[#1D5CAD] hover:text-[#1D5CAD] transition cursor-pointer"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => goToReviewSlide(activeReviewDot + 1)}
                          aria-label="Next customer review"
                          className="grid place-items-center w-9 h-9 rounded-full bg-[#F6F8FB] border border-black/10 hover:border-[#1D5CAD] hover:text-[#1D5CAD] transition cursor-pointer"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div
                    onTouchStart={onSlideTouchStart}
                    onTouchEnd={onSlideTouchEnd}
                    className="overflow-hidden py-1 -my-1"
                  >
                    <div
                      ref={slideTrackRef}
                      onTransitionEnd={handleSlideTransitionEnd}
                      style={{
                        transform: `translate3d(-${slideIndex * slideStep}px, 0, 0)`,
                        transition: slideAnimate
                          ? 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)'
                          : 'none',
                      }}
                      className="flex items-stretch gap-3 will-change-transform"
                    >
                      {slides.map((r, idx) => {
                        const isVerified = r.isVerified === true || userHasPurchased
                        const dateLabel = r.createdAt
                          ? new Date(r.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : null
                        return (
                          <article
                            key={`${r.id ?? r.n}-${idx}`}
                            className={`shrink-0 flex flex-col w-[88%] sm:w-[calc((100%-0.75rem)/2)] rounded-xl border bg-[#F9FAFC] p-4 transition-colors duration-300 ${
                              idx % totalSlides === activeReviewDot
                                ? 'border-[#1D5CAD]/25 bg-white shadow-[0_8px_24px_-18px_rgba(29,92,173,0.4)]'
                                : 'border-black/5 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Stars rating={r.rating || 5} size={14} />
                                <span className="text-[12px] font-bold text-[#0C1B2E] tabular-nums">
                                  {Number(r.rating || 5).toFixed(1)}
                                </span>
                              </div>
                              {dateLabel && (
                                <span className="text-[11.5px] text-neutral-400 tabular-nums">
                                  {dateLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-[13.5px] text-neutral-700 leading-relaxed mt-2.5 flex-1">
                              &ldquo;{r.t}&rdquo;
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-3 pt-2.5 border-t border-black/5 text-[12px]">
                              <span className="font-bold text-[#0C1B2E]">{r.n}</span>
                              {r.c && (
                                <span className="text-neutral-400">· {r.c}</span>
                              )}
                              <span className="text-[#174A8B] font-semibold inline-flex items-center gap-1">
                                {isVerified ? (
                                  <>
                                    · <BadgeCheck size={13} /> Verified buyer
                                  </>
                                ) : (
                                  '· Customer review'
                                )}
                              </span>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  </div>

                  {totalSlides > 1 && (
                    <div className="flex flex-wrap justify-center gap-1.5 mt-4">
                      {productReviews.slice(0, 12).map((r, i) => (
                        <button
                          key={r.id ?? `${r.n}-dot-${i}`}
                          type="button"
                          onClick={() => goToReviewSlide(i)}
                          aria-label={`View review ${i + 1}`}
                          aria-current={i === activeReviewDot || undefined}
                          className={`h-[6px] rounded-full transition-all duration-500 cursor-pointer ${
                            i === activeReviewDot
                              ? 'w-6 bg-[#1D5CAD]'
                              : 'w-[6px] bg-neutral-300 hover:bg-neutral-400'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-black/15 bg-[#F9FAFB] p-6 text-center">
                  <p className="text-[14px] font-bold text-[#0C1B2E]">
                    No written reviews for {product.name} yet
                  </p>
                  <p className="text-[12.5px] text-neutral-500 mt-1">
                    Used this product? Share your honest feedback to help other shoppers.
                  </p>
                  {!showReviewForm && (
                    <button
                      type="button"
                      onClick={() => setShowReviewForm(true)}
                      className="mt-3 inline-flex items-center gap-2 bg-[#1D5CAD] hover:bg-[#16467E] text-white text-[13px] font-bold px-4 py-2 rounded-xl transition cursor-pointer"
                    >
                      <MessageSquarePlus size={15} />
                      Be the first to review
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <FrequentlyAdded current={product} />

      {related.length > 0 && (
        <ProductSlider
          products={related}
          title="You may also like"
          sub="Explore more precision trimmers & essentials."
          action={
            <button
              type="button"
              onClick={() => go('trimmers')}
              className="hidden sm:inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1D5CAD] hover:gap-2.5 transition-all cursor-pointer"
            >
              View All →
            </button>
          }
        />
      )}
    </>
  )
}
