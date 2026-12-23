import { loadCustomerData } from './customerStorage.js'
import {
  GARMENT_CATEGORIES,
  MAX_GARMENT_PHOTOS,
  MAX_ORDER_PHOTO_DATA_URL_LENGTH,
} from './garmentItems.js'
import {
  calculateProductionProgress,
  createDefaultProductionTasks,
  isStandardProductionTaskKey,
} from './productionTracking.js'
import { isValidReleaseRecord } from './releaseRecords.js'

const STORAGE_KEY = 'bayotas-tsms.orders.v1'
const STORAGE_VERSION = 1

export const ORDER_STATUSES = [
  'Received',
  'In Progress',
  'Ready',
  'Collected',
  'Cancelled',
]
export const ORDER_PRIORITIES = ['Normal', 'Urgent']

export class OrderStorageError extends Error {
  constructor(message) {
    super(message)
    this.name = 'OrderStorageError'
  }
}

export function getLocalBusinessDate(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const [year, month, day] = value.split('-').map(Number)
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }

  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

export function formatOrderNumber(sequence) {
  return `BT-${String(sequence).padStart(4, '0')}`
}

export function formatQueueNumber(sequence) {
  return `Q-${String(sequence).padStart(3, '0')}`
}

function isValidTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

function validateStoredProductionTasks(tasks, items) {
  if (!Array.isArray(tasks) || tasks.length > 100) {
    return false
  }

  const taskIds = new Set()
  const standardKeys = new Set()
  const itemIds = new Set(items.map((item) => item.itemId))

  for (const task of tasks) {
    if (
      !task ||
      typeof task !== 'object' ||
      Array.isArray(task) ||
      typeof task.taskId !== 'string' ||
      task.taskId.length === 0 ||
      task.taskId.length > 128 ||
      taskIds.has(task.taskId) ||
      typeof task.name !== 'string' ||
      !task.name.trim() ||
      task.name.length > 120 ||
      !['standard', 'custom'].includes(task.kind) ||
      !['order', 'garment'].includes(task.scope) ||
      (task.scope === 'order' && task.itemId !== null) ||
      (task.scope === 'garment' &&
        (typeof task.itemId !== 'string' || !itemIds.has(task.itemId))) ||
      typeof task.isComplete !== 'boolean' ||
      (task.isComplete
        ? !isValidTimestamp(task.completedAt) ||
          typeof task.completedBy !== 'string' ||
          !task.completedBy.trim() ||
          task.completedBy.length > 80
        : task.completedAt !== null || task.completedBy !== '') ||
      typeof task.responsibleName !== 'string' ||
      task.responsibleName.length > 80 ||
      typeof task.remarks !== 'string' ||
      task.remarks.length > 1000 ||
      (task.kind === 'standard' &&
        (!isStandardProductionTaskKey(task.templateKey) ||
          standardKeys.has(task.templateKey))) ||
      (task.kind === 'custom' && task.templateKey !== null)
    ) {
      return false
    }

    taskIds.add(task.taskId)
    if (task.kind === 'standard') {
      standardKeys.add(task.templateKey)
    }
  }

  return true
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('Browser storage is unavailable.')
    }
    return window.localStorage
  } catch {
    throw new OrderStorageError(
      'Order data is unavailable because this browser cannot access local storage.',
    )
  }
}

function validateStatusHistory(history) {
  return (
    Array.isArray(history) &&
    history.length > 0 &&
    history.every(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        ORDER_STATUSES.includes(entry.status) &&
        isValidTimestamp(entry.changedAt),
    )
  )
}

function validateStoredMeasurement(measurement) {
  return Boolean(
    measurement &&
      typeof measurement === 'object' &&
      typeof measurement.measurementId === 'string' &&
      measurement.measurementId.length > 0 &&
      measurement.measurementId.length <= 128 &&
      typeof measurement.label === 'string' &&
      measurement.label.trim().length > 0 &&
      measurement.label.length <= 80 &&
      typeof measurement.value === 'number' &&
      Number.isFinite(measurement.value) &&
      measurement.value > 0 &&
      measurement.value <= 9999 &&
      ['cm', 'in'].includes(measurement.unit),
  )
}

