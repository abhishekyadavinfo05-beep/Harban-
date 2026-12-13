import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Eye,
  Gift,
  Layers,
  Pencil,
  Percent,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react'
import BundleOfferSelector from '../BundleOfferSelector'
import {
  DEFAULT_OFFER_CONFIG,
  buildAutoOfferSubheading,
  calculateCartOrderTotals,
  getMaxBundleDiscountPct,
  normalizeOfferConfig,
} from '../../lib/pricing'
import { matchesSearch } from '../../lib/search'
import { formatINR } from '../../store/shop'

const BADGE_PRESETS = ['', 'Most Popular', 'Best Value', 'Hot Deal', 'Mega Pack']
const DISCOUNT_PCT_PRESETS = [5, 10, 15, 20, 25]
const PREPAID_AMOUNT_PRESETS = [25, 50, 75, 100, 150]

function toDateInput(val) {
  if (!val) return ''
  const d = new Date(val)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}

function createEmptyDiscount() {
  return {
    id: null,
    code: '',
    description: '',
    discountType: 'percentage',
    value: 15,
    minOrderValue: 499,
    maxDiscount: '',
    usageLimitMode: 'unlimited',
    usageLimit: '',
    startsAt: '',
    expiresAt: '',
    isActive: true,
  }
}

function getDiscountLifecycle(d) {
  const now = Date.now()
  if (d.expiresAt && new Date(d.expiresAt).getTime() < now) return 'expired'
  if (d.startsAt && new Date(d.startsAt).getTime() > now) return 'scheduled'
  if (d.isActive === false) return 'disabled'
  return 'active'
}

