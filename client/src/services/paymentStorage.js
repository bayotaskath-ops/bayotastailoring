import { loadCustomerData } from './customerStorage.js'
import { loadOrderData } from './orderStorage.js'

const STORAGE_KEY = 'bayotas-tsms.payments.v1'
const STORAGE_VERSION = 1
const BUSINESS_NAME = 'Bayotas Tailoring'

export const PAYMENT_METHODS = ['Cash', 'GCash', 'Bank Transfer', 'Other']
export const PAYMENT_TYPES = [
  'Down Payment',
  'Partial Payment',
  'Additional Payment',
  'Final Payment',
]
export const PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Fully Paid']

export class PaymentStorageError extends Error {
  constructor(message) {
    super(message)
    this.name = 'PaymentStorageError'
  }
}

function isValidTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

function isCents(value, { allowZero = true } = {}) {
  return (
    Number.isSafeInteger(value) &&
    (allowZero ? value >= 0 : value > 0)
  )
}

export function calculateOrderTotalCents(items = []) {
  if (!Array.isArray(items)) {
    throw new PaymentStorageError('Garment items have an invalid format.')
  }

  return items.reduce((total, item) => {
    const unitPriceCents = Math.round(Number(item.unitPrice) * 100)
    const subtotalCents = unitPriceCents * Number(item.quantity)
    const nextTotal = total + subtotalCents

    if (
      !Number.isSafeInteger(unitPriceCents) ||
      !Number.isSafeInteger(subtotalCents) ||
      !Number.isSafeInteger(nextTotal)
    ) {
      throw new PaymentStorageError(
        'The order total exceeds the supported payment calculation limit.',
      )
    }

    return nextTotal
  }, 0)
}

function paymentStatusFor(totalPaidCents, orderTotalCents) {
  if (totalPaidCents === 0) {
    return 'Unpaid'
  }
  if (totalPaidCents >= orderTotalCents) {
    return 'Fully Paid'
  }
  return 'Partially Paid'
}

export function getOrderPaymentSummary(payments, orderId, orderTotalCents) {
  if (!isCents(orderTotalCents)) {
    throw new PaymentStorageError('The order total is invalid for payment calculations.')
  }

  const orderPayments = payments.filter((payment) => payment.orderId === orderId)
  const totalPaidCents = orderPayments.reduce(
    (total, payment) => total + payment.amountCents,
    0,
  )

  if (!isCents(totalPaidCents)) {
    throw new PaymentStorageError('Recorded payments exceed the supported calculation limit.')
  }

  return {
    orderId,
    orderTotalCents,
    totalPaidCents,
    remainingBalanceCents: orderTotalCents - totalPaidCents,
    paymentCount: orderPayments.length,
    paymentStatus: paymentStatusFor(totalPaidCents, orderTotalCents),
  }
}

export function getPaymentOverview(orders, payments) {
  const summaries = orders.map((order) =>
    getOrderPaymentSummary(
      payments,
      order.orderId,
      calculateOrderTotalCents(order.items ?? []),
    ),
  )
  const totalReceivedCents = payments.reduce(
    (total, payment) => total + payment.amountCents,
    0,
  )
  const totalOutstandingCents = summaries.reduce(
    (total, summary) =>
      total + Math.max(0, summary.remainingBalanceCents),
    0,
  )

  if (!isCents(totalReceivedCents) || !isCents(totalOutstandingCents)) {
    throw new PaymentStorageError('Payment totals exceed the supported calculation limit.')
  }

  return {
    totalReceivedCents,
    totalOutstandingCents,
    unpaidOrders: summaries.filter(
      (summary) => summary.paymentStatus === 'Unpaid',
    ).length,
    partiallyPaidOrders: summaries.filter(
      (summary) => summary.paymentStatus === 'Partially Paid',
    ).length,
    fullyPaidOrders: summaries.filter(
      (summary) => summary.paymentStatus === 'Fully Paid',
    ).length,
  }
}

function validateSnapshotItem(item) {
  return Boolean(
    item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.name === 'string' &&
      item.name.trim().length > 0 &&
      item.name.length <= 160 &&
      typeof item.description === 'string' &&
      item.description.length <= 2000 &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity > 0 &&
      typeof item.fabric === 'string' &&
      item.fabric.length <= 120 &&
      typeof item.color === 'string' &&
      item.color.length <= 80 &&
      typeof item.instructions === 'string' &&
      item.instructions.length <= 2000 &&
      isCents(item.unitPriceCents) &&
      isCents(item.subtotalCents) &&
      item.subtotalCents === item.unitPriceCents * item.quantity,
  )
}