function validateStoredPhoto(photo) {
  return Boolean(
    photo &&
      typeof photo === 'object' &&
      typeof photo.photoId === 'string' &&
      photo.photoId.length > 0 &&
      photo.photoId.length <= 128 &&
      typeof photo.name === 'string' &&
      photo.name.length <= 255 &&
      typeof photo.dataUrl === 'string' &&
      photo.dataUrl.length <= MAX_ORDER_PHOTO_DATA_URL_LENGTH &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo.dataUrl),
  )
}

function validateStoredGarmentItem(item) {
  if (
    !item ||
    typeof item !== 'object' ||
    Array.isArray(item) ||
    typeof item.itemId !== 'string' ||
    item.itemId.length === 0 ||
    item.itemId.length > 128 ||
    !GARMENT_CATEGORIES.includes(item.category) ||
    typeof item.customName !== 'string' ||
    (item.category === 'Custom' && !item.customName.trim()) ||
    item.customName.length > 120 ||
    typeof item.description !== 'string' ||
    item.description.length > 2000 ||
    !Number.isSafeInteger(item.quantity) ||
    item.quantity < 1 ||
    item.quantity > 9999 ||
    typeof item.fabric !== 'string' ||
    item.fabric.length > 120 ||
    typeof item.color !== 'string' ||
    item.color.length > 80 ||
    typeof item.instructions !== 'string' ||
    item.instructions.length > 2000 ||
    typeof item.unitPrice !== 'number' ||
    !Number.isFinite(item.unitPrice) ||
    item.unitPrice < 0 ||
    item.unitPrice > 1000000000 ||
    Math.abs(item.unitPrice * 100 - Math.round(item.unitPrice * 100)) > 1e-7 ||
    !Array.isArray(item.measurements) ||
    !item.measurements.every(validateStoredMeasurement) ||
    !Array.isArray(item.photos) ||
    item.photos.length > MAX_GARMENT_PHOTOS ||
    !item.photos.every(validateStoredPhoto)
  ) {
    return false
  }

  const measurementIds = new Set()
  for (const measurement of item.measurements) {
    if (measurementIds.has(measurement.measurementId)) {
      return false
    }
    measurementIds.add(measurement.measurementId)
  }

  const photoIds = new Set()
  for (const photo of item.photos) {
    if (photoIds.has(photo.photoId)) {
      return false
    }
    photoIds.add(photo.photoId)
  }

  return true
}

function validateStoredOrder(order) {
  return Boolean(
    order &&
      typeof order === 'object' &&
      !Array.isArray(order) &&
      typeof order.orderId === 'string' &&
      /^BT-\d{4,}$/.test(order.orderId) &&
      typeof order.queueDate === 'string' &&
      isValidDateOnly(order.queueDate) &&
      typeof order.queueNumber === 'string' &&
      /^Q-\d{3,}$/.test(order.queueNumber) &&
      typeof order.customerId === 'string' &&
      /^CUS-\d{4,}$/.test(order.customerId) &&
      isValidDateOnly(order.orderDate) &&
      isValidDateOnly(order.requestedPickupDate) &&
      (order.intendedUseDate === '' || isValidDateOnly(order.intendedUseDate)) &&
      ORDER_PRIORITIES.includes(order.priority) &&
      ORDER_STATUSES.includes(order.status) &&
      typeof order.notes === 'string' &&
      order.notes.length <= 2000 &&
      (order.items === undefined ||
        (Array.isArray(order.items) &&
          order.items.every(validateStoredGarmentItem) &&
          new Set(order.items.map((item) => item.itemId)).size ===
            order.items.length)) &&
      (order.productionTasks === undefined ||
        validateStoredProductionTasks(order.productionTasks, order.items ?? [])) &&
      (order.releaseHistory === undefined ||
        (Array.isArray(order.releaseHistory) &&
          order.releaseHistory.length <= 1 &&
          order.releaseHistory.every(
            (release) =>
              isValidReleaseRecord(release) &&
              release.orderId === order.orderId,
          ))) &&
      isValidTimestamp(order.createdAt) &&
      (order.updatedAt === null || isValidTimestamp(order.updatedAt)) &&
      validateStatusHistory(order.statusHistory),
  )
}

