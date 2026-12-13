export const PREPAID_DISCOUNT_INR = 50
export const PREPAID_DISCOUNT_CODE = 'PREPAID50'

export interface BundleOfferTierConfig {
  id: string
  minQty: number
  qty: number
  discountPct: number
  code: string | null
  title: string
  badge: string | null
  subtitle: string
  enabled: boolean
}

export interface StoreOfferConfig {
  bundleEnabled: boolean
  heading: string
  subheading: string
  tiers: BundleOfferTierConfig[]
  prepaidEnabled: boolean
  prepaidDiscountInr: number
  prepaidCode: string
  prepaidMinOrder: number
  freeExpressDeliveryBanner: boolean
}

export type BundleTierSpec = BundleOfferTierConfig

export const BUNDLE_TIERS: readonly BundleOfferTierConfig[] = [
  {
    id: 'tier-1',
    minQty: 1,
    qty: 1,
    discountPct: 0,
    code: null,
    title: 'Buy 1',
    badge: null,
    subtitle: 'Standard single unit',
    enabled: true,
  },
  {
    id: 'tier-2',
    minQty: 2,
    qty: 2,
    discountPct: 10,
    code: 'BUNDLE10',
    title: 'Buy 2',
    badge: 'Most Popular',
    subtitle: 'Extra 10% Bundle OFF',
    enabled: true,
  },
  {
    id: 'tier-3',
    minQty: 3,
    qty: 3,
    discountPct: 15,
    code: 'BUNDLE15',
    title: 'Buy 3',
    badge: 'Best Value',
    subtitle: 'Extra 15% Bundle OFF · Max savings',
    enabled: true,
  },
] as const

export const DEFAULT_OFFER_CONFIG: StoreOfferConfig = {
  bundleEnabled: true,
  heading: 'Bundle & Save · Quantity Offer',
  subheading: 'Mix & match any 2 items (10% OFF) or any 3+ items (15% OFF)',
  tiers: BUNDLE_TIERS.map((t) => ({ ...t })),
  prepaidEnabled: true,
  prepaidDiscountInr: PREPAID_DISCOUNT_INR,
  prepaidCode: PREPAID_DISCOUNT_CODE,
  prepaidMinOrder: 0,
  freeExpressDeliveryBanner: true,
}

export function buildAutoOfferSubheading(
  tiers: readonly BundleOfferTierConfig[],
): string {
  const active = tiers
    .filter((t) => t.enabled !== false && t.minQty >= 2 && t.discountPct > 0)
    .sort((a, b) => a.minQty - b.minQty)
  if (active.length === 0) {
    return 'Select your preferred quantity pack below'
  }
  const parts = active.map((t, idx) => {
    const isLast = idx === active.length - 1 && active.length > 1
    const qtyText = isLast ? `${t.minQty}+` : `${t.minQty}`
    return `any ${qtyText} items (${t.discountPct}% OFF)`
  })
  if (parts.length === 1) return `Mix & match ${parts[0]}`
  return `Mix & match ${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}`
}