function validateStoredPayment(payment) {
  const snapshot = payment?.receiptSnapshot
  const customer = snapshot?.customer
  const order = snapshot?.order

  return Boolean(
    payment &&
      typeof payment === 'object' &&
      !Array.isArray(payment) &&
      typeof payment.receiptNumber === 'string' &&
      /^RCPT-\d{4,}$/.test(payment.receiptNumber) &&
      typeof payment.requestId === 'string' &&
      payment.requestId.length > 0 &&
      payment.requestId.length <= 128 &&
      typeof payment.orderId === 'string' &&
      /^BT-\d{4,}$/.test(payment.orderId) &&
      isCents(payment.amountCents, { allowZero: false }) &&
      isValidTimestamp(payment.paymentDateTime) &&
      PAYMENT_METHODS.includes(payment.paymentMethod) &&
      PAYMENT_TYPES.includes(payment.paymentType) &&
      typeof payment.remarks === 'string' &&
      payment.remarks.length <= 1000 &&
      typeof payment.recordedBy === 'string' &&
      payment.recordedBy.trim().length > 0 &&
      payment.recordedBy.length <= 80 &&
      (payment.recordedByStaffId === undefined ||
        payment.recordedByStaffId === null ||
        /^STAFF-\d{4,}$/.test(payment.recordedByStaffId)) &&
      (payment.recordedByStaffName === undefined ||
        payment.recordedByStaffName === null ||
        (typeof payment.recordedByStaffName === 'string' &&
          payment.recordedByStaffName.length <= 120)) &&
      (payment.recordedByRole === undefined ||
        payment.recordedByRole === null ||
        ['Owner', 'Staff'].includes(payment.recordedByRole)) &&
      isValidTimestamp(payment.createdAt) &&
      snapshot &&
      typeof snapshot === 'object' &&
      snapshot.businessName === BUSINESS_NAME &&
      snapshot.receiptNumber === payment.receiptNumber &&
      snapshot.paymentDateTime === payment.paymentDateTime &&
      snapshot.paymentAmountCents === payment.amountCents &&
      snapshot.paymentMethod === payment.paymentMethod &&
      snapshot.paymentType === payment.paymentType &&
      snapshot.remarks === payment.remarks &&
      snapshot.recordedBy === payment.recordedBy &&
      snapshot.recordedByStaffId === payment.recordedByStaffId &&
      snapshot.recordedByStaffName === payment.recordedByStaffName &&
      snapshot.recordedByRole === payment.recordedByRole &&
      customer &&
      typeof customer === 'object' &&
      typeof customer.customerId === 'string' &&
      /^CUS-\d{4,}$/.test(customer.customerId) &&
      typeof customer.fullName === 'string' &&
      customer.fullName.trim().length > 0 &&
      customer.fullName.length <= 160 &&
      typeof customer.contactNumber === 'string' &&
      customer.contactNumber.length <= 40 &&
      typeof customer.address === 'string' &&
      customer.address.length <= 1000 &&
      order &&
      typeof order === 'object' &&
      order.orderId === payment.orderId &&
      typeof order.queueNumber === 'string' &&
      /^Q-\d{3,}$/.test(order.queueNumber) &&
      typeof order.queueDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(order.queueDate) &&
      Array.isArray(order.items) &&
      order.items.every(validateSnapshotItem) &&
      isCents(order.totalCents) &&
      order.items.reduce((total, item) => total + item.subtotalCents, 0) ===
        order.totalCents &&
      isCents(snapshot.previousAmountPaidCents) &&
      isCents(snapshot.totalPaidCents, { allowZero: false }) &&
      isCents(snapshot.remainingBalanceCents) &&
      snapshot.totalPaidCents ===
        snapshot.previousAmountPaidCents + payment.amountCents &&
      snapshot.remainingBalanceCents ===
        order.totalCents - snapshot.totalPaidCents &&
      snapshot.remainingBalanceCents >= 0,
  )
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('Browser storage is unavailable.')
    }
    return window.localStorage
  } catch {
    throw new PaymentStorageError(
      'Payment data is unavailable because this browser cannot access local storage.',
    )
  }
}

