export const MAX_RELEASE_PROOF_PHOTO_DATA_URL_LENGTH = 300_000

const isValidTimestamp = (value) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))

const isValidProofPhoto = (value) =>
  value === null ||
  (typeof value === 'string' &&
    value.length <= MAX_RELEASE_PROOF_PHOTO_DATA_URL_LENGTH &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))

export function isValidReleaseRecord(record) {
  if (
    !record ||
    typeof record !== 'object' ||
    Array.isArray(record) ||
    typeof record.releaseId !== 'string' ||
    !/^REL-[A-Za-z0-9-]{8,128}$/.test(record.releaseId) ||
    typeof record.orderId !== 'string' ||
    !/^BT-\d{4,}$/.test(record.orderId) ||
    typeof record.customerId !== 'string' ||
    !/^CUS-\d{4,}$/.test(record.customerId) ||
    typeof record.customerName !== 'string' ||
    !record.customerName.trim() ||
    record.customerName.length > 160 ||
    (record.queueNumber !== '' &&
      (typeof record.queueNumber !== 'string' ||
        !/^Q-\d{3,}$/.test(record.queueNumber))) ||
    !Array.isArray(record.items) ||
    record.items.length === 0 ||
    record.items.length > 100 ||
    !record.items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        typeof item.itemId === 'string' &&
        item.itemId.length > 0 &&
        item.itemId.length <= 128 &&
        typeof item.name === 'string' &&
        item.name.trim() &&
        item.name.length <= 160 &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0,
    ) ||
    new Set(record.items.map((item) => item.itemId)).size !== record.items.length ||
    typeof record.releasedBy !== 'string' ||
    !record.releasedBy.trim() ||
    record.releasedBy.length > 120 ||
    typeof record.receivedBy !== 'string' ||
    !record.receivedBy.trim() ||
    record.receivedBy.length > 120 ||
    (record.receivingPersonType !== undefined &&
      !['Customer', 'Authorized Representative'].includes(record.receivingPersonType)) ||
    !isValidTimestamp(record.releasedAt) ||
    (record.createdAt !== undefined && !isValidTimestamp(record.createdAt)) ||
    typeof record.remarks !== 'string' ||
    record.remarks.length > 1000 ||
    !Number.isSafeInteger(record.balanceDueCents) ||
    record.balanceDueCents < 0 ||
    !isValidProofPhoto(record.proofPhotoDataUrl)
  ) {
    return false
  }

  return true
}
