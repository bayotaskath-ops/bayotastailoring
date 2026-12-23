export const GARMENT_CATEGORIES = [
  'Polo',
  'Pants',
  'Dress',
  'Barong',
  'Uniform',
  'Skirt',
  'Custom',
]

export const COMMON_MEASUREMENT_LABELS = [
  'Chest/Bust',
  'Waist',
  'Hips',
  'Shoulder',
  'Sleeve length',
  'Armhole',
  'Neck',
  'Garment length',
  'Pants length',
  'Inseam',
  'Thigh',
  'Knee',
  'Bottom/Leg opening',
]

export const MAX_GARMENT_PHOTOS = 5
export const MAX_ORDER_PHOTO_DATA_URL_LENGTH = 300_000

export function createLocalId(prefix) {
  const randomId = globalThis.crypto?.randomUUID?.()
  return randomId
    ? `${prefix}-${randomId}`
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function createEmptyGarmentItem() {
  return {
    itemId: createLocalId('garment'),
    category: '',
    customName: '',
    description: '',
    quantity: '1',
    fabric: '',
    color: '',
    instructions: '',
    unitPrice: '',
    measurements: [],
    photos: [],
  }
}

export function getItemSubtotal(item) {
  const quantity = Number(item?.quantity) || 0
  const unitPrice = Number(item?.unitPrice) || 0
  return Math.round(quantity * unitPrice * 100) / 100
}

export function calculateOrderTotals(items = []) {
  return items.reduce(
    (totals, item) => ({
      totalQuantity: totals.totalQuantity + (Number(item.quantity) || 0),
      totalAmount:
        Math.round((totals.totalAmount + getItemSubtotal(item)) * 100) / 100,
    }),
    { totalQuantity: 0, totalAmount: 0 },
  )
}

export function formatPhp(amount) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0)
}

