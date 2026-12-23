import { loadOrderData, getLocalBusinessDate } from './orderStorage.js'
import { loadPaymentData } from './paymentStorage.js'

const STORAGE_KEY = 'bayotas-tsms.notifications.v1'
const STORAGE_VERSION = 1

export class NotificationStorageError extends Error {
  constructor(message) { super(message); this.name = 'NotificationStorageError' }
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) throw new Error()
    return window.localStorage
  } catch {
    throw new NotificationStorageError('Notification storage is unavailable.')
  }
}

function validateNotification(item) {
  return Boolean(
    item &&
    typeof item.notificationId === 'string' &&
    /^NOTIF-\d{4,}$/.test(item.notificationId) &&
    typeof item.type === 'string' &&
    typeof item.title === 'string' &&
    typeof item.description === 'string' &&
    typeof item.createdAt === 'string' &&
    typeof item.isRead === 'boolean' &&
    typeof item.dedupeKey === 'string',
  )
}

function validateEnvelope(data) {
  return Boolean(
    data &&
    data.version === STORAGE_VERSION &&
    Number.isSafeInteger(data.nextSequence) &&
    data.nextSequence >= 1 &&
    Array.isArray(data.notifications) &&
    data.notifications.every(validateNotification) &&
    (data.dismissedDedupeKeys === undefined ||
      (Array.isArray(data.dismissedDedupeKeys) &&
        data.dismissedDedupeKeys.every((key) => typeof key === 'string'))),
  )
}

function saveData(storage, data) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(data)) }
  catch (error) {
    throw new NotificationStorageError(
      error?.name === 'QuotaExceededError'
        ? 'Notifications could not be saved because browser storage is full.'
        : 'Notifications could not be saved.',
    )
  }
}

export function loadNotificationData() {
  const storage = getStorage()
  const serialized = storage.getItem(STORAGE_KEY)
  if (serialized === null) {
    const data = { version: STORAGE_VERSION, nextSequence: 1, notifications: [] }
    saveData(storage, data)
    return data
  }
  try {
    const data = JSON.parse(serialized)
    if (!validateEnvelope(data)) throw new Error()
    return data
  } catch {
    throw new NotificationStorageError(
      'Saved notification data is malformed or unsupported and was not changed.',
    )
  }
}

export function syncGeneratedNotifications() {
  let data
  try { data = loadNotificationData() }
  catch (error) { return { data: { notifications: [] }, error: error.message } }
  const existingKeys = new Set([
    ...data.notifications.map((item) => item.dedupeKey),
    ...(data.dismissedDedupeKeys ?? []),
  ])
  const generated = []
  const now = new Date().toISOString()
  let orders = []
  let payments = []
  try { orders = loadOrderData().orders } catch {}
  try { payments = loadPaymentData().payments } catch {}
  const today = getLocalBusinessDate()

  const add = (dedupeKey, type, title, description, relatedId, targetSection, targetId) => {
    if (!existingKeys.has(dedupeKey)) {
      existingKeys.add(dedupeKey)
      generated.push({
        notificationId: `NOTIF-${String(data.nextSequence + generated.length).padStart(4, '0')}`,
        dedupeKey,
        type,
        title,
        description,
        relatedId,
        targetSection,
        targetId,
        createdAt: now,
        isRead: false,
      })
    }
  }

  orders.forEach((order) => {
    const base = order.orderId
    add(`order-created:${base}`, 'Order', 'New order created', `${base} was added to the order directory.`, base, 'Orders', base)
    if (order.status === 'Ready') {
      add(`order-ready:${base}`, 'Production', 'Order ready for pickup', `${base} is ready for customer collection.`, base, 'Orders', base)
    }
    if (order.status === 'Collected') {
      add(`order-collected:${base}`, 'Handover', 'Order collected', `${base} was marked Collected.`, base, 'Orders', base)
    }
    if (order.requestedPickupDate === today && !['Collected', 'Cancelled'].includes(order.status)) {
      add(`pickup-today:${base}`, 'Pickup', 'Pickup due today', `${base} has a requested pickup date today.`, base, 'Orders', base)
    }
    if (order.requestedPickupDate < today && !['Collected', 'Cancelled'].includes(order.status)) {
      add(`pickup-overdue:${base}`, 'Pickup', 'Pickup overdue', `${base} has passed its requested pickup date.`, base, 'Orders', base)
    }
  })
  payments.forEach((payment) => {
    add(
      `payment:${payment.receiptNumber}`,
      'Payment',
      'Payment received',
      `${payment.receiptNumber} recorded ₱${(payment.amountCents / 100).toFixed(2)}.`,
      payment.orderId,
      'Payments',
      payment.orderId,
    )
  })

  if (generated.length > 0) {
    const next = {
      ...data,
      nextSequence: data.nextSequence + generated.length,
      notifications: [...generated, ...data.notifications],
    }
    saveData(getStorage(), next)
    return { data: next, error: '' }
  }
  return { data, error: '' }
}

export function markNotificationRead(notificationId) {
  const data = loadNotificationData()
  const notifications = data.notifications.map((item) =>
    item.notificationId === notificationId ? { ...item, isRead: true } : item,
  )
  const next = { ...data, notifications }
  saveData(getStorage(), next)
  return next
}

export function markAllNotificationsRead() {
  const data = loadNotificationData()
  const next = { ...data, notifications: data.notifications.map((item) => ({ ...item, isRead: true })) }
  saveData(getStorage(), next)
  return next
}

export function deleteNotification(notificationId) {
  const data = loadNotificationData()
  const removed = data.notifications.find((item) => item.notificationId === notificationId)
  const dismissedDedupeKeys = removed
    ? [...new Set([...(data.dismissedDedupeKeys ?? []), removed.dedupeKey])]
    : data.dismissedDedupeKeys ?? []
  const next = {
    ...data,
    dismissedDedupeKeys,
    notifications: data.notifications.filter((item) => item.notificationId !== notificationId),
  }
  saveData(getStorage(), next)
  return next
}
