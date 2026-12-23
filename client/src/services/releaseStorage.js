import { loadCustomerData } from './customerStorage.js'
import {
  calculateOrderTotalCents,
  getOrderPaymentSummary,
  loadPaymentData,
} from './paymentStorage.js'
import {
  loadOrderData,
  recordOrderCollection,
} from './orderStorage.js'
import { createLocalId } from './garmentItems.js'
import { isValidReleaseRecord } from './releaseRecords.js'

export class ReleaseStorageError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ReleaseStorageError'
  }
}

export function recordOrderRelease(orderId, input) {
  const { orders } = loadOrderData()
  const order = orders.find((savedOrder) => savedOrder.orderId === orderId)
  if (!order) {
    throw new ReleaseStorageError(
      'This order is no longer available. Refresh before recording a release.',
    )
  }
  if (order.status !== 'Ready') {
    throw new ReleaseStorageError(
      `Only orders marked Ready can be released. This order is ${order.status}.`,
    )
  }
  if ((order.releaseHistory ?? []).length > 0) {
    throw new ReleaseStorageError('This order already has a release record.')
  }
  if (!order.items?.length) {
    throw new ReleaseStorageError(
      'Add garment items to this order before recording its release.',
    )
  }

  const customer = loadCustomerData().customers.find(
    (savedCustomer) => savedCustomer.customerId === order.customerId,
  )
  if (!customer) {
    throw new ReleaseStorageError(
      'The associated customer profile is unavailable. The release was not recorded.',
    )
  }

  let paymentSummary
  try {
    const { payments } = loadPaymentData()
    paymentSummary = getOrderPaymentSummary(
      payments,
      order.orderId,
      calculateOrderTotalCents(order.items),
    )
  } catch (error) {
    throw new ReleaseStorageError(
      `Payment history could not be verified, so the order cannot be released. ${error.message}`,
    )
  }

  const releasedBy = String(input?.releasedBy ?? '').trim()
  const receivedBy = String(input?.receivedBy ?? '').trim()
  const remarks = String(input?.remarks ?? '').trim()
  const proofPhotoDataUrl = input?.proofPhotoDataUrl ?? null
  const receivingPersonType =
    input?.receivingPersonType === 'Authorized Representative'
      ? 'Authorized Representative'
      : 'Customer'
  const balanceDueCents = Math.max(0, paymentSummary.remainingBalanceCents)

  if (!releasedBy || releasedBy.length > 120) {
    throw new ReleaseStorageError(
      'Enter the name of the person releasing the garments.',
    )
  }
  if (!receivedBy || receivedBy.length > 120) {
    throw new ReleaseStorageError(
      'Enter the name of the person receiving the garments.',
    )
  }
  if (remarks.length > 1000) {
    throw new ReleaseStorageError('Remarks must be 1000 characters or fewer.')
  }
  if (proofPhotoDataUrl !== null && !isValidReleaseRecord({
    releaseId: 'REL-validation',
    orderId: order.orderId,
    customerId: customer.customerId,
    customerName: customer.fullName,
    queueNumber: order.queueNumber ?? '',
    items: order.items.map((item) => ({
      itemId: item.itemId,
      name: item.category === 'Custom' ? item.customName : item.category,
      quantity: item.quantity,
    })),
    releasedBy,
    releasedByStaffId: typeof input?.releasedByStaffId === 'string'
      ? input.releasedByStaffId
      : null,
    releasedByStaffName: typeof input?.releasedByStaffName === 'string'
      ? input.releasedByStaffName
      : null,
    releasedByRole: typeof input?.releasedByRole === 'string'
      ? input.releasedByRole
      : null,
    receivedBy,
    receivingPersonType,
    releasedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    remarks,
    balanceDueCents,
    proofPhotoDataUrl,
  })) {
    throw new ReleaseStorageError(
      'The proof photo is invalid or too large. Remove it or choose a smaller image.',
    )
  }
  if (balanceDueCents > 0 && input?.balanceAcknowledged !== true) {
    throw new ReleaseStorageError(
      'Acknowledge the outstanding balance before confirming this release.',
    )
  }

  const releasedAt =
    typeof input?.releaseTimestamp === 'string' &&
    !Number.isNaN(Date.parse(input.releaseTimestamp))
      ? new Date(input.releaseTimestamp).toISOString()
      : new Date().toISOString()

  const release = {
    releaseId: createLocalId('REL'),
    orderId: order.orderId,
    customerId: customer.customerId,
    customerName: customer.fullName,
    queueNumber: order.queueNumber ?? '',
    items: order.items.map((item) => ({
      itemId: item.itemId,
      name: item.category === 'Custom' ? item.customName : item.category,
      quantity: item.quantity,
    })),
    releasedBy,
    releasedByStaffId: typeof input?.releasedByStaffId === 'string'
      ? input.releasedByStaffId
      : null,
    releasedByStaffName: typeof input?.releasedByStaffName === 'string'
      ? input.releasedByStaffName
      : null,
    releasedByRole: typeof input?.releasedByRole === 'string'
      ? input.releasedByRole
      : null,
    receivedBy,
    receivingPersonType,
    releasedAt,
    createdAt: releasedAt,
    remarks,
    balanceDueCents,
    proofPhotoDataUrl,
  }

  if (!isValidReleaseRecord(release)) {
    throw new ReleaseStorageError(
      'Release details could not be validated. No changes were made.',
    )
  }

  return recordOrderCollection(order.orderId, release)
}
