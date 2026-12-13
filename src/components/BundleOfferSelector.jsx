import { Check } from 'lucide-react'
import {
  calculateLineBundlePricing,
  getMaxBundleDiscountPct,
  isPrepaidEligible,
  normalizeOfferConfig,
} from '../lib/pricing'
import { formatINR, useShop } from '../store/shop'

export default function BundleOfferSelector({
  unitPrice,
  mrp,
  qty,
  maxStock = 99,
  onSelectQty,
  compact = false,
  offerConfig: offerConfigProp = null,
}) {
  const shop = useShop()
  const cfg = normalizeOfferConfig(offerConfigProp || shop?.offerConfig)
  const safeMax = typeof maxStock === 'number' ? Math.max(0, maxStock) : 99

  if (safeMax <= 0 || !cfg.bundleEnabled) return null

  const visibleTiers = cfg.tiers.filter((t) => t.enabled !== false)
  if (visibleTiers.length <= 1 && !visibleTiers.some((t) => t.discountPct > 0)) {
    return null
  }

  const maxPct = getMaxBundleDiscountPct(cfg)
  const showPrepaid = cfg.prepaidEnabled && cfg.prepaidDiscountInr > 0
  const popularTierIdx = visibleTiers.findIndex(
    (t) => t.minQty >= 2 && (t.badge || '').toLowerCase().includes('popular'),
  )
  const highlightBarIdx =
    popularTierIdx >= 0
      ? popularTierIdx
      : visibleTiers.findIndex((t) => t.minQty >= 2 && t.discountPct > 0)

  return (
    <div className={compact ? 'mt-4' : 'mt-6'}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-3">
        <div>
          <h3 className="font-display font-bold text-[14px] text-[#111317] tracking-tight">
            {cfg.heading}
          </h3>
          {cfg.subheading && (
            <p className="text-[12px] text-[#666D78] mt-0.5 leading-snug">
              {cfg.subheading}
            </p>
          )}
        </div>
        {(maxPct > 0 || showPrepaid) && (
          <div className="text-[11.5px] font-semibold text-[#8A641E] tabular-nums whitespace-nowrap">
            {maxPct > 0 ? `Up to ${maxPct}% OFF` : ''}
            {maxPct > 0 && showPrepaid ? ' · ' : ''}
            {showPrepaid ? `Rs. ${cfg.prepaidDiscountInr} Prepaid Bonus` : ''}
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {visibleTiers.map((tier, idx) => {
          const isLastTier = idx === visibleTiers.length - 1
          const nextTier = isLastTier ? null : visibleTiers[idx + 1]
          const isSelected = isLastTier
            ? qty >= tier.minQty
            : qty >= tier.minQty && (!nextTier || qty < nextTier.minQty)
          const effectiveDisplayQty =
            isLastTier && qty > tier.minQty ? qty : tier.minQty

          const calc = calculateLineBundlePricing(
            unitPrice,
            effectiveDisplayQty,
            mrp,
            cfg,
          )
          const unavailable = safeMax > 0 && tier.minQty > safeMax
          const mrpOffPct =
            calc.mrpTotal > calc.lineTotal
              ? Math.round(((calc.mrpTotal - calc.lineTotal) / calc.mrpTotal) * 100)
              : 0
          const showStrikethrough =
            calc.mrpTotal > calc.lineTotal
              ? calc.mrpTotal
              : calc.regularTotal > calc.lineTotal
                ? calc.regularTotal
                : 0
          const prepaidEligible =
            showPrepaid && isPrepaidEligible(calc.lineTotal, cfg)
          const prepaidOnlinePrice = prepaidEligible
            ? Math.max(0, calc.lineTotal - cfg.prepaidDiscountInr)
            : calc.lineTotal

          const showPrepaidStrip =
            !unavailable &&
            prepaidEligible &&
            (idx === highlightBarIdx || (isSelected && tier.minQty >= 2))

          const showBundleSelectedStrip =
            !unavailable &&
            !showPrepaidStrip &&
            isSelected &&
            tier.minQty >= 2 &&
            tier.discountPct > 0

          return (
            <button
              key={tier.id || tier.minQty}
              type="button"
              disabled={unavailable}
              onClick={() => onSelectQty(tier.minQty)}
              className={`group relative w-full text-left rounded-2xl overflow-hidden transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A65B] focus-visible:ring-offset-2 ${
                unavailable
                  ? 'border border-[#E5E7EB] bg-[#F5F6F8] opacity-50 cursor-not-allowed'
                  : isSelected
                    ? 'border border-[#C9A65B]/75 bg-gradient-to-b from-[#1A1E26] via-[#13161C] to-[#0E1015] text-white shadow-[0_14px_30px_-14px_rgba(14,16,21,0.62)] cursor-pointer'
                    : 'border border-[#E3E5EA] bg-white text-[#111317] hover:border-[#111317]/35 hover:shadow-[0_8px_20px_-12px_rgba(14,16,21,0.18)] cursor-pointer'
              }`}
            >
              {tier.badge && (
                <span
                  className={`absolute top-0 right-0 text-[9.5px] font-bold uppercase tracking-[0.13em] px-3 py-1 rounded-bl-xl whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#DFBF73] text-[#111317]'
                      : 'bg-[#15181F] text-[#E6CA82]'
                  }`}
                >
                  {tier.badge}
                </span>
              )}

              <div
                className={`flex items-center justify-between gap-3 ${
                  compact ? 'px-3.5 py-3' : 'px-4 py-3.5'
                } ${tier.badge ? 'pt-5 sm:pt-4' : ''}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-[20px] h-[20px] rounded-full border grid place-items-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-[#DFBF73] bg-[#DFBF73] text-[#111317]'
                        : 'border-[#C9CED6] bg-white text-transparent group-hover:border-[#111317]/50'
                    }`}
                  >
                    <Check size={12} strokeWidth={3} />
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span
                        className={`font-display font-bold text-[15px] tracking-tight ${
                          isSelected ? 'text-white' : 'text-[#111317]'
                        }`}
                      >
                        {isLastTier && qty > tier.minQty
                          ? `Buy ${qty}`
                          : tier.title}
                      </span>

                      {tier.discountPct > 0 ? (
                        <span
                          className={`text-[12px] font-semibold whitespace-nowrap ${
                            isSelected ? 'text-[#E6CA82]' : 'text-[#8A641E]'
                          }`}
                        >
                          · Extra {tier.discountPct}% OFF
                        </span>
                      ) : (
                        mrpOffPct > 0 && (
                          <span
                            className={`text-[12px] font-medium whitespace-nowrap ${
                              isSelected ? 'text-white/75' : 'text-[#666D78]'
                            }`}
                          >
                            · {mrpOffPct}% OFF MRP
                          </span>
                        )
                      )}
                    </div>

                    <p
                      className={`text-[12px] mt-0.5 truncate tabular-nums ${
                        isSelected ? 'text-white/65' : 'text-[#666D78]'
                      }`}
                    >
                      {unavailable
                        ? `Only ${safeMax} left in stock`
                        : tier.discountPct > 0
                          ? `${formatINR(calc.perUnitPrice)} / unit · Save ${formatINR(calc.bundleDiscount)} extra`
                          : tier.subtitle || 'Standard single unit'}
                    </p>
                  </div>
                </div>

                <div
                  className={`text-right shrink-0 tabular-nums ${
                    tier.badge ? 'pt-2.5' : ''
                  }`}
                >
                  <p
                    className={`font-display font-bold text-[16px] sm:text-[17px] tracking-tight leading-tight ${
                      isSelected ? 'text-white' : 'text-[#111317]'
                    }`}
                  >
                    {formatINR(calc.lineTotal)}
                  </p>
                  {showStrikethrough > calc.lineTotal && (
                    <p
                      className={`text-[12px] line-through mt-0.5 ${
                        isSelected ? 'text-white/40' : 'text-[#9CA3AF]'
                      }`}
                    >
                      {formatINR(showStrikethrough)}
                    </p>
                  )}
                </div>
              </div>

              {showPrepaidStrip && (
                <div
                  className={`px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] border-t ${
                    isSelected
                      ? 'border-white/10 bg-white/[0.045] text-white/80'
                      : 'border-[#ECE9E1] bg-[#FAF8F3] text-[#4A4338]'
                  }`}
                >
                  <span className="font-medium">
                    Extra Rs. {cfg.prepaidDiscountInr} Prepaid OFF
                    {cfg.freeExpressDeliveryBanner && calc.lineTotal >= 1500
                      ? ' · Free Express Delivery'
                      : ''}
                  </span>
                  <span
                    className={`font-bold tabular-nums whitespace-nowrap ${
                      isSelected ? 'text-[#E6CA82]' : 'text-[#8A641E]'
                    }`}
                  >
                    {formatINR(prepaidOnlinePrice)} online
                  </span>
                </div>
              )}

              {showBundleSelectedStrip && (
                <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] border-t border-white/10 bg-white/[0.045] text-white/80">
                  <span className="font-medium">
                    {tier.discountPct}% Bundle Savings Applied
                  </span>
                  <span className="font-bold text-[#E6CA82] tabular-nums whitespace-nowrap">
                    Save {formatINR(calc.bundleDiscount)}
                  </span>
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