export function normalizeOfferConfig(
  raw?: Partial<StoreOfferConfig> | null,
): StoreOfferConfig {
  const src = raw && typeof raw === 'object' ? raw : {}
  const rawTiers = Array.isArray(src.tiers) && src.tiers.length > 0
    ? src.tiers
    : DEFAULT_OFFER_CONFIG.tiers

  const seenMinQty = new Set<number>()
  const normalizedTiers: BundleOfferTierConfig[] = []

  rawTiers.forEach((rawTier, idx) => {
    if (!rawTier || typeof rawTier !== 'object') return
    const minQty = Math.max(
      1,
      Math.min(50, Math.round(Number(rawTier.minQty ?? rawTier.qty) || 1)),
    )
    if (seenMinQty.has(minQty)) return
    seenMinQty.add(minQty)

    const discountPct =
      minQty === 1
        ? 0
        : Math.max(0, Math.min(90, Math.round(Number(rawTier.discountPct) || 0)))
    const rawCode = String(rawTier.code ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
    const code =
      discountPct > 0
        ? rawCode || `BUNDLE${discountPct}`
        : null
    const title = String(rawTier.title || '').trim() || `Buy ${minQty}`
    const rawBadge = String(rawTier.badge ?? '').trim()
    const badge = rawBadge || null
    const subtitle =
      String(rawTier.subtitle || '').trim() ||
      (discountPct > 0
        ? `Extra ${discountPct}% Bundle OFF`
        : 'Standard single unit')

    normalizedTiers.push({
      id: String(rawTier.id || `tier-${minQty}-${idx}`),
      minQty,
      qty: minQty,
      discountPct,
      code,
      title,
      badge,
      subtitle,
      enabled: minQty === 1 ? true : rawTier.enabled !== false,
    })
  })

  if (!seenMinQty.has(1)) {
    normalizedTiers.unshift({ ...BUNDLE_TIERS[0] })
  }

  normalizedTiers.sort((a, b) => a.minQty - b.minQty)

  const prepaidDiscountInr = Math.max(
    0,
    Math.min(
      5000,
      Math.round(
        src.prepaidDiscountInr !== undefined
          ? Number(src.prepaidDiscountInr) || 0
          : DEFAULT_OFFER_CONFIG.prepaidDiscountInr,
      ),
    ),
  )
  const rawPrepaidCode = String(src.prepaidCode ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
  const prepaidCode =
    rawPrepaidCode ||
    (prepaidDiscountInr === PREPAID_DISCOUNT_INR
      ? PREPAID_DISCOUNT_CODE
      : `PREPAID${prepaidDiscountInr}`)

  const prepaidMinOrder = Math.max(
    0,
    Math.min(100000, Math.round(Number(src.prepaidMinOrder) || 0)),
  )

  const heading =
    String(src.heading ?? '').trim() || DEFAULT_OFFER_CONFIG.heading
  const subheading =
    String(src.subheading ?? '').trim() ||
    buildAutoOfferSubheading(normalizedTiers)

  return {
    bundleEnabled: src.bundleEnabled !== false,
    heading,
    subheading,
    tiers: normalizedTiers,
    prepaidEnabled: src.prepaidEnabled !== false,
    prepaidDiscountInr,
    prepaidCode,
    prepaidMinOrder,
    freeExpressDeliveryBanner: src.freeExpressDeliveryBanner !== false,
  }
}

export interface PricingLineItemInput {
  price?: number | null
  unitPrice?: number | null
  mrp?: number | null
  qty?: number | null
}

export function isPrepaidPaymentMethod(method?: string | null): boolean {
  const m = String(method || '').trim().toLowerCase()
  if (!m || m.includes('cash on delivery') || m === 'cod') return false
  return (
    m.includes('razorpay') ||
    m.includes('prepaid') ||
    m.includes('online') ||
    m.includes('upi') ||
    m.includes('card') ||
    m.includes('netbanking')
  )
}

export function getEnabledBundleTiers(
  offerConfig?: Partial<StoreOfferConfig> | null,
): BundleOfferTierConfig[] {
  const cfg = normalizeOfferConfig(offerConfig)
  if (!cfg.bundleEnabled) return [cfg.tiers[0]]
  return cfg.tiers.filter((t) => t.enabled !== false)
}

export function getMaxBundleDiscountPct(
  offerConfig?: Partial<StoreOfferConfig> | null,
): number {
  const cfg = normalizeOfferConfig(offerConfig)
  if (!cfg.bundleEnabled) return 0
  return cfg.tiers
    .filter((t) => t.enabled !== false && t.discountPct > 0)
    .reduce((max, t) => Math.max(max, t.discountPct), 0)
}

export function getBundleTierForQty(
  qty: number,
  offerConfig?: Partial<StoreOfferConfig> | null,
): BundleOfferTierConfig {
  const cfg = normalizeOfferConfig(offerConfig)
  const cleanQty = Math.max(1, Math.floor(Number(qty) || 1))
  const baseTier = cfg.tiers[0] || BUNDLE_TIERS[0]
  if (!cfg.bundleEnabled) {
    return { ...baseTier, discountPct: 0, code: null }
  }
  const active = cfg.tiers.filter((t) => t.enabled !== false)
  let matched = baseTier
  for (const tier of active) {
    if (cleanQty >= tier.minQty) {
      matched = tier
    }
  }
  return matched
}

export function getNextBundleTierForQty(
  qty: number,
  offerConfig?: Partial<StoreOfferConfig> | null,
): BundleOfferTierConfig | null {
  const cfg = normalizeOfferConfig(offerConfig)
  if (!cfg.bundleEnabled) return null
  const cleanQty = Math.max(0, Math.floor(Number(qty) || 0))
  const current = cleanQty > 0 ? getBundleTierForQty(cleanQty, cfg) : null
  const currentPct = current ? current.discountPct : 0
  return (
    cfg.tiers.find(
      (t) =>
        t.enabled !== false &&
        t.minQty > cleanQty &&
        t.discountPct > currentPct,
    ) || null
  )
}

export function isPrepaidEligible(
  afterBundleSubtotal: number,
  offerConfig?: Partial<StoreOfferConfig> | null,
): boolean {
  const cfg = normalizeOfferConfig(offerConfig)
  if (!cfg.prepaidEnabled || cfg.prepaidDiscountInr <= 0) return false
  return (
    afterBundleSubtotal >= cfg.prepaidMinOrder &&
    afterBundleSubtotal > cfg.prepaidDiscountInr
  )
}

export function calculateLineBundlePricing(
  unitPrice: number,
  qty: number,
  mrp?: number | null,
  offerConfig?: Partial<StoreOfferConfig> | null,
) {
  const cleanUnit = Math.max(0, Math.round(Number(unitPrice) || 0))
  const cleanQty = Math.max(1, Math.floor(Number(qty) || 1))
  const cleanMrp = Math.max(cleanUnit, Math.round(Number(mrp) || 0))
  const tier = getBundleTierForQty(cleanQty, offerConfig)

  const regularTotal = cleanUnit * cleanQty
  const mrpTotal = cleanMrp * cleanQty
  const bundleDiscount =
    tier.discountPct > 0 && regularTotal > 0
      ? Math.round((regularTotal * tier.discountPct) / 100)
      : 0
  const lineTotal = Math.max(0, regularTotal - bundleDiscount)
  const perUnitPrice = cleanQty > 0 ? Math.round(lineTotal / cleanQty) : cleanUnit
  const totalSavedVsMrp = Math.max(0, mrpTotal - lineTotal)

  return {
    unitPrice: cleanUnit,
    qty: cleanQty,
    mrp: cleanMrp,
    discountPct: tier.discountPct,
    discountCode: tier.code,
    regularTotal,
    mrpTotal,
    bundleDiscount,
    lineTotal,
    perUnitPrice,
    totalSavedVsMrp,
  }
}

export function calculateCartOrderTotals(
  items: PricingLineItemInput[],
  paymentMethod?: string | null,
  shipping = 0,
  offerConfig?: Partial<StoreOfferConfig> | null,
) {
  const cfg = normalizeOfferConfig(offerConfig)
  const list = Array.isArray(items) ? items : []
  const cleanShipping = Math.max(0, Math.round(Number(shipping) || 0))

  let itemCount = 0
  let subtotal = 0

  for (const raw of list) {
    const unit = Math.max(0, Math.round(Number(raw.unitPrice ?? raw.price) || 0))
    const qty = Math.max(1, Math.floor(Number(raw.qty) || 1))
    itemCount += qty
    subtotal += unit * qty
  }

  const tier =
    itemCount > 0 ? getBundleTierForQty(itemCount, cfg) : cfg.tiers[0]
  const bundleDiscountPct = cfg.bundleEnabled ? tier.discountPct : 0
  const bundleDiscountAmount =
    bundleDiscountPct > 0 && subtotal > 0
      ? Math.round((subtotal * bundleDiscountPct) / 100)
      : 0
  const bundleCodes =
    bundleDiscountAmount > 0 && tier.code ? [tier.code] : ([] as string[])

  const afterBundleSubtotal = Math.max(0, subtotal - bundleDiscountAmount)
  const prepaid = isPrepaidPaymentMethod(paymentMethod)
  const prepaidDiscountAmount =
    prepaid && isPrepaidEligible(afterBundleSubtotal, cfg)
      ? cfg.prepaidDiscountInr
      : 0

  const codeParts = [
    ...bundleCodes,
    ...(prepaidDiscountAmount > 0 ? [cfg.prepaidCode] : []),
  ]
  const discountCode = codeParts.length > 0 ? codeParts.join('+') : null
  const discountAmount = bundleDiscountAmount + prepaidDiscountAmount
  const total = Math.max(0, subtotal - discountAmount + cleanShipping)

  return {
    itemCount,
    isPrepaid: prepaid,
    subtotal,
    bundleDiscountPct,
    bundleDiscountAmount,
    bundleCodes,
    afterBundleSubtotal,
    prepaidDiscountAmount,
    prepaidCode: cfg.prepaidCode,
    discountCode,
    discountAmount,
    shipping: cleanShipping,
    total,
  }
}

export function calculateOrderTotals(
  subtotal: number,
  paymentMethod?: string | null,
  shipping = 0,
  offerConfig?: Partial<StoreOfferConfig> | null,
) {
  const cfg = normalizeOfferConfig(offerConfig)
  const cleanSubtotal = Math.max(0, Math.round(Number(subtotal) || 0))
  const cleanShipping = Math.max(0, Math.round(Number(shipping) || 0))
  const prepaid = isPrepaidPaymentMethod(paymentMethod)
  const discountAmount =
    prepaid && isPrepaidEligible(cleanSubtotal, cfg) ? cfg.prepaidDiscountInr : 0
  const discountCode = discountAmount > 0 ? cfg.prepaidCode : null
  const total = Math.max(0, cleanSubtotal - discountAmount + cleanShipping)

  return {
    isPrepaid: prepaid,
    subtotal: cleanSubtotal,
    bundleDiscountAmount: 0,
    bundleCodes: [] as string[],
    afterBundleSubtotal: cleanSubtotal,
    prepaidDiscountAmount: discountAmount,
    discountCode,
    discountAmount,
    shipping: cleanShipping,
    total,
  }
}

export function formatDiscountLabel(code?: string | null): string {
  const raw = String(code || '').trim().toUpperCase()
  if (!raw) return 'Offer Discount'
  if (raw.includes('+') && (raw.includes('PREPAID') || raw.includes('ONLINE'))) {
    return `Bundle + Prepaid Off (${raw})`
  }
  if (raw.includes('PREPAID') || raw.includes('ONLINE')) {
    return `Prepaid Instant Off (${raw})`
  }
  if (raw.includes('BUNDLE')) return `Bundle Quantity Off (${raw})`
  return `Discount (${raw})`
}