export default function AdminDiscountsSection({
  discounts = [],
  orders = [],
  products = [],
  settings = null,
  selectedDiscountId = null,
  onClearSelectedDiscount,
  onSaveDiscount,
  onDeleteDiscount,
  onSaveSettings,
  onReload,
  pushToast,
}) {
  const [activeWorkspace, setActiveWorkspace] = useState(
    selectedDiscountId ? 'coupons' : 'offers',
  )
  const [offerConfig, setOfferConfig] = useState(() =>
    normalizeOfferConfig(settings?.offers),
  )
  const saveSeqRef = useRef(0)
  const pendingSavesRef = useRef(0)
  const [previewProductId, setPreviewProductId] = useState('')
  const [previewQty, setPreviewQty] = useState(2)

  // Simple inline Add / Edit state for Bundle Offers
  const [addingTier, setAddingTier] = useState(false)
  const [editingTierId, setEditingTierId] = useState(null)
  const [tierForm, setTierForm] = useState({
    minQty: 2,
    discountPct: 10,
    badge: 'Most Popular',
    title: '',
  })

  // Simple Prepaid inline draft
  const [prepaidDraft, setPrepaidDraft] = useState(() =>
    Number(normalizeOfferConfig(settings?.offers).prepaidDiscountInr) || 50,
  )

  // Collapsible advanced text & settings
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [advancedForm, setAdvancedForm] = useState(() => {
    const cfg = normalizeOfferConfig(settings?.offers)
    return {
      heading: cfg.heading,
      subheading: cfg.subheading,
      prepaidCode: cfg.prepaidCode,
      prepaidMinOrder: cfg.prepaidMinOrder,
      freeExpressDeliveryBanner: cfg.freeExpressDeliveryBanner,
    }
  })

  // Coupon codes workspace state
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [form, setForm] = useState(() => createEmptyDiscount())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  useEffect(() => {
    if (!settings?.offers || pendingSavesRef.current > 0) return
    const next = normalizeOfferConfig(settings.offers)
    setOfferConfig(next)
    setPrepaidDraft(next.prepaidDiscountInr)
    setAdvancedForm({
      heading: next.heading,
      subheading: next.subheading,
      prepaidCode: next.prepaidCode,
      prepaidMinOrder: next.prepaidMinOrder,
      freeExpressDeliveryBanner: next.freeExpressDeliveryBanner,
    })
  }, [settings?.offers])

  const activeProducts = useMemo(
    () => (Array.isArray(products) ? products.filter((p) => p.isActive !== false) : []),
    [products],
  )

  const previewProduct = useMemo(() => {
    if (activeProducts.length === 0) {
      return {
        id: 'sample',
        name: 'Beardo Ape-X Prime 3-in-1 Trimmer',
        price: 1149,
        mrp: 1499,
        stock: 25,
      }
    }
    return (
      activeProducts.find((p) => p.id === previewProductId) ||
      activeProducts.find((p) => p.id === 'beardo-apex-prime') ||
      activeProducts[0]
    )
  }, [activeProducts, previewProductId])

  // Live preview reflects in-progress edit / new offer before saving!
  const livePreviewConfig = useMemo(() => {
    const base = normalizeOfferConfig(offerConfig)
    let tiers = base.tiers.map((t) => ({ ...t }))

    if (editingTierId) {
      tiers = tiers.map((t) => {
        if (t.id !== editingTierId) return t
        const q = Math.max(2, Math.min(50, Math.round(Number(tierForm.minQty) || 2)))
        const pct = Math.max(1, Math.min(90, Math.round(Number(tierForm.discountPct) || 5)))
        const title = String(tierForm.title || '').trim() || `Buy ${q}`
        return {
          ...t,
          minQty: q,
          qty: q,
          discountPct: pct,
          code: `BUNDLE${pct}`,
          title,
          badge: String(tierForm.badge || '').trim() || null,
          subtitle: `Extra ${pct}% Bundle OFF`,
        }
      })
    } else if (addingTier) {
      const q = Math.max(2, Math.min(50, Math.round(Number(tierForm.minQty) || 2)))
      const pct = Math.max(1, Math.min(90, Math.round(Number(tierForm.discountPct) || 10)))
      const title = String(tierForm.title || '').trim() || `Buy ${q}`
      if (!tiers.some((t) => t.minQty === q)) {
        tiers.push({
          id: 'preview-new',
          minQty: q,
          qty: q,
          discountPct: pct,
          code: `BUNDLE${pct}`,
          title,
          badge: String(tierForm.badge || '').trim() || null,
          subtitle: `Extra ${pct}% Bundle OFF`,
          enabled: true,
        })
      }
    }

    return normalizeOfferConfig({
      ...base,
      tiers,
      subheading: buildAutoOfferSubheading(tiers),
      prepaidDiscountInr: Math.max(0, Math.round(Number(prepaidDraft) || 0)),
    })
  }, [offerConfig, editingTierId, addingTier, tierForm, prepaidDraft])

  const discountTiers = useMemo(
    () => (offerConfig.tiers || []).filter((t) => t.minQty >= 2),
    [offerConfig.tiers],
  )

  const persistOffers = async (nextConfigRaw, toastMessage) => {
    if (!onSaveSettings) return false
    const previous = offerConfig
    const clean = normalizeOfferConfig(nextConfigRaw)
    const seq = ++saveSeqRef.current
    pendingSavesRef.current += 1

    // Instant 0ms optimistic UI update
    setOfferConfig(clean)
    setPrepaidDraft(clean.prepaidDiscountInr)
    setAdvancedForm({
      heading: clean.heading,
      subheading: clean.subheading,
      prepaidCode: clean.prepaidCode,
      prepaidMinOrder: clean.prepaidMinOrder,
      freeExpressDeliveryBanner: clean.freeExpressDeliveryBanner,
    })

    try {
      await onSaveSettings({ offers: clean }, { silent: true })
      if (seq === saveSeqRef.current) {
        pushToast(toastMessage || 'Offer saved & live on website')
      }
      return true
    } catch (err) {
      if (seq === saveSeqRef.current) {
        setOfferConfig(previous)
        setPrepaidDraft(previous.prepaidDiscountInr)
        setAdvancedForm({
          heading: previous.heading,
          subheading: previous.subheading,
          prepaidCode: previous.prepaidCode,
          prepaidMinOrder: previous.prepaidMinOrder,
          freeExpressDeliveryBanner: previous.freeExpressDeliveryBanner,
        })
        pushToast(err instanceof Error ? err.message : 'Unable to save offer')
      }
      return false
    } finally {
      pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1)
    }
  }

  const openAddNewTier = () => {
    const existing = offerConfig.tiers || []
    const highestQty = existing.reduce((m, t) => Math.max(m, Number(t.minQty) || 1), 1)
    const highestPct = existing.reduce((m, t) => Math.max(m, Number(t.discountPct) || 0), 5)
    const nextQty = Math.min(50, highestQty + 1)
    const nextPct = Math.min(80, highestPct + 5)
    setEditingTierId(null)
    setTierForm({
      minQty: nextQty,
      discountPct: nextPct,
      badge: nextQty === 2 ? 'Most Popular' : nextQty === 3 ? 'Best Value' : 'Mega Pack',
      title: '',
    })
    setAddingTier(true)
    setActiveWorkspace('offers')
  }

  const openEditTier = (tier) => {
    setAddingTier(false)
    setEditingTierId(tier.id)
    setTierForm({
      minQty: tier.minQty,
      discountPct: tier.discountPct,
      badge: tier.badge || '',
      title: tier.title && tier.title !== `Buy ${tier.minQty}` ? tier.title : '',
    })
  }

  const cancelTierEditor = () => {
    setAddingTier(false)
    setEditingTierId(null)
  }

  const handleSaveTierForm = async (e) => {
    e.preventDefault()
    const cleanQty = Math.max(2, Math.min(50, Math.round(Number(tierForm.minQty) || 0)))
    const cleanPct = Math.max(1, Math.min(90, Math.round(Number(tierForm.discountPct) || 0)))

    const baseTiers = offerConfig.tiers || []
    const duplicate = baseTiers.find(
      (t) => t.minQty === cleanQty && t.id !== editingTierId,
    )
    if (duplicate) {
      pushToast(`Buy ${cleanQty} offer already exists. Click Edit on it or pick another quantity.`)
      return
    }

    const customTitle = String(tierForm.title || '').trim()
    const finalTitle = customTitle || `Buy ${cleanQty}`
    const finalBadge = String(tierForm.badge || '').trim() || null

    let nextTiers
    if (editingTierId) {
      nextTiers = baseTiers.map((t) =>
        t.id === editingTierId
          ? {
              ...t,
              minQty: cleanQty,
              qty: cleanQty,
              discountPct: cleanPct,
              code: `BUNDLE${cleanPct}`,
              title: finalTitle,
              badge: finalBadge,
              subtitle: `Extra ${cleanPct}% Bundle OFF`,
            }
          : t,
      )
    } else {
      nextTiers = [
        ...baseTiers,
        {
          id: `tier-${cleanQty}-${Date.now()}`,
          minQty: cleanQty,
          qty: cleanQty,
          discountPct: cleanPct,
          code: `BUNDLE${cleanPct}`,
          title: finalTitle,
          badge: finalBadge,
          subtitle: `Extra ${cleanPct}% Bundle OFF`,
          enabled: true,
        },
      ]
    }

    setAddingTier(false)
    setEditingTierId(null)
    void persistOffers(
      {
        ...offerConfig,
        bundleEnabled: true,
        tiers: nextTiers,
        subheading: buildAutoOfferSubheading(nextTiers),
      },
      editingTierId
        ? `Updated ${finalTitle} (${cleanPct}% OFF) live`
        : `Added ${finalTitle} (${cleanPct}% OFF) live`,
    )
  }

  const handleToggleBundleMaster = async () => {
    const nextEnabled = !offerConfig.bundleEnabled
    await persistOffers(
      { ...offerConfig, bundleEnabled: nextEnabled },
      nextEnabled ? 'Bundle offers turned ON' : 'Bundle offers paused',
    )
  }

  const handleToggleTier = async (tier) => {
    const nextEnabled = tier.enabled === false
    const nextTiers = (offerConfig.tiers || []).map((t) =>
      t.id === tier.id ? { ...t, enabled: nextEnabled } : t,
    )
    await persistOffers(
      {
        ...offerConfig,
        tiers: nextTiers,
        subheading: buildAutoOfferSubheading(nextTiers),
      },
      `${tier.title} ${nextEnabled ? 'enabled' : 'paused'}`,
    )
  }

  const handleDeleteTier = async (tier) => {
    const nextTiers = (offerConfig.tiers || []).filter((t) => t.id !== tier.id)
    if (editingTierId === tier.id) setEditingTierId(null)
    await persistOffers(
      {
        ...offerConfig,
        tiers: nextTiers,
        subheading: buildAutoOfferSubheading(nextTiers),
      },
      `Removed ${tier.title} offer`,
    )
  }

  const handleTogglePrepaid = async () => {
    const nextEnabled = !offerConfig.prepaidEnabled
    await persistOffers(
      { ...offerConfig, prepaidEnabled: nextEnabled },
      nextEnabled
        ? `Prepaid ₹${offerConfig.prepaidDiscountInr} OFF turned ON`
        : 'Prepaid instant offer paused',
    )
  }

  const handleSavePrepaidAmount = async (amountOverride) => {
    const amt = Math.max(
      0,
      Math.min(
        5000,
        Math.round(Number(amountOverride ?? prepaidDraft) || 0),
      ),
    )
    setPrepaidDraft(amt)
    await persistOffers(
      {
        ...offerConfig,
        prepaidEnabled: amt > 0,
        prepaidDiscountInr: amt,
        prepaidCode: `PREPAID${amt}`,
      },
      amt > 0
        ? `Prepaid discount set to ₹${amt} OFF live`
        : 'Prepaid discount turned off',
    )
  }

  const handleSaveAdvanced = async (e) => {
    e.preventDefault()
    await persistOffers(
      {
        ...offerConfig,
        heading: advancedForm.heading,
        subheading: advancedForm.subheading,
        prepaidCode: advancedForm.prepaidCode,
        prepaidMinOrder: Math.max(0, Number(advancedForm.prepaidMinOrder) || 0),
        freeExpressDeliveryBanner: advancedForm.freeExpressDeliveryBanner,
      },
      'Offer text & settings updated live',
    )
  }

  const handleResetDefaults = async () => {
    cancelTierEditor()
    await persistOffers(
      {
        ...DEFAULT_OFFER_CONFIG,
        tiers: DEFAULT_OFFER_CONFIG.tiers.map((t) => ({ ...t })),
      },
      'Restored default offers (Buy 2: 10% · Buy 3: 15% · ₹50 Prepaid)',
    )
  }

  const stats = useMemo(() => {
    let active = 0
    let scheduled = 0
    let expired = 0
    let disabled = 0
    for (const d of discounts) {
      const life = getDiscountLifecycle(d)
      if (life === 'active') active++
      else if (life === 'scheduled') scheduled++
      else if (life === 'expired') expired++
      else disabled++
    }
    const totalGiven = orders
      .filter((o) => !o.cancelled && o.orderStatus !== 'cancelled')
      .reduce((s, o) => s + (Number(o.discountAmount) || 0), 0)
    const totalRedemptions = discounts.reduce(
      (s, d) => s + (Number(d.usedCount) || 0),
      0,
    )
    const enabledBundleTiers = (offerConfig.tiers || []).filter(
      (t) => t.enabled !== false && t.minQty >= 2 && t.discountPct > 0,
    ).length
    const maxBundlePct = getMaxBundleDiscountPct(offerConfig)
    return {
      total: discounts.length,
      active,
      scheduled,
      expired,
      disabled,
      totalGiven,
      totalRedemptions,
      enabledBundleTiers,
      maxBundlePct,
    }
  }, [discounts, orders, offerConfig])

  const filtered = useMemo(() => {
    return discounts.filter((d) => {
      const life = getDiscountLifecycle(d)
      if (statusFilter !== 'all' && life !== statusFilter) return false
      if (typeFilter !== 'all' && (d.discountType || 'percentage') !== typeFilter)
        return false
      return matchesSearch(search, d.code, d.description, d.discountType, d.value)
    })
  }, [discounts, search, statusFilter, typeFilter])

  const resetForm = () => {
    setFormError('')
    setForm(createEmptyDiscount())
  }

  const openEdit = (d) => {
    setActiveWorkspace('coupons')
    setFormError('')
    setForm({
      id: d.id,
      code: d.code || '',
      description: d.description || '',
      discountType: d.discountType === 'fixed' ? 'fixed' : 'percentage',
      value: Number(d.value) || 10,
      minOrderValue: Number(d.minOrderValue) || 0,
      maxDiscount: d.maxDiscount ? String(d.maxDiscount) : '',
      usageLimitMode: d.usageLimit ? 'limited' : 'unlimited',
      usageLimit: d.usageLimit ? String(d.usageLimit) : '50',
      startsAt: toDateInput(d.startsAt),
      expiresAt: toDateInput(d.expiresAt),
      isActive: d.isActive !== false,
    })
  }

  useEffect(() => {
    if (!selectedDiscountId) return
    const target = discounts.find((d) => d.id === selectedDiscountId)
    if (target) openEdit(target)
    onClearSelectedDiscount?.()
  }, [selectedDiscountId, discounts, onClearSelectedDiscount])

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let suffix = ''
    for (let i = 0; i < 4; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)]
    }
    setForm((prev) => ({ ...prev, code: `HARBAN${suffix}` }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setFormError('')
    try {
      await onSaveDiscount({
        id: form.id || undefined,
        code: form.code,
        description: form.description,
        discountType: form.discountType,
        value: Number(form.value),
        minOrderValue: Number(form.minOrderValue) || 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
        usageLimit:
          form.usageLimitMode === 'limited' && form.usageLimit
            ? Number(form.usageLimit)
            : null,
        startsAt: form.startsAt || null,
        expiresAt: form.expiresAt || null,
        isActive: form.isActive,
      })
      resetForm()
      await onReload()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save discount'
      setFormError(msg)
      pushToast(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (d) => {
    try {
      await onSaveDiscount({
        id: d.id,
        code: d.code,
        description: d.description || '',
        discountType: d.discountType,
        value: d.value,
        minOrderValue: d.minOrderValue || 0,
        maxDiscount: d.maxDiscount ?? null,
        usageLimit: d.usageLimit ?? null,
        startsAt: d.startsAt || null,
        expiresAt: d.expiresAt || null,
        isActive: d.isActive === false,
      })
      await onReload()
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Status update failed')
    }
  }

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    try {
      await onDeleteDiscount(confirmDelete.id)
      if (form.id === confirmDelete.id) resetForm()
      setConfirmDelete(null)
      await onReload()
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Delete failed')
      setConfirmDelete(null)
    }
  }

  const handleExportCsv = () => {
    const header = [
      'Code',
      'Status',
      'Type',
      'Value',
      'MinOrderValue',
      'MaxDiscount',
      'UsageLimit',
      'UsedCount',
      'StartsAt',
      'ExpiresAt',
      'Description',
    ]
    const rows = filtered.map((d) => [
      d.code,
      getDiscountLifecycle(d),
      d.discountType,
      d.value,
      d.minOrderValue ?? 0,
      d.maxDiscount ?? '',
      d.usageLimit ?? '',
      d.usedCount ?? 0,
      toDateInput(d.startsAt),
      toDateInput(d.expiresAt),
      d.description || '',
    ])
    const csv = [header, ...rows]
      .map((line) =>
        line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `HARBAN-Discounts-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    pushToast(`Exported ${filtered.length} discount(s)`)
  }

  const simSample = useMemo(() => {
    const pPrice = Number(previewProduct?.price) || 1149
    const qtys = Array.from(
      new Set([
        1,
        ...livePreviewConfig.tiers
          .filter((t) => t.enabled !== false && t.minQty >= 2)
          .map((t) => t.minQty),
      ]),
    )
      .sort((a, b) => a - b)
      .slice(0, 4)

    return qtys.map((count) => {
      const items = [{ unitPrice: pPrice, qty: count }]
      const cod = calculateCartOrderTotals(
        items,
        'Cash on Delivery',
        0,
        livePreviewConfig,
      )
      const prepaid = calculateCartOrderTotals(
        items,
        'Razorpay Online',
        0,
        livePreviewConfig,
      )
      return { count, cod, prepaid }
    })
  }, [previewProduct?.price, livePreviewConfig])

  const renderTierEditorForm = (isNew) => (
    <form
      onSubmit={handleSaveTierForm}
      className="rounded-2xl border-2 border-[#16181A] bg-[#FAF9F6] p-4 space-y-3.5"
    >
      <div className="flex items-center justify-between">
        <p className="font-display font-bold text-[14px] text-[#111315]">
          {isNew ? 'Create New Bundle Offer' : `Edit Buy ${tierForm.minQty} Offer`}
        </p>
        <button
          type="button"
          onClick={cancelTierEditor}
          className="text-[#6B7078] hover:text-[#111315] p-1 rounded-lg cursor-pointer"
          aria-label="Close"
        >
          <X size={15} />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11.5px] font-semibold text-[#374151] mb-1">
            Minimum Items *
          </label>
          <input
            type="number"
            min="2"
            max="50"
            required
            value={tierForm.minQty}
            onChange={(e) =>
              setTierForm((prev) => ({ ...prev, minQty: e.target.value }))
            }
            placeholder="e.g. 2"
            className="w-full bg-white border border-[#D8DCE2] rounded-xl px-3 py-2 text-[14px] font-bold tabular-nums outline-none focus:border-[#16181A]"
          />
          <p className="text-[10.5px] text-[#6B7078] mt-1">
            Any {tierForm.minQty || 2}+ products in cart
          </p>
        </div>

        <div>
          <label className="block text-[11.5px] font-semibold text-[#374151] mb-1">
            Discount (% OFF) *
          </label>
          <input
            type="number"
            min="1"
            max="90"
            required
            value={tierForm.discountPct}
            onChange={(e) =>
              setTierForm((prev) => ({ ...prev, discountPct: e.target.value }))
            }
            placeholder="e.g. 10"
            className="w-full bg-white border border-[#D8DCE2] rounded-xl px-3 py-2 text-[14px] font-bold tabular-nums outline-none focus:border-[#16181A]"
          />
          <div className="flex flex-wrap gap-1 mt-1.5">
            {DISCOUNT_PCT_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() =>
                  setTierForm((prev) => ({ ...prev, discountPct: pct }))
                }
                className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded border cursor-pointer ${
                  Number(tierForm.discountPct) === pct
                    ? 'bg-[#16181A] text-white border-[#16181A]'
                    : 'bg-white text-[#4B5563] border-[#E2E4E8] hover:bg-[#F3F4F6]'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label className="block text-[11.5px] font-semibold text-[#374151] mb-1">
            Highlight Tag
          </label>
          <select
            value={BADGE_PRESETS.includes(tierForm.badge) ? tierForm.badge : '__custom'}
            onChange={(e) => {
              const v = e.target.value
              setTierForm((prev) => ({
                ...prev,
                badge: v === '__custom' ? prev.badge || 'Special' : v,
              }))
            }}
            className="w-full bg-white border border-[#D8DCE2] rounded-xl px-3 py-2 text-[13px] font-medium text-[#111315] outline-none focus:border-[#16181A] cursor-pointer"
          >
            <option value="">No Tag</option>
            <option value="Most Popular">Most Popular</option>
            <option value="Best Value">Best Value</option>
            <option value="Hot Deal">Hot Deal</option>
            <option value="Mega Pack">Mega Pack</option>
            {!BADGE_PRESETS.includes(tierForm.badge) && tierForm.badge && (
              <option value="__custom">{tierForm.badge}</option>
            )}
          </select>
          <p className="text-[10.5px] text-[#6B7078] mt-1">
            Shown on top-right corner
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={cancelTierEditor}
          className="px-3.5 py-2 text-[12.5px] font-semibold text-[#4B5563] bg-white border border-[#E2E4E8] hover:bg-[#F3F4F6] rounded-xl cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-semibold bg-[#16181A] hover:bg-[#272A2E] text-white rounded-xl cursor-pointer"
        >
          <Check size={14} />
          {isNew ? 'Add & Publish Offer' : 'Save & Publish'}
        </button>
      </div>
    </form>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-[22px] text-[#111315] tracking-tight leading-tight">
            Discounts &amp; Offers
          </h1>
          <p className="text-[13px] text-[#6B7078] mt-0.5">
            Add, edit, or pause your Bundle &amp; Prepaid offers — changes go live instantly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#F1F2F4] p-1 rounded-xl border border-[#E2E4E8]">
            <button
              type="button"
              onClick={() => setActiveWorkspace('offers')}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeWorkspace === 'offers'
                  ? 'bg-[#16181A] text-white shadow-2xs'
                  : 'text-[#4B5563] hover:text-[#111315]'
              }`}
            >
              <Layers size={13} />
              Store Offers
            </button>
            <button
              type="button"
              onClick={() => setActiveWorkspace('coupons')}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeWorkspace === 'coupons'
                  ? 'bg-[#16181A] text-white shadow-2xs'
                  : 'text-[#4B5563] hover:text-[#111315]'
              }`}
            >
              <Tag size={13} />
              Coupon Codes ({stats.total})
            </button>
          </div>

          {activeWorkspace === 'offers' ? (
            <button
              type="button"
              onClick={openAddNewTier}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold bg-[#16181A] hover:bg-[#272A2E] text-white px-4 py-2 rounded-xl shadow-xs cursor-pointer transition whitespace-nowrap"
            >
              <Plus size={14} /> New Offer
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold bg-white border border-[#E2E4E8] hover:bg-[#F7F8FA] text-[#111315] px-3.5 py-2 rounded-xl shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <Download size={14} className="text-[#4B5563]" /> Export
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold bg-[#16181A] hover:bg-[#272A2E] text-white px-4 py-2 rounded-xl shadow-xs cursor-pointer transition whitespace-nowrap"
              >
                <Plus size={14} /> Create Coupon
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Clean Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-4 shadow-2xs flex items-start gap-3">
          <span
            className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
              offerConfig.bundleEnabled
                ? 'bg-[#E5FC6B] text-[#141700]'
                : 'bg-[#F3F4F6] text-[#6B7078]'
            }`}
          >
            <Layers size={18} />
          </span>
          <div>
            <p className="text-[12px] font-medium text-[#6B7078]">Bundle Offers</p>
            <p className="font-display font-bold text-[20px] text-[#111315] mt-0.5 tabular-nums">
              {offerConfig.bundleEnabled ? `${stats.enabledBundleTiers} Active` : 'Paused'}
            </p>
            <p className="text-[11px] text-[#6B7078] mt-0.5">
              Up to {stats.maxBundlePct}% OFF
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-4 shadow-2xs flex items-start gap-3">
          <span
            className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
              offerConfig.prepaidEnabled && offerConfig.prepaidDiscountInr > 0
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : 'bg-[#F3F4F6] text-[#6B7078]'
            }`}
          >
            <Gift size={18} />
          </span>
          <div>
            <p className="text-[12px] font-medium text-[#6B7078]">Prepaid Bonus</p>
            <p className="font-display font-bold text-[20px] text-[#111315] mt-0.5 tabular-nums">
              {offerConfig.prepaidEnabled
                ? `${formatINR(offerConfig.prepaidDiscountInr)} OFF`
                : 'Paused'}
            </p>
            <p className="text-[11px] text-[#6B7078] mt-0.5">
              On online Razorpay pay
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-4 shadow-2xs flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#F3F4F6] text-[#111315] grid place-items-center shrink-0">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <p className="text-[12px] font-medium text-[#6B7078]">Coupon Codes</p>
            <p className="font-display font-bold text-[20px] text-[#111315] mt-0.5 tabular-nums">
              {stats.active} / {stats.total}
            </p>
            <p className="text-[11px] text-[#6B7078] mt-0.5">
              {stats.totalRedemptions} redemptions
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-4 shadow-2xs flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#F3F4F6] text-[#111315] grid place-items-center shrink-0">
            <CreditCard size={18} />
          </span>
          <div>
            <p className="text-[12px] font-medium text-[#6B7078]">Total Discount Given</p>
            <p className="font-display font-bold text-[20px] text-[#111315] mt-0.5 tabular-nums">
              {formatINR(stats.totalGiven)}
            </p>
            <p className="text-[11px] text-[#6B7078] mt-0.5">Across orders</p>
          </div>
        </div>
      </div>

      {activeWorkspace === 'offers' ? (
        <div className="grid xl:grid-cols-[1.1fr_0.9fr] gap-4 items-start">
          {/* Left Column: Simple, Action-First Offer Manager */}
          <div className="space-y-4">
            {/* 1. Bundle Offers Card */}
            <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAECF0]">
                <div>
                  <h2 className="font-display font-bold text-[16px] text-[#111315]">
                    Bundle Offers (Buy More, Save More)
                  </h2>
                  <p className="text-[12px] text-[#6B7078] mt-0.5">
                    Works automatically on Product Page, Cart &amp; Checkout for any mix of items.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleToggleBundleMaster}
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                      offerConfig.bundleEnabled
                        ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                        : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563]'
                    }`}
                  >
                    {offerConfig.bundleEnabled ? 'Active (ON)' : 'Paused (OFF)'}
                  </button>
                  <button
                    type="button"
                    onClick={openAddNewTier}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-[#16181A] hover:bg-[#272A2E] text-white px-3.5 py-1.5 rounded-xl cursor-pointer transition whitespace-nowrap"
                  >
                    <Plus size={13} /> Add New Offer
                  </button>
                </div>
              </div>

              {/* Inline New Offer Form */}
              {addingTier && renderTierEditorForm(true)}

              {/* Simple Offer List */}
              {discountTiers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D1D5DB] bg-[#F9FAFB] p-6 text-center space-y-2.5">
                  <p className="font-display font-bold text-[14px] text-[#111315]">
                    No bundle offers added yet
                  </p>
                  <p className="text-[12px] text-[#6B7078]">
                    Click &ldquo;Add New Offer&rdquo; to create a Buy 2 or Buy 3 discount in 10 seconds.
                  </p>
                  <button
                    type="button"
                    onClick={openAddNewTier}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-[#16181A] text-white px-4 py-2 rounded-xl cursor-pointer"
                  >
                    <Plus size={13} /> Add First Offer
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {discountTiers.map((tier) => {
                    const isEditing = editingTierId === tier.id
                    if (isEditing) {
                      return <div key={tier.id}>{renderTierEditorForm(false)}</div>
                    }
                    const isOn = tier.enabled !== false
                    return (
                      <div
                        key={tier.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition ${
                          isOn
                            ? 'bg-[#FAFAFB] border-[#E2E4E8]'
                            : 'bg-[#F5F6F8] border-[#E5E7EB] opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={isOn}
                            onChange={() => handleToggleTier(tier)}
                            className="w-4 h-4 accent-[#16181A] cursor-pointer shrink-0"
                            title={isOn ? 'Pause this offer' : 'Turn ON this offer'}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="font-display font-bold text-[14.5px] text-[#111315]">
                                {tier.title}
                              </span>
                              <span className="text-[13px] font-bold text-[#8A641E] tabular-nums">
                                · {tier.discountPct}% OFF
                              </span>
                              {tier.badge && (
                                <span className="text-[11.5px] font-medium text-[#6B7078]">
                                  · {tier.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#6B7078] mt-0.5">
                              Applies on any {tier.minQty}+ items in cart
                              {!isOn ? ' · Paused' : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditTier(tier)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E2E4E8] hover:border-[#16181A] text-[12px] font-semibold text-[#111315] cursor-pointer transition"
                          >
                            <Pencil size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTier(tier)}
                            className="w-8 h-8 rounded-xl border border-[#FECDD3] bg-white hover:bg-[#FFF5F6] grid place-items-center text-[#E11D48] cursor-pointer transition"
                            title={`Delete ${tier.title}`}
                            aria-label={`Delete ${tier.title}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* 2. Simple Prepaid Instant Discount Card */}
            <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-5 shadow-2xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAECF0]">
                <div>
                  <h2 className="font-display font-bold text-[16px] text-[#111315]">
                    Prepaid Online Discount
                  </h2>
                  <p className="text-[12px] text-[#6B7078] mt-0.5">
                    Extra flat ₹ OFF when customer pays online via Razorpay / UPI / Card.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleTogglePrepaid}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                    offerConfig.prepaidEnabled
                      ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                      : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563]'
                  }`}
                >
                  {offerConfig.prepaidEnabled ? 'Active (ON)' : 'Paused (OFF)'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[140px] max-w-[200px]">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-bold text-[#6B7078]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="5000"
                    value={prepaidDraft}
                    onChange={(e) => setPrepaidDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleSavePrepaidAmount(prepaidDraft)
                      }
                    }}
                    className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl pl-8 pr-3 py-2 text-[14px] font-bold tabular-nums outline-none focus:border-[#16181A]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSavePrepaidAmount(prepaidDraft)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-semibold bg-[#16181A] hover:bg-[#272A2E] text-white rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <Save size={13} /> Save ₹ OFF
                </button>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PREPAID_AMOUNT_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleSavePrepaidAmount(amt)}
                      className={`px-2.5 py-1.5 rounded-lg text-[12px] font-semibold border cursor-pointer transition tabular-nums ${
                        offerConfig.prepaidEnabled &&
                        Number(offerConfig.prepaidDiscountInr) === amt
                          ? 'bg-[#16181A] text-white border-[#16181A]'
                          : 'bg-white text-[#374151] border-[#E2E4E8] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Optional Collapsible Advanced Text & Reset */}
            <div className="bg-white rounded-[18px] border border-[#E2E4E8] shadow-2xs overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-[#FAFAFB] transition"
              >
                <div>
                  <p className="font-display font-bold text-[13.5px] text-[#111315]">
                    More Options (Heading Text, Min Spend &amp; Reset)
                  </p>
                  <p className="text-[11.5px] text-[#6B7078]">
                    Optional — change offer title, minimum order for prepaid, or reset defaults.
                  </p>
                </div>
                {showAdvanced ? (
                  <ChevronUp size={16} className="text-[#6B7078] shrink-0" />
                ) : (
                  <ChevronDown size={16} className="text-[#6B7078] shrink-0" />
                )}
              </button>

              {showAdvanced && (
                <form
                  onSubmit={handleSaveAdvanced}
                  className="px-5 pb-5 pt-2 border-t border-[#EAECF0] space-y-3.5"
                >
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                        Offer Heading
                      </label>
                      <input
                        value={advancedForm.heading}
                        onChange={(e) =>
                          setAdvancedForm((p) => ({ ...p, heading: e.target.value }))
                        }
                        className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl px-3 py-2 text-[13px] outline-none focus:border-[#16181A]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                        Prepaid Min Order (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={advancedForm.prepaidMinOrder}
                        onChange={(e) =>
                          setAdvancedForm((p) => ({
                            ...p,
                            prepaidMinOrder: e.target.value,
                          }))
                        }
                        className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl px-3 py-2 text-[13px] tabular-nums outline-none focus:border-[#16181A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                      Offer Subheading
                    </label>
                    <input
                      value={advancedForm.subheading}
                      onChange={(e) =>
                        setAdvancedForm((p) => ({ ...p, subheading: e.target.value }))
                      }
                      className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl px-3 py-2 text-[13px] outline-none focus:border-[#16181A]"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-[12px] font-medium text-[#374151] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={advancedForm.freeExpressDeliveryBanner !== false}
                      onChange={(e) =>
                        setAdvancedForm((p) => ({
                          ...p,
                          freeExpressDeliveryBanner: e.target.checked,
                        }))
                      }
                      className="accent-[#16181A]"
                    />
                    Show Free Express Delivery text on ₹1,500+ packs
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAECF0]">
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-white border border-[#E2E4E8] hover:bg-[#F7F8FA] text-[#374151] px-3 py-2 rounded-xl cursor-pointer"
                    >
                      <RotateCcw size={13} /> Reset to Default Offers
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold bg-[#16181A] hover:bg-[#272A2E] text-white px-4 py-2 rounded-xl cursor-pointer"
                    >
                      <Save size={13} /> Save Text Options
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Live Storefront Preview & Price Simulation */}
          <div className="bg-white rounded-[18px] border border-[#E2E4E8] p-5 shadow-2xs space-y-4 xl:sticky xl:top-20">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAECF0]">
              <h3 className="font-display font-bold text-[15px] text-[#111315] flex items-center gap-2">
                <Eye size={15} className="text-[#111315]" />
                Live Customer Preview
              </h3>
              {activeProducts.length > 0 && (
                <select
                  value={previewProduct?.id || ''}
                  onChange={(e) => setPreviewProductId(e.target.value)}
                  className="bg-[#F7F8FA] border border-[#E2E4E8] rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium text-[#111315] max-w-[190px] outline-none cursor-pointer"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatINR(p.price)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {livePreviewConfig.bundleEnabled &&
            livePreviewConfig.tiers.some((t) => t.enabled !== false && t.minQty >= 2) ? (
              <div className="rounded-2xl bg-[#F9FAFB] border border-[#EAECF0] p-3.5">
                <BundleOfferSelector
                  unitPrice={previewProduct.price}
                  mrp={previewProduct.mrp}
                  qty={previewQty}
                  maxStock={previewProduct.stock ?? 25}
                  onSelectQty={(q) => setPreviewQty(q)}
                  offerConfig={livePreviewConfig}
                  compact
                />
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F9FAFB] border border-dashed border-[#D1D5DB] p-6 text-center space-y-1.5">
                <p className="font-semibold text-[13px] text-[#111315]">
                  Bundle Offers are currently OFF
                </p>
                <p className="text-[12px] text-[#6B7078]">
                  Turn ON Bundle Offers or add a tier on the left to show it to customers.
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-[#EAECF0] bg-[#F7F8FA] p-3.5 space-y-2">
              <p className="text-[11.5px] font-bold text-[#111315]">
                Customer Final Price ({previewProduct.name})
              </p>
              <div className="space-y-1.5 text-[12px]">
                {simSample.map(({ count, cod, prepaid }) => (
                  <div
                    key={count}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E2E4E8] rounded-xl px-3 py-2"
                  >
                    <div>
                      <span className="font-bold text-[#111315]">
                        {count} {count === 1 ? 'Item' : 'Items'}
                      </span>
                      {cod.bundleDiscountPct > 0 && (
                        <span className="ml-1.5 text-[11px] font-bold text-[#8A641E]">
                          · {cod.bundleDiscountPct}% OFF
                        </span>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-[#4B5563]">
                        COD: <strong className="text-[#111315]">{formatINR(cod.total)}</strong>
                      </span>
                      <span className="mx-1.5 text-[#D1D5DB]">|</span>
                      <span className="text-emerald-700">
                        Online: <strong>{formatINR(prepaid.total)}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Split Workspace: Coupon Codes Table Left, Sticky Create/Edit Panel Right */
        <div className="grid xl:grid-cols-[1fr_360px] gap-4 items-start">
          <div className="bg-white rounded-[18px] border border-[#E2E4E8] overflow-hidden shadow-2xs">
            <div className="px-4 pt-1 border-b border-[#E2E4E8] flex items-center gap-5 overflow-x-auto text-[12.5px]">
              {[
                { id: 'all', label: `All Discounts (${stats.total})` },
                { id: 'active', label: `Active (${stats.active})` },
                { id: 'scheduled', label: `Scheduled (${stats.scheduled})` },
                { id: 'expired', label: `Expired (${stats.expired})` },
                { id: 'disabled', label: `Disabled (${stats.disabled})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusFilter(t.id)}
                  className={`py-3 border-b-2 transition cursor-pointer whitespace-nowrap ${
                    statusFilter === t.id
                      ? 'border-[#16181A] text-[#111315] font-semibold'
                      : 'border-transparent text-[#6B7078] hover:text-[#111315] font-medium'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-3.5 border-b border-[#EAECF0] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2 flex-1 min-w-[200px]">
                <Search size={14} className="text-[#9CA3AF] shrink-0" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search discount code or description..."
                  className="bg-transparent outline-none text-[12.5px] text-[#111827] placeholder:text-[#9CA3AF] w-full"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-white border border-[#E5E7EB] rounded-xl px-3 py-2 text-[12px] font-medium text-[#374151] outline-none cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
            </div>

            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="font-display font-bold text-[15px] text-[#111827]">
                  No discount codes match
                </p>
                <p className="text-[12.5px] text-[#6B7280] max-w-sm mx-auto">
                  Create a percentage or flat INR coupon on the right panel to reward HARBAN shoppers.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-[#F9FAFB] text-[#6B7280] font-medium border-b border-[#EAECF0]">
                    <tr>
                      <th className="py-3 px-4">Code &amp; Rule</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3">Discount</th>
                      <th className="py-3 px-3">Usage / Limit</th>
                      <th className="py-3 px-3">Validity</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF0]">
                    {filtered.map((d) => {
                      const life = getDiscountLifecycle(d)
                      const badge =
                        life === 'active'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : life === 'scheduled'
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : life === 'expired'
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : 'bg-[#F3F4F6] text-[#4B5563]'

                      return (
                        <tr
                          key={d.id}
                          className={`hover:bg-[#F7F8FA] ${
                            form.id === d.id ? 'bg-[#F7F8FA]' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <p className="font-bold text-[#111315] font-mono">{d.code}</p>
                            <p className="text-[11px] text-[#6B7078] mt-0.5 truncate max-w-[200px]">
                              {d.minOrderValue > 0 ? `Min ${formatINR(d.minOrderValue)}` : 'No min spend'}
                              {d.description ? ` · ${d.description}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F1F2F4] text-[#111315] border border-[#E2E4E8]">
                              {d.discountType === 'fixed' ? 'Fixed INR' : 'Percentage'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-bold text-[#111827] tabular-nums whitespace-nowrap">
                            {d.discountType === 'fixed' ? formatINR(d.value) : `${d.value}% OFF`}
                            {d.maxDiscount && d.discountType !== 'fixed' && (
                              <span className="block text-[10.5px] font-normal text-[#6B7280]">
                                Up to {formatINR(d.maxDiscount)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 tabular-nums whitespace-nowrap text-[#374151]">
                            <span className="font-bold">{d.usedCount ?? 0}</span>
                            <span className="text-[#9CA3AF]">
                              {' '}
                              / {d.usageLimit ? d.usageLimit : '∞'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[11px] text-[#6B7280] whitespace-nowrap">
                            {d.startsAt || d.expiresAt ? (
                              <>
                                {d.startsAt ? toDateInput(d.startsAt) : 'Now'} →{' '}
                                {d.expiresAt ? toDateInput(d.expiresAt) : 'No expiry'}
                              </>
                            ) : (
                              'Always valid'
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(d)}
                              title="Click to toggle active state"
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md capitalize cursor-pointer ${badge}`}
                            >
                              {life}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(d)}
                                className="w-7 h-7 rounded-lg border border-[#E5E7EB] hover:bg-[#F3F4F6] grid place-items-center text-[#4B5563] cursor-pointer"
                                title="Edit discount"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(d)}
                                className="w-7 h-7 rounded-lg border border-[#FECDD3] hover:bg-[#FFF5F6] grid place-items-center text-[#E11D48] cursor-pointer"
                                title="Delete discount"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Sticky Create / Edit Discount Form */}
          <form
            onSubmit={handleSave}
            className="bg-white rounded-[18px] border border-[#E2E4E8] p-5 space-y-3.5 shadow-2xs xl:sticky xl:top-20"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E4E8]">
              <h2 className="font-display font-bold text-[15px] text-[#111315] flex items-center gap-2">
                <Percent size={15} className="text-[#16181A]" />
                {form.id ? `Edit ${form.code}` : 'Create Discount'}
              </h2>
              {form.id && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[12px] font-semibold text-[#111315] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {formError && (
              <div className="bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] text-[12px] font-semibold px-3 py-2 rounded-xl">
                {formError}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#374151]">
                  Discount Code *
                </label>
                <button
                  type="button"
                  onClick={generateCode}
                  className="text-[11px] font-semibold text-[#111315] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles size={11} /> Generate
                </button>
              </div>
              <input
                required
                value={form.code}
                onChange={(e) =>
                  setForm((d) => ({ ...d, code: e.target.value.toUpperCase() }))
                }
                placeholder="e.g. HARBAN15"
                className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl px-3.5 py-2 text-sm font-mono uppercase outline-none focus:border-[#16181A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                  Discount Type
                </label>
                <select
                  value={form.discountType}
                  onChange={(e) => setForm((d) => ({ ...d, discountType: e.target.value }))}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-sm outline-none"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed INR (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                  Value *
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  max={form.discountType === 'percentage' ? 100 : undefined}
                  value={form.value}
                  onChange={(e) => setForm((d) => ({ ...d, value: Number(e.target.value) }))}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                  Min Order Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.minOrderValue}
                  onChange={(e) =>
                    setForm((d) => ({ ...d, minOrderValue: Number(e.target.value) }))
                  }
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                  Max Discount Cap (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.maxDiscount}
                  onChange={(e) => setForm((d) => ({ ...d, maxDiscount: e.target.value }))}
                  placeholder="No cap"
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-sm tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                  <Calendar size={11} className="inline mr-1" /> Start Date
                </label>
                <input
                  type="date"
                  value={form.startsAt}
                  onChange={(e) => setForm((d) => ({ ...d, startsAt: e.target.value }))}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-2.5 py-2 text-[12px] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                  <Calendar size={11} className="inline mr-1" /> End Date
                </label>
                <input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm((d) => ({ ...d, expiresAt: e.target.value }))}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-2.5 py-2 text-[12px] outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-[#374151]">
                Usage Limit
              </label>
              <div className="flex items-center gap-4 text-[12px] text-[#374151]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="usageLimitMode"
                    checked={form.usageLimitMode === 'unlimited'}
                    onChange={() => setForm((d) => ({ ...d, usageLimitMode: 'unlimited' }))}
                    className="accent-[#16181A]"
                  />
                  Unlimited
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="usageLimitMode"
                    checked={form.usageLimitMode === 'limited'}
                    onChange={() =>
                      setForm((d) => ({
                        ...d,
                        usageLimitMode: 'limited',
                        usageLimit: d.usageLimit || '100',
                      }))
                    }
                    className="accent-[#16181A]"
                  />
                  Limit Uses
                </label>
              </div>
              {form.usageLimitMode === 'limited' && (
                <input
                  type="number"
                  min="1"
                  value={form.usageLimit}
                  onChange={(e) => setForm((d) => ({ ...d, usageLimit: e.target.value }))}
                  placeholder="Maximum redemptions"
                  className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl px-3 py-1.5 text-sm tabular-nums outline-none focus:border-[#16181A]"
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#374151] mb-1">
                Note / Campaign Label
              </label>
              <input
                value={form.description}
                onChange={(e) => setForm((d) => ({ ...d, description: e.target.value }))}
                placeholder="e.g. Summer grooming offer"
                className="w-full bg-[#F7F8FA] border border-[#E2E4E8] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#16181A]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#111315] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((d) => ({ ...d, isActive: e.target.checked }))}
                className="accent-[#16181A]"
              />
              Active on Checkout
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-[#16181A] hover:bg-[#272A2E] text-white text-[13px] font-semibold py-2.5 rounded-xl cursor-pointer disabled:opacity-50 transition"
            >
              {saving ? 'Saving...' : form.id ? 'Update Discount' : 'Save Discount'}
            </button>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[85] grid place-items-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setConfirmDelete(null)}
          />
          <div className="relative bg-white rounded-2xl border border-[#EAECF0] max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h3 className="font-display font-bold text-[16px] text-[#111827]">
              Delete discount code?
            </h3>
            <p className="text-[13px] text-[#6B7280]">
              Remove coupon <strong>{confirmDelete.code}</strong> permanently?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-[12.5px] font-semibold text-[#6B7280] hover:bg-[#F3F4F6] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-[12.5px] font-semibold bg-[#E11D48] hover:bg-[#BE123C] text-white rounded-xl cursor-pointer"
              >
                Delete Code
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
