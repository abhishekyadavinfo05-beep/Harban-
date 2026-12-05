import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { storeSettings } from '../db/schema.ts'
import type { IthinkShippingConfig } from './storeSettings.ts'

const ITHINK_CREDENTIAL_ROW_ID = 'ithink_credentials'

const ALLOWED_ITHINK_BASES = {
  production: 'https://my.ithinklogistics.com/api_v3',
  staging: 'https://pre-alpha.ithinklogistics.com/api_v3',
} as const

export interface IthinkCredentials {
  accessToken: string
  secretKey: string
  source: 'env' | 'db' | 'none'
}

export interface IthinkStatusSummary {
  configured: boolean
  source: 'env' | 'db' | 'none'
  accessTokenLast4: string
  secretKeyLast4: string
  envWarehouseId: string
  envMode: 'production' | 'staging'
}

export interface IthinkWarehouse {
  id: string
  name: string
  address: string
  city: string
  state: string
  pincode: string
  phone: string
}

export interface IthinkRateOption {
  logistics: string
  serviceType: string
  rate: number
  zone: string
  estimatedDays: string
  codSupported: boolean
  prepaidSupported: boolean
}

function getBaseUrl(environment?: string): string {
  return environment === 'staging'
    ? ALLOWED_ITHINK_BASES.staging
    : ALLOWED_ITHINK_BASES.production
}

function last4(val: string): string {
  const s = val.trim()
  if (s.length <= 4) return s ? '••••' : ''
  return s.slice(-4)
}

function safeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return ''
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol === 'https:') {
      return parsed.toString()
    }
  } catch {
    /* ignore malformed url */
  }
  return ''
}

export async function resolveIthinkCredentials(): Promise<IthinkCredentials> {
  const envToken = String(process.env.ITHINK_ACCESS_TOKEN || '').trim()
  const envSecret = String(process.env.ITHINK_SECRET_KEY || '').trim()
  if (envToken && envSecret) {
    return {
      accessToken: envToken,
      secretKey: envSecret,
      source: 'env',
    }
  }

  try {
    const rows = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, ITHINK_CREDENTIAL_ROW_ID))
      .limit(1)
    const raw = rows[0]?.courierApiEndpoint
    if (raw && raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw)
      const token = String(parsed?.accessToken || '').trim()
      const secret = String(parsed?.secretKey || '').trim()
      if (token && secret) {
        return {
          accessToken: token,
          secretKey: secret,
          source: 'db',
        }
      }
    }
  } catch (err) {
    console.warn('Could not read saved iThink credentials from DB:', err)
  }

  return { accessToken: '', secretKey: '', source: 'none' }
}

export async function saveIthinkCredentialsToDb(
  accessToken: string,
  secretKey: string,
): Promise<IthinkStatusSummary> {
  const cleanToken = String(accessToken || '').trim()
  const cleanSecret = String(secretKey || '').trim()

  if (!cleanToken || !cleanSecret) {
    await db
      .delete(storeSettings)
      .where(eq(storeSettings.id, ITHINK_CREDENTIAL_ROW_ID))
    return getIthinkStatusSummary()
  }

  const payload = JSON.stringify({
    accessToken: cleanToken,
    secretKey: cleanSecret,
    updatedAt: new Date().toISOString(),
  })

  await db
    .insert(storeSettings)
    .values({
      id: ITHINK_CREDENTIAL_ROW_ID,
      storeName: 'HARBAN_ITHINK_SECRET',
      courierProvider: 'iThink Logistics',
      courierApiEndpoint: payload,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: storeSettings.id,
      set: {
        courierApiEndpoint: payload,
        updatedAt: new Date(),
      },
    })

  return getIthinkStatusSummary()
}

export async function getIthinkStatusSummary(): Promise<IthinkStatusSummary> {
  const creds = await resolveIthinkCredentials()
  return {
    configured: Boolean(creds.accessToken && creds.secretKey),
    source: creds.source,
    accessTokenLast4: last4(creds.accessToken),
    secretKeyLast4: last4(creds.secretKey),
    envWarehouseId: String(process.env.ITHINK_PICKUP_WAREHOUSE_ID || '').trim(),
    envMode: process.env.ITHINK_ENV === 'staging' ? 'staging' : 'production',
  }
}

