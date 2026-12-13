import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, ShoppingCart } from 'lucide-react'
import { useShop } from '../store/shop'

const HERO_SLIDES = [
  {
    id: 'signature',
    kicker: 'TRIMMERS',
    line1: 'Professional Trimming.',
    prefix: 'Everyday',
    accent: 'Confidence.',
    subtitle:
      'High-performance trimmer for a clean, sharp and precise grooming experience.',
    image: '/images/hero-cutouts/signature.png',
    alt: 'HARBAN flagship matte-navy and brushed-steel precision trimmer',
    target: 'trimmers',
    widthClass: 'h-[235px] sm:h-[310px] md:h-[330px] lg:h-[385px]',
  },
  {
    id: 'ht100',
    kicker: 'BEARD TRIMMERS',
    line1: 'Everyday Precision.',
    prefix: 'HARBAN',
    accent: 'HT100',
    subtitle:
      'Self-sharpening stainless precision blades, 90-min runtime and skin-friendly rounding.',
    image: '/images/hero-cutouts/ht100.png',
    alt: 'HARBAN HT100 Everyday Grooming Trimmer',
    target: 'product:ht100',
    widthClass: 'h-[232px] sm:h-[305px] md:h-[325px] lg:h-[380px]',
  },
  {
    id: 'pro-trim',
    kicker: 'ZERO-GAP DETAILING',
    line1: 'Salon-Grade Sharp.',
    prefix: 'HARBAN',
    accent: 'Pro Trim',
    subtitle:
      'Zero-gap T-blade for crisp beard lines, 20 lock-in lengths and 120-min runtime.',
    image: '/images/hero-cutouts/protrim.png',
    alt: 'HARBAN Pro Trim Zero-Gap T-Blade Trimmer',
    target: 'product:pro-trim',
    widthClass: 'h-[232px] sm:h-[305px] md:h-[325px] lg:h-[380px]',
  },
  {
    id: 'elite',
    kicker: 'FLAGSHIP SERIES',
    line1: 'Style & Total Control.',
    prefix: 'HARBAN',
    accent: 'Elite',
    subtitle:
      'Rotary 40-step precision dial, 2x sharper titanium blades and smart LED display.',
    image: '/images/hero-cutouts/elite.png',
    alt: 'HARBAN Elite Flagship Rotary-Dial Trimmer',
    target: 'product:elite',
    widthClass: 'h-[232px] sm:h-[305px] md:h-[325px] lg:h-[380px]',
  },
  {
    id: 'titan',
    kicker: 'TURBO POWER',
    line1: 'Built for Dense Beard.',
    prefix: 'HARBAN',
    accent: 'Titan',
    subtitle:
      'All-metal titanium-coated core with Turbo boost and 140-min heavy-duty battery.',
    image: '/images/hero-cutouts/titan.png',
    alt: 'HARBAN Titan Turbo Metal-Core Trimmer',
    target: 'product:titan',
    widthClass: 'h-[232px] sm:h-[305px] md:h-[325px] lg:h-[380px]',
  },
  {
    id: 'bodytrim',
    kicker: 'BODY GROOMING',
    line1: 'SkinSafe Body Grooming.',
    prefix: 'HARBAN',
    accent: 'BodyTrim',
    subtitle:
      'Hypoallergenic 32mm foil with SkinSafe anti-nick guard and IPX7 shower-safe body.',
    image: '/images/hero-cutouts/bodytrim.png',
    alt: 'HARBAN BodyTrim Waterproof Body Groomer',
    target: 'product:bodytrim',
    widthClass: 'h-[232px] sm:h-[305px] md:h-[325px] lg:h-[380px]',
  },
  {
    id: 'nosetrim',
    kicker: 'DETAIL FINISHING',
    line1: 'Whisper-Quiet Grooming.',
    prefix: 'HARBAN',
    accent: 'NoseTrim',
    subtitle:
      '360-degree rotary dual-edge system for painless, pull-free nose and ear trimming.',
    image: '/images/hero-cutouts/nosetrim.png',
    alt: 'HARBAN NoseTrim Rotary Detail Trimmer',
    target: 'product:nosetrim',
    widthClass: 'h-[224px] sm:h-[292px] md:h-[312px] lg:h-[365px]',
  },
]