function readData() {
  const storage = getStorage()
  let serialized
  try {
    serialized = storage.getItem(STORAGE_KEY)
  } catch {
    throw new OrderStorageError(
      'Order data could not be read from this browser. No changes were made.',
    )
  }

  if (serialized === null) {
    return {
      storage,
      orders: [],
      nextSequence: 1,
      queueCounters: {},
    }
  }

  let data
  try {
    data = JSON.parse(serialized)
  } catch {
    throw new OrderStorageError(
      'Saved order data is corrupted and was not changed. Restore or clear this browser’s order data before editing.',
    )
  }

  const validEnvelope =
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    data.version === STORAGE_VERSION &&
    Number.isSafeInteger(data.nextSequence) &&
    data.nextSequence > 0 &&
    data.queueCounters &&
    typeof data.queueCounters === 'object' &&
    !Array.isArray(data.queueCounters) &&
    Array.isArray(data.orders) &&
    data.orders.every(validateStoredOrder)

  if (!validEnvelope) {
    throw new OrderStorageError(
      'Saved order data has an unsupported or invalid format and was not changed.',
    )
  }

  const orderIds = new Set()
  const queueIds = new Set()
  const releaseIds = new Set()
  let largestOrderSequence = 0
  const largestQueueSequences = {}

  for (const [date, nextQueueSequence] of Object.entries(data.queueCounters)) {
    if (
      !isValidDateOnly(date) ||
      !Number.isSafeInteger(nextQueueSequence) ||
      nextQueueSequence < 1
    ) {
      throw new OrderStorageError(
        'Saved daily queue counters are invalid and were not changed.',
      )
    }
  }

  for (const order of data.orders) {
    if (orderIds.has(order.orderId)) {
      throw new OrderStorageError(
        'Saved order data contains duplicate order numbers and was not changed.',
      )
    }
    orderIds.add(order.orderId)

    const orderSequence = Number(order.orderId.slice(3))
    const queueSequence = Number(order.queueNumber.slice(2))
    const queueKey = `${order.queueDate}:${order.queueNumber}`

    if (
      !Number.isSafeInteger(orderSequence) ||
      orderSequence < 1 ||
      !Number.isSafeInteger(queueSequence) ||
      queueSequence < 1
    ) {
      throw new OrderStorageError(
        'Saved order or queue numbers are invalid and were not changed.',
      )
    }
    if (queueIds.has(queueKey)) {
      throw new OrderStorageError(
        'Saved order data contains duplicate daily queue numbers and was not changed.',
      )
    }

    for (const release of order.releaseHistory ?? []) {
      if (releaseIds.has(release.releaseId)) {
        throw new OrderStorageError(
          'Saved order data contains duplicate release records and was not changed.',
        )
      }
      releaseIds.add(release.releaseId)
    }

    queueIds.add(queueKey)
    largestOrderSequence = Math.max(largestOrderSequence, orderSequence)
    largestQueueSequences[order.queueDate] = Math.max(
      largestQueueSequences[order.queueDate] ?? 0,
      queueSequence,
    )
  }

  if (largestOrderSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OrderStorageError(
      'Order numbers have reached the supported limit. Contact your system administrator.',
    )
  }

  const queueCounters = { ...data.queueCounters }
  for (const [date, largestSequence] of Object.entries(largestQueueSequences)) {
    if (largestSequence >= Number.MAX_SAFE_INTEGER) {
      throw new OrderStorageError(
        'Daily queue numbers have reached the supported limit.',
      )
    }
    queueCounters[date] = Math.max(
      queueCounters[date] ?? 1,
      largestSequence + 1,
    )
  }

  return {
    storage,
    orders: data.orders,
    nextSequence: Math.max(data.nextSequence, largestOrderSequence + 1),
    queueCounters,
  }
}