function readData() {
  const storage = getStorage()
  let serialized
  try {
    serialized = storage.getItem(STORAGE_KEY)
  } catch {
    throw new PaymentStorageError(
      'Payment data could not be read from this browser. No changes were made.',
    )
  }

  if (serialized === null) {
    return { storage, payments: [], nextSequence: 1 }
  }

  let data
  try {
    data = JSON.parse(serialized)
  } catch {
    throw new PaymentStorageError(
      'Saved payment data is corrupted and was not changed. Restore or clear this browser’s payment data before editing.',
    )
  }

  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    data.version !== STORAGE_VERSION ||
    !Number.isSafeInteger(data.nextSequence) ||
    data.nextSequence < 1 ||
    !Array.isArray(data.payments) ||
    !data.payments.every(validateStoredPayment)
  ) {
    throw new PaymentStorageError(
      'Saved payment data has an unsupported or invalid format and was not changed.',
    )
  }

  const receiptNumbers = new Set()
  const requestIds = new Set()
  let largestSequence = 0
  for (const payment of data.payments) {
    if (
      receiptNumbers.has(payment.receiptNumber) ||
      requestIds.has(payment.requestId)
    ) {
      throw new PaymentStorageError(
        'Saved payment data contains duplicate receipt numbers or submissions and was not changed.',
      )
    }

    const sequence = Number(payment.receiptNumber.slice(5))
    if (!Number.isSafeInteger(sequence) || sequence < 1) {
      throw new PaymentStorageError(
        'Saved payment data contains an invalid receipt number and was not changed.',
      )
    }

    receiptNumbers.add(payment.receiptNumber)
    requestIds.add(payment.requestId)
    largestSequence = Math.max(largestSequence, sequence)
  }

  if (largestSequence >= Number.MAX_SAFE_INTEGER) {
    throw new PaymentStorageError(
      'Receipt numbers have reached the supported limit.',
    )
  }

  return {
    storage,
    payments: data.payments,
    nextSequence: Math.max(data.nextSequence, largestSequence + 1),
  }
}

function saveData(storage, payments, nextSequence) {
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        nextSequence,
        payments,
      }),
    )
  } catch (error) {
    if (error?.name === 'QuotaExceededError') {
      throw new PaymentStorageError(
        'Payment could not be saved because this browser’s storage is full. Existing payment history was preserved. Free browser storage, then try again.',
      )
    }
    throw new PaymentStorageError(
      'Payment could not be saved. Check browser storage availability and try again.',
    )
  }
}

function validatePaymentInput(input, remainingBalanceCents) {
  const amount = Number(input.amount)
  const amountCents = Math.round(amount * 100)
  const paymentDate = new Date(input.paymentDateTime)
  const recordedBy = String(input.recordedBy ?? '').trim()
  const remarks = String(input.remarks ?? '').trim()

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isSafeInteger(amountCents) ||
    Math.abs(amount * 100 - amountCents) > 1e-7
  ) {
    throw new PaymentStorageError(
      'Enter a payment amount greater than zero with no more than two decimal places.',
    )
  }
  if (!Number.isFinite(paymentDate.getTime())) {
    throw new PaymentStorageError('Enter a valid payment date and time.')
  }
  if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
    throw new PaymentStorageError('Choose a valid payment method.')
  }
  if (!PAYMENT_TYPES.includes(input.paymentType)) {
    throw new PaymentStorageError('Choose a valid payment type.')
  }
  if (!recordedBy || recordedBy.length > 80) {
    throw new PaymentStorageError('Enter the name of the person recording the payment.')
  }
  if (remarks.length > 1000) {
    throw new PaymentStorageError('Payment remarks must be 1000 characters or fewer.')
  }
  if (amountCents > remainingBalanceCents) {
    throw new PaymentStorageError(
      'Payment exceeds the remaining balance. Reduce the amount or update the order total first.',
    )
  }

  const staffId = input.recordedByStaffId ?? null
  const staffName = input.recordedByStaffName ?? null
  const staffRole = input.recordedByRole ?? null
  if (staffId !== null && !/^STAFF-\d{4,}$/.test(staffId)) {
    throw new PaymentStorageError('The active staff identity could not be validated.')
  }
  if (staffName !== null && (!recordedBy || staffName !== recordedBy)) {
    throw new PaymentStorageError(
      'The payment recorder must match the active staff identity.',
    )
  }
  if (staffRole !== null && !['Owner', 'Staff'].includes(staffRole)) {
    throw new PaymentStorageError('The active staff role could not be validated.')
  }

  return {
    amountCents,
    paymentDateTime: paymentDate.toISOString(),
    paymentMethod: input.paymentMethod,
    paymentType: input.paymentType,
    remarks,
    recordedBy,
    recordedByStaffId: staffId,
    recordedByStaffName: staffName,
    recordedByRole: staffRole,
  }
}

