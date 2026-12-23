const STORAGE_KEY = 'bayotas-tsms.staff.v1'
const ACTIVE_USER_KEY = 'bayotas-tsms.active-staff.v1'
const STORAGE_VERSION = 1

export const STAFF_ROLES = ['Owner', 'Staff']
export const STAFF_STATUSES = ['Active', 'Inactive']

export class StaffStorageError extends Error {
  constructor(message) {
    super(message)
    this.name = 'StaffStorageError'
  }
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('Browser storage is unavailable.')
    }
    return window.localStorage
  } catch {
    throw new StaffStorageError(
      'Staff data is unavailable because this browser cannot access local storage.',
    )
  }
}

function isTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

function validateStaff(staff) {
  return Boolean(
    staff &&
      typeof staff === 'object' &&
      typeof staff.staffId === 'string' &&
      /^STAFF-\d{4,}$/.test(staff.staffId) &&
      typeof staff.fullName === 'string' &&
      staff.fullName.trim().length > 0 &&
      staff.fullName.length <= 120 &&
      typeof staff.contactNumber === 'string' &&
      staff.contactNumber.length <= 40 &&
      typeof staff.address === 'string' &&
      staff.address.length <= 500 &&
      typeof staff.position === 'string' &&
      staff.position.trim().length > 0 &&
      staff.position.length <= 120 &&
      STAFF_ROLES.includes(staff.role) &&
      STAFF_STATUSES.includes(staff.accountStatus) &&
      isTimestamp(staff.dateAdded) &&
      typeof staff.isOwner === 'boolean',
  )
}

function createOwnerRecord() {
  return {
    staffId: 'STAFF-0001',
    fullName: 'Alma Bayotas',
    contactNumber: '',
    address: '',
    position: 'Shop Owner',
    role: 'Owner',
    accountStatus: 'Active',
    dateAdded: new Date().toISOString(),
    isOwner: true,
  }
}

function migrateDefaultOwnerName(data, storage) {
  const owner = data.staff.find((staff) => staff.isOwner)
  if (!owner || owner.fullName !== 'Mark Bayotas') {
    return data
  }

  const migratedData = {
    ...data,
    staff: data.staff.map((staff) =>
      staff.staffId === owner.staffId
        ? { ...staff, fullName: 'Alma Bayotas' }
        : staff,
    ),
  }
  saveData(storage, migratedData)
  return migratedData
}

function validateEnvelope(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    data.version !== STORAGE_VERSION ||
    !Number.isSafeInteger(data.nextSequence) ||
    data.nextSequence < 2 ||
    !Array.isArray(data.staff) ||
    data.staff.length === 0 ||
    !data.staff.every(validateStaff)
  ) {
    return false
  }
  const ids = data.staff.map((staff) => staff.staffId)
  if (new Set(ids).size !== ids.length) {
    return false
  }
  const owners = data.staff.filter((staff) => staff.isOwner || staff.role === 'Owner')
  return (
    owners.length === 1 &&
    owners[0].staffId === 'STAFF-0001' &&
    owners[0].role === 'Owner' &&
    owners[0].accountStatus === 'Active'
  )
}

function saveData(storage, data) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (error) {
    if (error?.name === 'QuotaExceededError') {
      throw new StaffStorageError(
        'Staff data could not be saved because this browser storage is full. Existing staff records were preserved.',
      )
    }
    throw new StaffStorageError(
      'Staff data could not be saved. Check browser storage availability and try again.',
    )
  }
}

export function loadStaffData() {
  const storage = getStorage()
  const serialized = storage.getItem(STORAGE_KEY)
  if (serialized === null) {
    const data = {
      version: STORAGE_VERSION,
      nextSequence: 2,
      staff: [createOwnerRecord()],
    }
    saveData(storage, data)
    return data
  }
  try {
    const data = JSON.parse(serialized)
    if (!validateEnvelope(data)) {
      throw new StaffStorageError(
        'Saved staff data is malformed or unsupported and was not changed.',
      )
    }
    return migrateDefaultOwnerName(data, storage)
  } catch (error) {
    if (error instanceof StaffStorageError) {
      throw error
    }
    throw new StaffStorageError(
      'Saved staff data could not be parsed and was not changed.',
    )
  }
}

export function formatStaffId(sequence) {
  return `STAFF-${String(sequence).padStart(4, '0')}`
}