function saveData(storage, orders, nextSequence, queueCounters) {
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        nextSequence,
        queueCounters,
        orders,
      }),
    )
  } catch (error) {
    if (error?.name === 'QuotaExceededError') {
      throw new OrderStorageError(
        'Order data could not be saved because this browser’s storage is full. Existing orders, payment records, and release history were preserved. Remove some photos or free browser storage, then try again.',
      )
    }
    throw new OrderStorageError(
      'Order data could not be saved. Check browser storage availability and try again.',
    )
  }
}

function validateGarmentItems(items, { allowEmpty = false } = {}) {
  if (!Array.isArray(items)) {
    throw new OrderStorageError('Garment items have an invalid format.')
  }
  if (!allowEmpty && items.length === 0) {
    throw new OrderStorageError('Add at least one garment item before saving the order.')
  }

  const itemIds = new Set()
  const normalizedItems = items.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new OrderStorageError(`Garment item ${index + 1} has invalid details.`)
    }

    const normalized = {
      itemId: String(item.itemId ?? '').trim(),
      category: String(item.category ?? ''),
      customName: String(item.customName ?? '').trim(),
      description: String(item.description ?? '').trim(),
      quantity: Number(item.quantity),
      fabric: String(item.fabric ?? '').trim(),
      color: String(item.color ?? '').trim(),
      instructions: String(item.instructions ?? '').trim(),
      unitPrice: Number(item.unitPrice),
      measurements: [],
      photos: [],
    }

    if (!normalized.itemId || normalized.itemId.length > 128) {
      throw new OrderStorageError(`Garment item ${index + 1} is missing its identifier.`)
    }
    if (itemIds.has(normalized.itemId)) {
      throw new OrderStorageError('Garment items must have unique identifiers.')
    }
    itemIds.add(normalized.itemId)

    if (!GARMENT_CATEGORIES.includes(normalized.category)) {
      throw new OrderStorageError(`Choose a category for garment item ${index + 1}.`)
    }
    if (normalized.category === 'Custom' && !normalized.customName) {
      throw new OrderStorageError(`Enter a custom garment name for item ${index + 1}.`)
    }
    if (normalized.customName.length > 120) {
      throw new OrderStorageError('Custom garment names must be 120 characters or fewer.')
    }
    if (normalized.description.length > 2000) {
      throw new OrderStorageError('Garment descriptions must be 2000 characters or fewer.')
    }
    if (
      !Number.isSafeInteger(normalized.quantity) ||
      normalized.quantity < 1 ||
      normalized.quantity > 9999
    ) {
      throw new OrderStorageError(`Enter a whole quantity from 1 to 9999 for item ${index + 1}.`)
    }
    if (normalized.fabric.length > 120 || normalized.color.length > 80) {
      throw new OrderStorageError('Fabric or color details are too long.')
    }
    if (normalized.instructions.length > 2000) {
      throw new OrderStorageError('Garment instructions must be 2000 characters or fewer.')
    }
    if (
      String(item.unitPrice ?? '').trim() === '' ||
      !Number.isFinite(normalized.unitPrice) ||
      normalized.unitPrice < 0 ||
      normalized.unitPrice > 1000000000 ||
      Math.abs(normalized.unitPrice * 100 - Math.round(normalized.unitPrice * 100)) >
        1e-7
    ) {
      throw new OrderStorageError(
        `Enter a valid unit price with up to two decimal places for garment item ${index + 1}.`,
      )
    }
    normalized.unitPrice = Math.round(normalized.unitPrice * 100) / 100

    if (!Array.isArray(item.measurements)) {
      throw new OrderStorageError(`Measurements for item ${index + 1} have an invalid format.`)
    }
    const measurementIds = new Set()
    const measurementLabels = new Set()
    normalized.measurements = item.measurements.map((measurement, measurementIndex) => {
      if (!measurement || typeof measurement !== 'object' || Array.isArray(measurement)) {
        throw new OrderStorageError(`Measurement ${measurementIndex + 1} on item ${index + 1} is invalid.`)
      }
      const value = Number(measurement.value)
      const nextMeasurement = {
        measurementId: String(measurement.measurementId ?? '').trim(),
        label: String(measurement.label ?? '').trim(),
        value,
        unit: String(measurement.unit ?? ''),
      }
      if (
        !nextMeasurement.measurementId ||
        nextMeasurement.measurementId.length > 128 ||
        !nextMeasurement.label ||
        nextMeasurement.label.length > 80 ||
        !Number.isFinite(value) ||
        value <= 0 ||
        value > 9999 ||
        !['cm', 'in'].includes(nextMeasurement.unit)
      ) {
        throw new OrderStorageError(`Enter a valid value and unit for measurement ${measurementIndex + 1}.`)
      }
      const labelKey = nextMeasurement.label.toLowerCase()
      if (
        measurementIds.has(nextMeasurement.measurementId) ||
        measurementLabels.has(labelKey)
      ) {
        throw new OrderStorageError(`Remove duplicate measurements from item ${index + 1}.`)
      }
      measurementIds.add(nextMeasurement.measurementId)
      measurementLabels.add(labelKey)
      return nextMeasurement
    })

    if (!Array.isArray(item.photos) || item.photos.length > MAX_GARMENT_PHOTOS) {
      throw new OrderStorageError(
        `Each garment can have up to ${MAX_GARMENT_PHOTOS} reference photos.`,
      )
    }
    const photoIds = new Set()
    normalized.photos = item.photos.map((photo, photoIndex) => {
      if (!validateStoredPhoto(photo)) {
        throw new OrderStorageError(`Reference photo ${photoIndex + 1} on item ${index + 1} is invalid.`)
      }
      if (photoIds.has(photo.photoId)) {
        throw new OrderStorageError(`Reference photos on item ${index + 1} must be unique.`)
      }
      photoIds.add(photo.photoId)
      return {
        photoId: photo.photoId,
        name: photo.name,
        dataUrl: photo.dataUrl,
      }
    })

    return normalized
  })

  return normalizedItems
}