const HERO_FEATURES = [
  'Powerful Motor',
  'Long Battery Life',
  'Smooth & Precise Trim',
]

export default function Hero() {
  const { go } = useShop()
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState('initial')
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const dragStartX = useRef(null)
  const didSwipe = useRef(false)

  const slide = HERO_SLIDES[index]

  useEffect(() => {
    if (isDragging) return
    const timer = window.setTimeout(() => {
      setDirection('next')
      setIndex((prev) => (prev + 1) % HERO_SLIDES.length)
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [index, isDragging])

  useEffect(() => {
    const nextSlide = HERO_SLIDES[(index + 1) % HERO_SLIDES.length]
    if (!nextSlide?.image) return
    const timer = window.setTimeout(() => {
      const preload = new Image()
      preload.decoding = 'async'
      preload.src = nextSlide.image
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [index])

  const stepSlide = (delta) => {
    setDirection(delta > 0 ? 'next' : 'prev')
    setIndex((prev) => (prev + delta + HERO_SLIDES.length) % HERO_SLIDES.length)
  }

  const goToSlide = (nextIdx) => {
    if (nextIdx === index) return
    setDirection(nextIdx > index ? 'next' : 'prev')
    setIndex(nextIdx)
  }

  const handlePointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    dragStartX.current = e.clientX
    didSwipe.current = false
    setIsDragging(true)
  }

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse' || dragStartX.current === null) return
    const dx = e.clientX - dragStartX.current
    if (Math.abs(dx) > 6) didSwipe.current = true
    setDragOffset(Math.max(-56, Math.min(56, dx * 0.45)))
  }

  const finishDrag = (clientX) => {
    if (dragStartX.current === null) return
    const dx = clientX - dragStartX.current
    dragStartX.current = null
    setDragOffset(0)
    setIsDragging(false)
    if (Math.abs(dx) >= 30) {
      stepSlide(dx < 0 ? 1 : -1)
    }
  }

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return
    dragStartX.current = e.touches[0].clientX
    didSwipe.current = false
    setIsDragging(true)
  }

  const handleTouchMove = (e) => {
    if (dragStartX.current === null || e.touches.length !== 1) return
    const dx = e.touches[0].clientX - dragStartX.current
    if (Math.abs(dx) > 8) didSwipe.current = true
    setDragOffset(Math.max(-56, Math.min(56, dx * 0.45)))
  }

  const handleTouchEnd = (e) => {
    if (dragStartX.current === null) return
    const clientX = e.changedTouches[0]?.clientX ?? dragStartX.current
    finishDrag(clientX)
  }

  const handleTrimmerClick = () => {
    if (didSwipe.current) {
      didSwipe.current = false
      return
    }
    go(slide.target)
  }

  const trimmerAnimClass =
    direction === 'next'
      ? 'harban-slide-next'
      : direction === 'prev'
        ? 'harban-slide-prev'
        : 'harban-hero-img-in'

  const copyAnimClass = direction === 'initial' ? '' : 'harban-copy-swap'

  return (
    <section
      className="relative overflow-hidden harban-studio-hero text-[#0B1220]"
      aria-label="HARBAN Trimmers Showcase"
    >
      {/* Main Responsive Stage */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 pt-3 sm:pt-5 lg:pt-6 pb-3 sm:pb-4">
        <div className="grid grid-cols-1 md:grid-cols-[1.06fr_0.94fr] items-center gap-3 md:gap-6 lg:gap-10">
          {/* Right Visual Showcase: Fixed Podium + Studio Circle, Only Trimmer Slides */}
          <div className="order-1 md:order-2 relative flex flex-col items-center justify-center">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => e.pointerType === 'mouse' && finishDrag(e.clientX)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && finishDrag(e.clientX)}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={() => {
                dragStartX.current = null
                setDragOffset(0)
                setIsDragging(false)
              }}
              className="relative w-full max-w-[330px] sm:max-w-[400px] lg:max-w-[460px] h-[285px] sm:h-[375px] md:h-[395px] lg:h-[455px] flex items-end justify-center select-none touch-pan-y cursor-grab active:cursor-grabbing"
              role="region"
              aria-roledescription="carousel"
              aria-label="Slide left or right to preview HARBAN trimmers"
            >
              {/* Fixed Soft Studio Circle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[215px] h-[215px] sm:w-[295px] sm:h-[295px] lg:w-[360px] lg:h-[360px] rounded-full bg-gradient-to-b from-[#CBD4E2] to-[#DAE1EC]"
              />

              {/* Fixed White Cylindrical Podium + Ground Shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 w-[235px] sm:w-[305px] lg:w-[345px]"
              >
                {/* Floor ambient shadow */}
                <div className="mx-auto w-[96%] h-[20px] sm:h-[24px] -mb-3 rounded-full bg-[#0C1B2E]/16 blur-md" />
                {/* Podium body + top elliptical plane */}
                <div className="relative">
                  <div
                    className="h-[44px] sm:h-[56px] lg:h-[62px] rounded-b-[50%_22px] border-x border-b border-[#D5DCE6] shadow-[0_14px_26px_-10px_rgba(12,27,46,0.22)]"
                    style={{
                      background:
                        'linear-gradient(90deg, #D5DCE6 0%, #F4F6FA 26%, #FFFFFF 52%, #E2E7F0 84%, #C7D0DC 100%)',
                    }}
                  />
                  {/* Podium top disc */}
                  <div
                    className="absolute -top-[17px] sm:-top-[21px] lg:-top-[23px] inset-x-0 h-[34px] sm:h-[42px] lg:h-[46px] rounded-[50%] border border-[#E6EBF2]"
                    style={{
                      background:
                        'radial-gradient(68% 72% at 50% 42%, #FFFFFF 0%, #F1F4F9 68%, #DFE5EE 100%)',
                    }}
                  />
                  {/* Grounding contact shadow directly under trimmer */}
                  <div className="absolute -top-[6px] sm:-top-[8px] left-1/2 -translate-x-1/2 w-[84px] sm:w-[106px] lg:w-[120px] h-[14px] sm:h-[17px] rounded-full bg-[#0B1220]/30 blur-[5px]" />
                </div>
              </div>

              {/* Left & Right Trimmer Slide Buttons (PC/Tablet only; Phone uses touch swipe) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  stepSlide(-1)
                }}
                aria-label="Previous trimmer"
                className="hidden md:grid absolute left-0 sm:left-1 top-[46%] -translate-y-1/2 z-30 place-items-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/85 hover:bg-white text-[#0B1220] border border-[#CBD5E1]/90 shadow-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5CAD]"
              >
                <ChevronLeft size={19} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  stepSlide(1)
                }}
                aria-label="Next trimmer"
                className="hidden md:grid absolute right-0 sm:right-1 top-[46%] -translate-y-1/2 z-30 place-items-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/85 hover:bg-white text-[#0B1220] border border-[#CBD5E1]/90 shadow-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5CAD]"
              >
                <ChevronRight size={19} />
              </button>

              {/* ONLY the Trimmer Slides & Animates Above the Podium */}
              <div
                className="relative z-20 mb-[44px] sm:mb-[56px] lg:mb-[62px] flex items-end justify-center"
                style={{
                  transform: dragOffset ? `translate3d(${dragOffset}px, 0, 0)` : undefined,
                  transition: dragOffset ? 'none' : 'transform 180ms ease-out',
                }}
              >
                <button
                  type="button"
                  onClick={handleTrimmerClick}
                  aria-label={`View ${slide.prefix} ${slide.accent}`}
                  className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5CAD] rounded-2xl"
                >
                  <img
                    key={slide.id}
                    src={slide.image}
                    alt={slide.alt}
                    draggable={false}
                    fetchPriority={index === 0 ? 'high' : 'auto'}
                    decoding={index === 0 ? 'sync' : 'async'}
                    referrerPolicy="no-referrer"
                    className={`${trimmerAnimClass} ${slide.widthClass} w-auto object-contain select-none drop-shadow-[0_14px_20px_rgba(12,27,46,0.18)] transition-transform duration-300 ease-out group-hover:-translate-y-1`}
                  />
                </button>
              </div>
            </div>

            {/* Subtle Slide Dots */}
            <div
              className="flex items-center justify-center gap-1.5 mt-1"
              role="tablist"
              aria-label="Select trimmer"
            >
              {HERO_SLIDES.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`${item.prefix} ${item.accent}`}
                  onClick={() => goToSlide(i)}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    i === index
                      ? 'w-5 bg-[#1D5CAD]'
                      : 'w-1.5 bg-[#0B1220]/20 hover:bg-[#0B1220]/45'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Left Copy & Actions (Dynamic Title matches active trimmer) */}
          <div className="order-2 md:order-1 text-center md:text-left">
            <div key={slide.id} className={copyAnimClass}>
              <p
                className={`${direction === 'initial' ? 'harban-hero-up-1 ' : ''}inline-flex items-center gap-2.5 text-[12px] sm:text-[13px] font-extrabold tracking-[0.14em] text-[#0B1220]`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#1D5CAD] shrink-0"
                />
                <span>{slide.kicker}</span>
              </p>

              <h1
                className={`${direction === 'initial' ? 'harban-hero-up-2 ' : ''}font-display font-extrabold text-[#0B1220] text-[24px] sm:text-[38px] md:text-[36px] lg:text-[46px] xl:text-[52px] leading-[1.09] tracking-[-0.028em] text-balance mt-2.5 sm:mt-3.5`}
              >
                <span className="block whitespace-nowrap">{slide.line1}</span>
                <span className="block mt-1">
                  {slide.prefix}{' '}
                  <span className="relative inline-block">
                    {slide.accent}
                    <svg
                      viewBox="0 0 240 14"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-1 sm:-bottom-1.5 w-full h-[8px] sm:h-[10px] text-[#1D5CAD]"
                    >
                      <path
                        d="M 2 8 Q 115 3 238 7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </span>
              </h1>

              <p
                className={`${direction === 'initial' ? 'harban-hero-up-3 ' : ''}text-[14.5px] sm:text-[17px] lg:text-[18.5px] leading-[1.45] text-[#1E293B] max-w-[38ch] mx-auto md:mx-0 mt-4 sm:mt-5`}
              >
                {slide.subtitle}
              </p>
            </div>

            {/* Stationary Shop & See All Products side-by-side on one line */}
            <div className="harban-hero-up-4 flex flex-nowrap items-center justify-center md:justify-start gap-3 sm:gap-4 mt-5 sm:mt-7">
              <button
                type="button"
                onClick={() => go(slide.target)}
                className="inline-flex items-center justify-center gap-2.5 min-h-[44px] sm:min-h-[48px] rounded-xl bg-[#1D5CAD] hover:bg-[#16467E] active:scale-[0.98] text-white font-display font-bold text-[15px] sm:text-[17px] px-7 sm:px-9 py-2.5 sm:py-3 shadow-[0_10px_24px_-6px_rgba(29,92,173,0.45)] transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1D5CAD]"
              >
                <ShoppingCart size={18} className="shrink-0" />
                <span>Shop</span>
              </button>

              <button
                type="button"
                onClick={() => go('all')}
                className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[48px] rounded-xl bg-white/80 hover:bg-white border border-[#CBD5E1] hover:border-[#0F1E31] text-[#0B1220] font-display font-bold text-[14px] sm:text-[16px] px-5 sm:px-6 py-2.5 sm:py-3 transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D5CAD]"
              >
                See All Products
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Fixed Bottom Feature Bar matching image_9c0e80c0.png — always 1 horizontal row */}
      <div className="relative z-20 max-w-7xl mx-auto px-3 sm:px-8 lg:px-10 pb-4 sm:pb-6">
        <div className="bg-[#F8F9FB]/95 rounded-2xl border border-[#E2E8F0] shadow-[0_6px_22px_-10px_rgba(12,27,46,0.08)] px-1.5 sm:px-6 py-2.5 sm:py-3.5 grid grid-cols-[1fr_1.05fr_1.28fr] sm:grid-cols-3 items-center divide-x divide-[#CBD5E1]/80">
          {HERO_FEATURES.map((label) => (
            <div
              key={label}
              className="flex items-center justify-center gap-1 sm:gap-2 py-0.5 px-1 sm:px-2 text-[9.5px] sm:text-[13.5px] lg:text-[14.5px] font-bold tracking-[-0.01em] sm:tracking-normal text-[#0B1220] min-w-0"
            >
              <CheckCircle2
                strokeWidth={2.2}
                className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px] text-[#1D5CAD] shrink-0"
              />
              <span className="whitespace-nowrap">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