function receiptItem(item) {
  const unitPriceCents = Math.round(item.unitPrice * 100)
  return {
    name: item.category === 'Custom' ? item.customName : item.category,
    description: item.description,
    quantity: item.quantity,
    fabric: item.fabric,
    color: item.color,
    instructions: item.instructions,
    unitPriceCents,
    subtotalCents: unitPriceCents * item.quantity,
  }
}

export function loadPaymentData() {
  const { payments, nextSequence } = readData()
  return {
    payments: [...payments],
    nextReceiptNumber: `RCPT-${String(nextSequence).padStart(4, '0')}`,
  }
}

export function recordPayment(orderId, input) {
  const requestId = String(input?.requestId ?? '').trim()
  if (!requestId || requestId.length > 128) {
    throw new PaymentStorageError('This payment submission is missing its request identifier.')
  }

  const { storage, payments, nextSequence } = readData()
  const previousSubmission = payments.find(
    (payment) => payment.requestId === requestId,
  )
  if (previousSubmission) {
    if (previousSubmission.orderId !== orderId) {
      throw new PaymentStorageError(
        'This payment submission identifier was already used for another order.',
      )
    }
    return previousSubmission
  }

  const order = loadOrderData().orders.find((savedOrder) => savedOrder.orderId === orderId)
  if (!order) {
    throw new PaymentStorageError(
      'This order is no longer available. Refresh before recording a payment.',
    )
  }

  const orderTotalCents = calculateOrderTotalCents(order.items ?? [])
  const existingSummary = getOrderPaymentSummary(
    payments,
    order.orderId,
    orderTotalCents,
  )
  if (existingSummary.remainingBalanceCents <= 0) {
    throw new PaymentStorageError('This order has no remaining balance to pay.')
  }

  const fields = validatePaymentInput(
    input,
    existingSummary.remainingBalanceCents,
  )
  if (nextSequence >= Number.MAX_SAFE_INTEGER) {
    throw new PaymentStorageError('No additional receipt numbers can be generated.')
  }

  const customer = loadCustomerData().customers.find(
    (savedCustomer) => savedCustomer.customerId === order.customerId,
  )
  const receiptNumber = `RCPT-${String(nextSequence).padStart(4, '0')}`
  const items = (order.items ?? []).map(receiptItem)
  const totalPaidCents =
    existingSummary.totalPaidCents + fields.amountCents
  const remainingBalanceCents = orderTotalCents - totalPaidCents
  const createdAt = new Date().toISOString()
  const receiptSnapshot = {
    businessName: BUSINESS_NAME,
    receiptNumber,
    paymentDateTime: fields.paymentDateTime,
    customer: {
      customerId: order.customerId,
      fullName: customer?.fullName ?? 'Customer unavailable',
      contactNumber: customer?.contactNumber ?? '',
      address: customer?.address ?? '',
    },
    order: {
      orderId: order.orderId,
      queueNumber: order.queueNumber,
      queueDate: order.queueDate,
      items,
      totalCents: orderTotalCents,
    },
    previousAmountPaidCents: existingSummary.totalPaidCents,
    paymentAmountCents: fields.amountCents,
    totalPaidCents,
    remainingBalanceCents,
    paymentMethod: fields.paymentMethod,
    paymentType: fields.paymentType,
    remarks: fields.remarks,
    recordedBy: fields.recordedBy,
    recordedByStaffId: fields.recordedByStaffId,
    recordedByStaffName: fields.recordedByStaffName,
    recordedByRole: fields.recordedByRole,
  }
  const payment = {
    receiptNumber,
    requestId,
    orderId: order.orderId,
    amountCents: fields.amountCents,
    paymentDateTime: fields.paymentDateTime,
    paymentMethod: fields.paymentMethod,
    paymentType: fields.paymentType,
    remarks: fields.remarks,
    recordedBy: fields.recordedBy,
    recordedByStaffId: fields.recordedByStaffId,
    recordedByStaffName: fields.recordedByStaffName,
    recordedByRole: fields.recordedByRole,
    createdAt,
    receiptSnapshot,
  }

  if (!validateStoredPayment(payment)) {
    throw new PaymentStorageError(
      'The payment details could not be validated. No payment was recorded.',
    )
  }

  saveData(storage, [...payments, payment], nextSequence + 1)
  return payment
}