function validateOrderInput(input, { allowEmptyItems = false, orderId } = {}) {
  const items = validateGarmentItems(input.items, { allowEmpty: allowEmptyItems })
  const productionTasks = input.productionTasks ?? createDefaultProductionTasks(orderId)
  const order = {
    customerId: String(input.customerId ?? '').trim(),
    orderDate: String(input.orderDate ?? ''),
    requestedPickupDate: String(input.requestedPickupDate ?? ''),
    intendedUseDate: String(input.intendedUseDate ?? ''),
    priority: String(input.priority ?? ''),
    status: String(input.status ?? ''),
    notes: String(input.notes ?? '').trim(),
    items,
    productionTasks,
  }

  if (!/^CUS-\d{4,}$/.test(order.customerId)) {
    throw new OrderStorageError('Select a registered customer for this order.')
  }

  if (!isValidDateOnly(order.orderDate)) {
    throw new OrderStorageError('Enter a valid order date.')
  }
  if (!isValidDateOnly(order.requestedPickupDate)) {
    throw new OrderStorageError('Enter a valid requested pickup date.')
  }
  if (order.requestedPickupDate < order.orderDate) {
    throw new OrderStorageError(
      'Requested pickup date cannot be earlier than the order date.',
    )
  }
  if (
    order.intendedUseDate &&
    (!isValidDateOnly(order.intendedUseDate) ||
      order.intendedUseDate < order.orderDate)
  ) {
    throw new OrderStorageError(
      'Intended-use date must be a valid date on or after the order date.',
    )
  }
  if (!ORDER_PRIORITIES.includes(order.priority)) {
    throw new OrderStorageError('Choose a valid order priority.')
  }
  if (!ORDER_STATUSES.includes(order.status)) {
    throw new OrderStorageError('Choose a valid order status.')
  }
  if (order.notes.length > 2000) {
    throw new OrderStorageError('Order notes must be 2000 characters or fewer.')
  }
  if (!validateStoredProductionTasks(order.productionTasks, order.items)) {
    throw new OrderStorageError(
      'Production checklist data is invalid. Review task names and garment assignments before saving.',
    )
  }

  const customerExists = loadCustomerData().customers.some(
    (customer) => customer.customerId === order.customerId,
  )
  if (!customerExists) {
    throw new OrderStorageError(
      'The selected customer is no longer available. Refresh and select a registered customer.',
    )
  }

  return order
}

