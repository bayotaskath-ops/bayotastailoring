import { MAX_CLOTHING_PHOTO_DATA_URL_LENGTH } from './customerPhoto.js'

const STORAGE_KEY = 'bayotas-tsms.customers.v1'
const STORAGE_VERSION = 1

function isValidClothingPhoto(photo) {
  return (
    photo === null ||
    (typeof photo === 'string' &&
      photo.length <= MAX_CLOTHING_PHOTO_DATA_URL_LENGTH &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))
  )
}

export class CustomerStorageError extends Error {
  constructor(message) {
    super(message)
    this.name = 'CustomerStorageError'
  }
}

export function isValidPhilippineContactNumber(value) {
  const input = String(value ?? '').trim()
  if (!input || !/^[+0-9().\-\s]+$/.test(input)) {
    return false
  }

  let digits = input.replace(/\D/g, '')
  if (input.startsWith('+')) {
    if (!input.startsWith('+63')) {
      return false
    }
    digits = digits.slice(2)
  } else if (digits.startsWith('63') && digits.length >= 11) {
    digits = digits.slice(2)
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  return /^9\d{9}$/.test(digits) || /^[2-8]\d{7,9}$/.test(digits)
}

function customerNumberFor(sequence) {
  return `CUS-${String(sequence).padStart(4, '0')}`
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('Browser storage is unavailable.')
    }
    return window.localStorage
  } catch {
    throw new CustomerStorageError(
      'Customer data is unavailable because this browser cannot access local storage.',
    )
  }
}

function validateStoredCustomer(customer) {
  if (!customer || typeof customer !== 'object' || Array.isArray(customer)) {
    return false
  }

  return (
    typeof customer.customerId === 'string' &&
    /^CUS-\d{4,}$/.test(customer.customerId) &&
    typeof customer.fullName === 'string' &&
    customer.fullName.trim().length > 0 &&
    typeof customer.contactNumber === 'string' &&
    customer.contactNumber.trim().length > 0 &&
    typeof customer.address === 'string' &&
    customer.address.trim().length > 0 &&
    typeof customer.registeredAt === 'string' &&
    !Number.isNaN(Date.parse(customer.registeredAt)) &&
    (customer.clothingPhoto === undefined || isValidClothingPhoto(customer.clothingPhoto))
  )
}

function readData() {
  const storage = getStorage()
  let serialized

  try {
    serialized = storage.getItem(STORAGE_KEY)
  } catch {
    throw new CustomerStorageError(
      'Customer data could not be read from this browser. No changes were made.',
    )
  }

  if (serialized === null) {
    return { nextSequence: 1, customers: [], storage }
  }

  let data
  try {
    data = JSON.parse(serialized)
  } catch {
    throw new CustomerStorageError(
      'Saved customer data is corrupted and was not changed. Restore or clear this browser’s customer data before editing.',
    )
  }

  const validEnvelope =
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    data.version === STORAGE_VERSION &&
    Number.isSafeInteger(data.nextSequence) &&
    data.nextSequence > 0 &&
    Array.isArray(data.customers)
  const uniqueIds = new Set()
  let largestSequence = 0

  if (!validEnvelope || !data.customers.every(validateStoredCustomer)) {
    throw new CustomerStorageError(
      'Saved customer data has an unsupported or invalid format and was not changed.',
    )
  }

  for (const customer of data.customers) {
    if (uniqueIds.has(customer.customerId)) {
      throw new CustomerStorageError(
        'Saved customer data contains duplicate IDs and was not changed.',
      )
    }
    uniqueIds.add(customer.customerId)
    const sequence = Number(customer.customerId.slice(4))
    if (!Number.isSafeInteger(sequence) || sequence < 1) {
      throw new CustomerStorageError(
        'Saved customer data contains an invalid ID and was not changed.',
      )
    }
    largestSequence = Math.max(largestSequence, sequence)
  }

  if (largestSequence >= Number.MAX_SAFE_INTEGER) {
    throw new CustomerStorageError(
      'Customer IDs have reached the supported limit. Contact your system administrator.',
    )
  }

  return {
    nextSequence: Math.max(data.nextSequence, largestSequence + 1),
    customers: data.customers,
    storage,
  }
}

function saveData(storage, customers, nextSequence) {
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        nextSequence,
        customers,
      }),
    )
  } catch {
    throw new CustomerStorageError(
      'Customer data could not be saved. Check browser storage availability and try again.',
    )
  }
}

function validateCustomerInput(input) {
  const customer = {
    fullName: String(input.fullName ?? '').trim(),
    contactNumber: String(input.contactNumber ?? '').trim(),
    address: String(input.address ?? '').trim(),
  }

  if (Object.prototype.hasOwnProperty.call(input, 'clothingPhoto')) {
    customer.clothingPhoto = input.clothingPhoto ?? null
    if (!isValidClothingPhoto(customer.clothingPhoto)) {
      throw new CustomerStorageError(
        'The clothing photo is invalid or too large. Choose another image and try again.',
      )
    }
  }

  if (!customer.fullName || customer.fullName.length > 160) {
    throw new CustomerStorageError('Enter a full name of no more than 160 characters.')
  }
  if (
    customer.contactNumber.length > 40 ||
    !isValidPhilippineContactNumber(customer.contactNumber)
  ) {
    throw new CustomerStorageError(
      'Enter a valid Philippine mobile or landline number, such as 0917 123 4567.',
    )
  }
  if (!customer.address || customer.address.length > 1000) {
    throw new CustomerStorageError('Enter a complete address of no more than 1000 characters.')
  }

  return customer
}

export function loadCustomerData() {
  const { customers, nextSequence } = readData()
  return {
    customers: [...customers].sort(
      (left, right) =>
        Number(right.customerId.slice(4)) - Number(left.customerId.slice(4)),
    ),
    nextCustomerNumber: customerNumberFor(nextSequence),
  }
}

export function createCustomer(input) {
  const customerFields = validateCustomerInput(input)
  const { storage, customers, nextSequence } = readData()
  if (nextSequence >= Number.MAX_SAFE_INTEGER) {
    throw new CustomerStorageError('No additional customer IDs can be generated.')
  }

  const customer = {
    ...customerFields,
    clothingPhoto: customerFields.clothingPhoto ?? null,
    customerId: customerNumberFor(nextSequence),
    registeredAt: new Date().toISOString(),
    updatedAt: null,
  }
  saveData(storage, [...customers, customer], nextSequence + 1)
  return customer
}

export function updateCustomer(customerId, input) {
  const customerFields = validateCustomerInput(input)
  const { storage, customers, nextSequence } = readData()
  const index = customers.findIndex((customer) => customer.customerId === customerId)

  if (index === -1) {
    throw new CustomerStorageError('This customer could not be found. Refresh and try again.')
  }

  const updatedCustomer = {
    ...customers[index],
    ...customerFields,
    updatedAt: new Date().toISOString(),
  }
  const updatedCustomers = [...customers]
  updatedCustomers[index] = updatedCustomer
  saveData(storage, updatedCustomers, nextSequence)
  return updatedCustomer
}

export function deleteCustomer(customerId) {
  const { storage, customers, nextSequence } = readData()
  const updatedCustomers = customers.filter((customer) => customer.customerId !== customerId)

  if (updatedCustomers.length === customers.length) {
    throw new CustomerStorageError('This customer could not be found. Refresh and try again.')
  }

  saveData(storage, updatedCustomers, nextSequence)
}