async function postIthinkJson(
  path: string,
  payload: Record<string, unknown>,
  environment?: string,
  overrideBase?: string,
): Promise<any> {
  const base = overrideBase || getBaseUrl(environment)
  const url = `${base}${path}`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  })

  const text = await res.text()
  let parsed: any = null
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(`iThink API returned non-JSON response (${res.status}).`)
  }

  const statusCode = Number(parsed?.status_code ?? res.status)
  if (!res.ok || (Number.isFinite(statusCode) && statusCode >= 400)) {
    const msg =
      parsed?.html_message ||
      parsed?.message ||
      parsed?.error ||
      `iThink API error (${statusCode || res.status})`
    throw new Error(String(msg).replace(/<[^>]+>/g, ' ').trim())
  }

  return parsed
}

function requireCreds(creds: IthinkCredentials) {
  if (!creds.accessToken || !creds.secretKey) {
    throw new Error(
      'iThink Logistics API credentials are not configured yet. Add Access Token & Secret Key in Settings → Shipping & Delivery.',
    )
  }
}

export async function fetchIthinkWarehouses(
  environment?: string,
): Promise<IthinkWarehouse[]> {
  const creds = await resolveIthinkCredentials()
  requireCreds(creds)

  const res = await postIthinkJson(
    '/warehouse/get.json',
    {
      data: {
        access_token: creds.accessToken,
        secret_key: creds.secretKey,
      },
    },
    environment,
  )

  const rawData = res?.data
  const items: any[] = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === 'object'
      ? Object.values(rawData)
      : []

  return items
    .filter((w) => w && typeof w === 'object')
    .map((w: any) => ({
      id: String(w.warehouse_id ?? w.id ?? w.pickup_address_id ?? '').trim(),
      name: String(w.warehouse_name ?? w.company_name ?? w.name ?? 'Warehouse').trim(),
      address: String(w.address1 ?? w.address ?? '').trim(),
      city: String(w.city ?? '').trim(),
      state: String(w.state ?? '').trim(),
      pincode: String(w.pincode ?? w.pin ?? '').trim(),
      phone: String(w.phone ?? w.mobile ?? '').trim(),
    }))
    .filter((w) => w.id)
}

export async function checkIthinkRates(input: {
  fromPincode: string
  toPincode: string
  paymentMethod: 'COD' | 'Prepaid'
  productMrp: number
  weightKg?: number
  lengthCm?: number
  widthCm?: number
  heightCm?: number
  environment?: string
}): Promise<IthinkRateOption[]> {
  const creds = await resolveIthinkCredentials()
  requireCreds(creds)

  const fromPin = String(input.fromPincode || '').replace(/\D/g, '').slice(0, 6)
  const toPin = String(input.toPincode || '').replace(/\D/g, '').slice(0, 6)
  if (fromPin.length !== 6 || toPin.length !== 6) {
    throw new Error('Valid 6-digit pickup and destination pincodes are required to check rates.')
  }

  const res = await postIthinkJson(
    '/rate/check.json',
    {
      data: {
        access_token: creds.accessToken,
        secret_key: creds.secretKey,
        from_pincode: Number(fromPin),
        to_pincode: Number(toPin),
        shipping_length_cms: Math.max(1, Math.round(input.lengthCm || 18)),
        shipping_width_cms: Math.max(1, Math.round(input.widthCm || 12)),
        shipping_height_cms: Math.max(1, Math.round(input.heightCm || 8)),
        shipping_weight_kg: Math.max(0.1, Number((input.weightKg || 0.45).toFixed(2))),
        order_type: 'Forward',
        payment_method: input.paymentMethod,
        product_mrp: Math.max(1, Math.round(input.productMrp || 999)),
      },
    },
    input.environment,
  )

  const rawData = res?.data
  const list: any[] = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === 'object'
      ? Object.values(rawData)
      : []

  return list
    .filter((r) => r && typeof r === 'object')
    .map((r: any) => ({
      logistics: String(r.logistic_name ?? r.logistics ?? r.courier_name ?? 'Courier').trim(),
      serviceType: String(r.service_type ?? r.s_type ?? 'Standard').trim(),
      rate: Number(r.rate ?? r.total_charge ?? r.freight_charge ?? 0) || 0,
      zone: String(r.zone ?? '').trim(),
      estimatedDays: String(r.expected_delivery_days ?? r.edd ?? '').trim(),
      codSupported: String(r.cod ?? 'Y').toUpperCase() !== 'N',
      prepaidSupported: String(r.prepaid ?? 'Y').toUpperCase() !== 'N',
    }))
    .filter((r) => r.rate > 0 || r.logistics)
    .sort((a, b) => a.rate - b.rate)
}