function moveRemovedGarmentTasksToOrder(tasks, items) {
  if (!Array.isArray(tasks)) {
    return tasks
  }

  const itemIds = new Set(
    (Array.isArray(items) ? items : [])
      .filter((item) => item && typeof item.itemId === 'string')
      .map((item) => item.itemId),
  )

  return tasks.map((task) =>
    task?.scope === 'garment' && !itemIds.has(task.itemId)
      ? { ...task, scope: 'order', itemId: null }
      : task,
  )
}

function assertReadyChecklist(status, tasks, existingOrder) {
  if (status !== 'Ready' || existingOrder?.status === 'Ready') {
    return
  }

  const { remaining } = calculateProductionProgress(tasks)
  if (remaining > 0) {
    throw new OrderStorageError(
      `Complete all production tasks before marking this order Ready. ${remaining} ${remaining === 1 ? 'task remains' : 'tasks remain'}.`,
    )
  }
}

export function loadOrderData() {
  const { orders, nextSequence, queueCounters } = readData()
  const today = getLocalBusinessDate()
  return {
    orders: [...orders]
      .map((order) => ({
        ...order,
        items: order.items ?? [],
        productionTasks:
          order.productionTasks ?? createDefaultProductionTasks(order.orderId),
      }))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    today,
    nextOrderNumber: formatOrderNumber(nextSequence),
    nextQueueNumber: formatQueueNumber(queueCounters[today] ?? 1),
  }
}

export function createOrder(input) {
  const { storage, orders, nextSequence, queueCounters } = readData()
  if (nextSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OrderStorageError('No additional order numbers can be generated.')
  }

  const orderId = formatOrderNumber(nextSequence)
  const orderFields = validateOrderInput(
    {
      ...input,
      productionTasks:
        input.productionTasks ?? createDefaultProductionTasks(orderId),
    },
    { orderId },
  )
  if (orderFields.status === 'Collected') {
    throw new OrderStorageError(
      'New orders cannot be created as Collected. Record a handover when an order is Ready.',
    )
  }
  assertReadyChecklist(orderFields.status, orderFields.productionTasks)

  const now = new Date()
  const queueDate = getLocalBusinessDate(now)
  const queueSequence = queueCounters[queueDate] ?? 1
  if (queueSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OrderStorageError('No additional queue numbers can be generated today.')
  }

  const order = {
    ...orderFields,
    orderId,
    queueDate,
    queueNumber: formatQueueNumber(queueSequence),
    createdAt: now.toISOString(),
    updatedAt: null,
    statusHistory: [{ status: orderFields.status, changedAt: now.toISOString() }],
  }

  saveData(storage, [...orders, order], nextSequence + 1, {
    ...queueCounters,
    [queueDate]: queueSequence + 1,
  })
  return order
}

