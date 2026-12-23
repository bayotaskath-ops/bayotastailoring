const STORAGE_KEY = 'bayotas-tsms.activity-logs.v1'
const STORAGE_VERSION = 1

export class ActivityLogStorageError extends Error {
  constructor(message) { super(message); this.name = 'ActivityLogStorageError' }
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) throw new Error()
    return window.localStorage
  } catch {
    throw new ActivityLogStorageError('Activity log storage is unavailable.')
  }
}

function isTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

function validateEntry(entry) {
  return Boolean(
    entry &&
    typeof entry.activityId === 'string' &&
    /^ACT-\d{4,}$/.test(entry.activityId) &&
    typeof entry.actionType === 'string' &&
    typeof entry.description === 'string' &&
    typeof entry.staffId === 'string' &&
    typeof entry.staffName === 'string' &&
    typeof entry.staffRole === 'string' &&
    isTimestamp(entry.createdAt),
  )
}

function validateEnvelope(data) {
  return Boolean(
    data &&
    data.version === STORAGE_VERSION &&
    Number.isSafeInteger(data.nextSequence) &&
    data.nextSequence >= 1 &&
    Array.isArray(data.entries) &&
    data.entries.every(validateEntry),
  )
}

function saveData(storage, data) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(data)) }
  catch (error) {
    throw new ActivityLogStorageError(
      error?.name === 'QuotaExceededError'
        ? 'Activity logs could not be saved because browser storage is full.'
        : 'Activity logs could not be saved.',
    )
  }
}

export function loadActivityLogData() {
  const storage = getStorage()
  const serialized = storage.getItem(STORAGE_KEY)
  if (serialized === null) {
    const data = { version: STORAGE_VERSION, nextSequence: 1, entries: [] }
    saveData(storage, data)
    return data
  }
  try {
    const data = JSON.parse(serialized)
    if (!validateEnvelope(data)) throw new Error()
    return data
  } catch {
    throw new ActivityLogStorageError(
      'Saved activity log data is malformed or unsupported and was not changed.',
    )
  }
}

export function recordActivity(activeStaff, input) {
  const data = loadActivityLogData()
  const actionType = String(input?.actionType ?? '').trim()
  const description = String(input?.description ?? '').trim()
  const relatedId = String(input?.relatedId ?? '').trim()
  if (!actionType || !description) {
    throw new ActivityLogStorageError('An activity action and description are required.')
  }
  const entry = {
    activityId: `ACT-${String(data.nextSequence).padStart(4, '0')}`,
    actionType,
    description,
    relatedId,
    staffId: activeStaff?.staffId ?? 'STAFF-0001',
    staffName: activeStaff?.fullName ?? 'Alma Bayotas',
    staffRole: activeStaff?.role ?? 'Owner',
    createdAt: new Date().toISOString(),
  }
  const duplicate = data.entries.find((existing) =>
    existing.actionType === entry.actionType &&
    existing.description === entry.description &&
    existing.relatedId === entry.relatedId &&
    existing.staffId === entry.staffId &&
    Math.abs(Date.parse(existing.createdAt) - Date.parse(entry.createdAt)) < 5000,
  )
  if (duplicate) {
    return duplicate
  }
  const next = {
    ...data,
    nextSequence: data.nextSequence + 1,
    entries: [entry, ...data.entries],
  }
  saveData(getStorage(), next)
  return entry
}