function formatIthinkDate(ms: number): string {
  const d = new Date(Number.isFinite(ms) ? ms : Date.now())
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000)
  return ist.toISOString().slice(0, 19).replace('T', ' ')
}

export async function createIthinkShipmentForOrder(input: {
  order: any
  ithinkCfg: IthinkShippingConfig
  storeInfo: {
    storeName: string
    supportPhone: string
    supportEmail: string
    addressLine1: string
    city: string
    state: string
    pincode: string
    country: string
  }
  logisticsOverride?: string
  shippingModeOverride?: 'surface' | 'air'
  weightGramsOverride?: number
  warehouseIdOverride?: string
}): Promise<{
  waybill: string
  courierPartner: string
  trackingUrl: string
  rate: number | null
  remark: string
}> {
  const creds = await resolveIthinkCredentials()
  requireCreds(creds)

  const { order, ithinkCfg, storeInfo } = input
  const addr = order?.shippingAddress
  const customerPhone = String(addr?.phone || order?.phone || '').replace(/\D/g, '').slice(-10)
  const customerPin = String(addr?.pincode || '').replace(/\D/g, '').slice(0, 6)
  if (!addr?.line1 || customerPin.length !== 6) {
    throw new Error('Customer shipping address and valid 6-digit pincode are required before booking shipment.')
  }
  if (customerPhone.length < 10) {
    throw new Error('Valid 10-digit customer phone number is required for iThink Logistics dispatch.')
  }

  const isPaid = String(order.paymentStatus || '').toLowerCase() === 'paid'
  const isCod =
    !isPaid &&
    (String(order.paymentMethod || '').toLowerCase().includes('cod') ||
      String(order.paymentMethod || '').toLowerCase().includes('cash') ||
      String(order.paymentStatus || '').toLowerCase() === 'pending')

  const paymentMode = isCod ? 'COD' : 'Prepaid'
  const weightGrams = Math.max(
    50,
    Math.round(Number(input.weightGramsOverride || ithinkCfg.defaultWeightGrams || 450)),
  )
  const warehouseId = String(
    input.warehouseIdOverride ||
      ithinkCfg.pickupWarehouseId ||
      process.env.ITHINK_PICKUP_WAREHOUSE_ID ||
      '',
  ).trim()

  const chosenLogistics =
    typeof input.logisticsOverride === 'string'
      ? input.logisticsOverride.trim()
      : ithinkCfg.preferredLogistics.trim()

  const shipmentPayload: Record<string, unknown> = {
    order: String(order.id).replace(/^#+/, ''),
    sub_order: '',
    order_date: formatIthinkDate(Number(order.placedAt || Date.now())),
    total_amount: String(Math.round(Number(order.total) || 0)),
    name: String(addr.fullName || order.customerName || 'HARBAN Customer').trim(),
    company: '',
    add: String(addr.line1 || '').trim(),
    add2: String(addr.landmark || '').trim(),
    pin: customerPin,
    city: String(addr.city || '').trim(),
    state: String(addr.state || '').trim(),
    country: String(addr.country || 'India').trim() || 'India',
    phone: customerPhone,
    alt_phone: customerPhone,
    email: String(order.customerEmail || storeInfo.supportEmail || '').trim(),
    is_billing_same_as_shipping: 'yes',
    products: (Array.isArray(order.items) ? order.items : []).map((item: any) => ({
      product_name: String(item.name || 'HARBAN Product').trim(),
      product_sku: String(item.sku || item.id || 'HARBAN').trim(),
      product_quantity: String(Math.max(1, Number(item.qty) || 1)),
      product_price: String(Math.round(Number(item.price) || 0)),
      product_tax_rate: '18',
      product_hsn_code: '85102000',
    })),
    shipment_length: String(ithinkCfg.defaultLengthCm || 18),
    shipment_width: String(ithinkCfg.defaultWidthCm || 12),
    shipment_height: String(ithinkCfg.defaultHeightCm || 8),
    weight: String(weightGrams),
    shipping_charges: String(Math.round(Number(order.shipping) || 0)),
    cod_amount: isCod ? String(Math.round(Number(order.total) || 0)) : '0',
    payment_mode: paymentMode,
    reseller_name: storeInfo.storeName || 'HARBAN',
  }

  if (ithinkCfg.storeId) {
    shipmentPayload.store_id = ithinkCfg.storeId
  }

  const dataBlock: Record<string, unknown> = {
    shipments: [shipmentPayload],
    access_token: creds.accessToken,
    secret_key: creds.secretKey,
    order_type: 'forward',
    s_type: input.shippingModeOverride || ithinkCfg.shippingMode || 'surface',
  }

  if (chosenLogistics && chosenLogistics.toLowerCase() !== 'auto') {
    dataBlock.logistics = chosenLogistics.toLowerCase()
  }

  if (warehouseId) {
    dataBlock.pickup_address_id = warehouseId
  } else {
    dataBlock.pickup_address = {
      consignee: storeInfo.storeName || 'HARBAN',
      address: storeInfo.addressLine1 || 'A-101, Goregaon West',
      pin: String(storeInfo.pincode || '400104').replace(/\D/g, '').slice(0, 6),
      city: storeInfo.city || 'Mumbai',
      state: storeInfo.state || 'Maharashtra',
      country: storeInfo.country || 'India',
      phone: String(storeInfo.supportPhone || '').replace(/\D/g, '').slice(-10) || '9555137346',
      email: storeInfo.supportEmail || 'harban.official@gmail.com',
    }
  }

  const res = await postIthinkJson(
    '/order/add.json',
    { data: dataBlock },
    ithinkCfg.environment,
  )

  const rawData = res?.data
  const entries: any[] = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === 'object'
      ? Object.values(rawData)
      : []

  const first = entries[0] || {}
  const itemStatus = String(first?.status || '').toLowerCase()
  const waybill = String(first?.waybill || first?.awb_no || '').trim()

  if (!waybill || itemStatus === 'error' || itemStatus === 'failed') {
    throw new Error(
      String(first?.remark || res?.html_message || 'iThink Logistics could not generate AWB for this order.')
        .replace(/<[^>]+>/g, ' ')
        .trim(),
    )
  }

  const expressName = String(first?.express || chosenLogistics || 'iThink Logistics').trim()
  const courierPartner = expressName.toLowerCase().includes('ithink')
    ? expressName
    : `iThink Logistics · ${expressName}`

  return {
    waybill,
    courierPartner,
    trackingUrl: `https://www.ithinklogistics.com/track-order?awb=${encodeURIComponent(waybill)}`,
    rate: Number.isFinite(Number(first?.rate)) ? Number(first.rate) : null,
    remark: String(first?.remark || 'Shipment booked on iThink Logistics').trim(),
  }
}

export async function trackIthinkAwb(
  awbNumber: string,
  environment?: string,
): Promise<{
  awb: string
  currentStatus: string
  shortStatus: string
  suggestedOrderStatus: 'processing' | 'shipped' | 'delivered' | 'cancelled' | null
  latestLocation: string
  latestRemark: string
  scans: { date: string; status: string; location: string; remark: string }[]
}> {
  const creds = await resolveIthinkCredentials()
  requireCreds(creds)

  const cleanAwb = String(awbNumber || '').trim()
  if (!cleanAwb) {
    throw new Error('AWB tracking number is required.')
  }

  const res = await postIthinkJson(
    '/order/track.json',
    {
      data: {
        access_token: creds.accessToken,
        secret_key: creds.secretKey,
        awb_number_list: cleanAwb,
      },
    },
    environment,
  )

  const record =
    res?.data?.[cleanAwb] ||
    (res?.data && typeof res.data === 'object' ? Object.values(res.data)[0] : null) ||
    {}

  const currentStatus = String(record?.current_status || record?.status || 'In Transit').trim()
  const shortStatus = String(record?.current_status_short || currentStatus).trim()
  const scansRaw = Array.isArray(record?.track_status) ? record.track_status : []
  const scans = scansRaw.map((s: any) => ({
    date: String(s?.date || '').trim(),
    status: String(s?.status || '').trim(),
    location: String(s?.location || '').trim(),
    remark: String(s?.remark || '').trim(),
  }))

  const lowered = `${currentStatus} ${shortStatus}`.toLowerCase()
  let suggestedOrderStatus: 'processing' | 'shipped' | 'delivered' | 'cancelled' | null = null
  if (lowered.includes('deliver') && !lowered.includes('out for') && !lowered.includes('undeliver') && !lowered.includes('rto')) {
    suggestedOrderStatus = 'delivered'
  } else if (lowered.includes('cancel')) {
    suggestedOrderStatus = 'cancelled'
  } else if (
    lowered.includes('ship') ||
    lowered.includes('transit') ||
    lowered.includes('dispatch') ||
    lowered.includes('picked') ||
    lowered.includes('out for') ||
    lowered.includes('manifest')
  ) {
    suggestedOrderStatus = 'shipped'
  }

  const latest = scans[scans.length - 1] || scans[0] || null
  return {
    awb: cleanAwb,
    currentStatus,
    shortStatus,
    suggestedOrderStatus,
    latestLocation: latest?.location || '',
    latestRemark: latest?.remark || currentStatus,
    scans,
  }
}

export async function fetchIthinkLabelUrl(
  awbNumber: string,
  environment?: string,
): Promise<{ labelUrl: string }> {
  const creds = await resolveIthinkCredentials()
  requireCreds(creds)

  const cleanAwb = String(awbNumber || '').trim()
  if (!cleanAwb) {
    throw new Error('AWB tracking number is required to generate a shipping label.')
  }

  const res = await postIthinkJson(
    '/shipping/label.json',
    {
      data: {
        access_token: creds.accessToken,
        secret_key: creds.secretKey,
        awb_numbers: cleanAwb,
      },
    },
    environment,
  )

  const rawUrl =
    res?.file_name ||
    res?.data?.file_name ||
    res?.data?.label_url ||
    res?.label_url ||
    ''
  const validUrl = safeHttpsUrl(rawUrl)
  if (!validUrl) {
    throw new Error('iThink Logistics did not return a downloadable HTTPS shipping label URL yet.')
  }
  return { labelUrl: validUrl }
}

export async function cancelIthinkShipmentAwb(
  awbNumber: string,
  environment?: string,
): Promise<{ ok: boolean; message: string }> {
  const creds = await resolveIthinkCredentials()
  requireCreds(creds)

  const cleanAwb = String(awbNumber || '').trim()
  if (!cleanAwb) {
    throw new Error('AWB tracking number is required to cancel a shipment.')
  }

  const cancelBase =
    environment === 'staging'
      ? ALLOWED_ITHINK_BASES.staging
      : 'https://my.ithinklogistics.com/api_v2'

  const res = await postIthinkJson(
    '/order/cancel.json',
    {
      data: {
        access_token: creds.accessToken,
        secret_key: creds.secretKey,
        awb_numbers: cleanAwb,
      },
    },
    environment,
    cancelBase,
  )

  return {
    ok: true,
    message: String(res?.html_message || res?.message || `Cancelled AWB ${cleanAwb} on iThink Logistics.`)
      .replace(/<[^>]+>/g, ' ')
      .trim(),
  }
}