export function updateOrder(orderId, input, options) {
  const { storage, orders, nextSequence, queueCounters } = readData()
  const index = orders.findIndex((order) => order.orderId === orderId)

  if (index === -1) {
    throw new OrderStorageError('This order could not be found. Refresh and try again.')
  }

  const previousOrder = orders[index]
  if (
    (previousOrder.status === 'Collected' &&
      input.status !== previousOrder.status) ||
    (input.status === 'Collected' && previousOrder.status !== 'Collected')
  ) {
    throw new OrderStorageError(
      'Use the order release workflow to mark an order Collected. Collected orders cannot be moved back to production.',
    )
  }
  const now = new Date().toISOString()
  const productionTasks = moveRemovedGarmentTasksToOrder(
    input.productionTasks ??
      previousOrder.productionTasks ??
      createDefaultProductionTasks(orderId),
    input.items ?? previousOrder.items ?? [],
  )
  const orderFields = validateOrderInput(
    { ...input, productionTasks },
    { ...options, orderId },
  )
  assertReadyChecklist(orderFields.status, orderFields.productionTasks, previousOrder)
  const statusHistory =
    previousOrder.status === orderFields.status
      ? previousOrder.statusHistory
      : [
          ...previousOrder.statusHistory,
          {
            status: orderFields.status,
            changedAt: options?.statusActor?.changedAt ?? now,
            ...(options?.statusActor
              ? {
                  staffId: options.statusActor.staffId,
                  staffName: options.statusActor.staffName,
                  role: options.statusActor.role,
                }
              : {}),
          },
        ]
  const updatedOrder = {
    ...previousOrder,
    ...orderFields,
    updatedAt: now,
    statusHistory,
  }
  const updatedOrders = [...orders]
  updatedOrders[index] = updatedOrder
  saveData(storage, updatedOrders, nextSequence, queueCounters)
  return updatedOrder
}

export function deleteOrder(orderId) {
  const { storage, orders, nextSequence, queueCounters } = readData()
  const orderToDelete = orders.find((order) => order.orderId === orderId)

  if (!orderToDelete) {
    throw new OrderStorageError('This order could not be found. Refresh and try again.')
  }
  if ((orderToDelete.releaseHistory ?? []).length > 0) {
    throw new OrderStorageError(
      'Orders with release history cannot be deleted. Keep the order to preserve its handover record.',
    )
  }

  const updatedOrders = orders.filter((order) => order.orderId !== orderId)

  saveData(storage, updatedOrders, nextSequence, queueCounters)
}

export function recordOrderCollection(orderId, release) {
  const { storage, orders, nextSequence, queueCounters } = readData()
  const index = orders.findIndex((order) => order.orderId === orderId)

  if (index === -1) {
    throw new OrderStorageError('This order could not be found. Refresh and try again.')
  }

  const currentOrder = orders[index]
  if (currentOrder.status !== 'Ready') {
    throw new OrderStorageError(
      `Only orders marked Ready can be released. This order is ${currentOrder.status}.`,
    )
  }
  if ((currentOrder.releaseHistory ?? []).length > 0) {
    throw new OrderStorageError('This order already has a release record.')
  }
  if (
    !isValidReleaseRecord(release) ||
    release.orderId !== currentOrder.orderId ||
    release.customerId !== currentOrder.customerId ||
    release.queueNumber !== currentOrder.queueNumber ||
    !Array.isArray(currentOrder.items) ||
    currentOrder.items.length !== release.items.length
  ) {
    throw new OrderStorageError(
      'Release details no longer match this order. Refresh and review the handover.',
    )
  }

  const expectedItems = currentOrder.items.map((item) => ({
    itemId: item.itemId,
    name: item.category === 'Custom' ? item.customName : item.category,
    quantity: item.quantity,
  }))
  if (JSON.stringify(expectedItems) !== JSON.stringify(release.items)) {
    throw new OrderStorageError(
      'Garment details changed before release. Refresh and review the handover.',
    )
  }

  if (
    orders.some((order) =>
      (order.releaseHistory ?? []).some(
        (existingRelease) => existingRelease.releaseId === release.releaseId,
      ),
    )
  ) {
    throw new OrderStorageError(
      'This release identifier has already been used. Refresh before trying again.',
    )
  }

  const updatedOrder = {
    ...currentOrder,
    status: 'Collected',
    updatedAt: release.releasedAt,
    statusHistory: [
      ...currentOrder.statusHistory,
      { status: 'Collected', changedAt: release.releasedAt },
    ],
    releaseHistory: [release],
  }
  if (!validateStoredOrder(updatedOrder)) {
    throw new OrderStorageError(
      'The release record could not be validated. No changes were made.',
    )
  }

  const updatedOrders = [...orders]
  updatedOrders[index] = updatedOrder
  saveData(storage, updatedOrders, nextSequence, queueCounters)
  return release
}