export function createStaff(input) {
  const { storage, staff, nextSequence } = (() => {
    const data = loadStaffData()
    return { storage: getStorage(), ...data }
  })()

  const normalized = normalizeStaffInput(input)
  if (staff.some((member) =>
    member.fullName.trim().toLowerCase() === normalized.fullName.trim().toLowerCase()
  )) {
    throw new StaffStorageError('A staff member with this name already exists.')
  }
  if (nextSequence >= Number.MAX_SAFE_INTEGER) {
    throw new StaffStorageError('Staff IDs have reached the supported limit.')
  }
  const newStaff = {
    ...normalized,
    staffId: formatStaffId(nextSequence),
    role: 'Staff',
    accountStatus: 'Active',
    dateAdded: new Date().toISOString(),
    isOwner: false,
  }
  const data = {
    version: STORAGE_VERSION,
    nextSequence: nextSequence + 1,
    staff: [...staff, newStaff],
  }
  if (!validateEnvelope(data)) {
    throw new StaffStorageError('The staff record could not be validated.')
  }
  saveData(storage, data)
  return newStaff
}

function normalizeStaffInput(input) {
  const fullName = String(input?.fullName ?? '').trim()
  const contactNumber = String(input?.contactNumber ?? '').trim()
  const address = String(input?.address ?? '').trim()
  const position = String(input?.position ?? '').trim()
  if (!fullName || fullName.length > 120) {
    throw new StaffStorageError('Enter the staff member’s full name.')
  }
  if (contactNumber.length > 40) {
    throw new StaffStorageError('Contact number must be 40 characters or fewer.')
  }
  if (address.length > 500) {
    throw new StaffStorageError('Address must be 500 characters or fewer.')
  }
  if (!position || position.length > 120) {
    throw new StaffStorageError('Enter the staff member’s position.')
  }
  return { fullName, contactNumber, address, position }
}

export function updateStaff(staffId, input) {
  const data = loadStaffData()
  const storage = getStorage()
  const index = data.staff.findIndex((staff) => staff.staffId === staffId)
  if (index === -1) {
    throw new StaffStorageError('The staff record could not be found.')
  }
  const previous = data.staff[index]
  const normalized = normalizeStaffInput(input)
  let role = previous.role
  let accountStatus = previous.accountStatus
  if (!previous.isOwner) {
    if (input?.role && STAFF_ROLES.includes(input.role)) {
      role = input.role
    }
    if (input?.accountStatus && STAFF_STATUSES.includes(input.accountStatus)) {
      accountStatus = input.accountStatus
    }
  } else {
    role = 'Owner'
    accountStatus = 'Active'
  }
  const updated = { ...previous, ...normalized, role, accountStatus }
  const staff = [...data.staff]
  staff[index] = updated
  const next = { ...data, staff }
  if (!validateEnvelope(next)) {
    throw new StaffStorageError('The updated staff record could not be validated.')
  }
  saveData(storage, next)
  return updated
}

export function setStaffAccountStatus(staffId, accountStatus) {
  const data = loadStaffData()
  const member = data.staff.find((staff) => staff.staffId === staffId)
  if (!member) {
    throw new StaffStorageError('The staff record could not be found.')
  }
  if (member.isOwner) {
    throw new StaffStorageError('The owner account cannot be deactivated.')
  }
  if (!STAFF_STATUSES.includes(accountStatus)) {
    throw new StaffStorageError('Choose a valid account status.')
  }
  return updateStaff(staffId, {
    fullName: member.fullName,
    contactNumber: member.contactNumber,
    address: member.address,
    position: member.position,
    role: member.role,
    accountStatus,
  })
}

export function deleteStaff(staffId) {
  const data = loadStaffData()
  const member = data.staff.find((staff) => staff.staffId === staffId)
  if (!member) {
    throw new StaffStorageError('The staff record could not be found.')
  }
  if (member.isOwner) {
    throw new StaffStorageError('The owner record cannot be deleted.')
  }
  const next = {
    ...data,
    staff: data.staff.filter((staff) => staff.staffId !== staffId),
  }
  saveData(getStorage(), next)
  const activeId = getActiveStaffId()
  if (activeId === staffId) {
    saveActiveStaffId('STAFF-0001')
  }
}

export function getOwnerStaff(data = loadStaffData()) {
  return data.staff.find((staff) => staff.isOwner) ?? data.staff.find((staff) =>
    staff.role === 'Owner'
  ) ?? data.staff[0]
}

export function getActiveStaffId() {
  try {
    return getStorage().getItem(ACTIVE_USER_KEY) || 'STAFF-0001'
  } catch {
    return 'STAFF-0001'
  }
}

export function saveActiveStaffId(staffId) {
  const data = loadStaffData()
  const member = data.staff.find((staff) => staff.staffId === staffId)
  if (!member || member.accountStatus !== 'Active') {
    throw new StaffStorageError(
      'Inactive or missing staff accounts cannot be selected as the active local identity.',
    )
  }
  getStorage().setItem(ACTIVE_USER_KEY, staffId)
  return member
}

export function resolveActiveStaff(data = loadStaffData()) {
  const activeId = getActiveStaffId()
  const selected = data.staff.find((staff) =>
    staff.staffId === activeId && staff.accountStatus === 'Active'
  )
  return selected ?? getOwnerStaff(data)
}
