import { useState } from 'react'
import { prepareClothingPhoto } from '../services/customerPhoto.js'
import { isValidPhilippineContactNumber } from '../services/customerStorage.js'

const formatDate = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))

function CustomerForm({
  customer,
  newCustomerRegisteredAt,
  nextCustomerNumber,
  onCancel,
  onSave,
}) {
  const isEditing = Boolean(customer)
  const [values, setValues] = useState({
    fullName: customer?.fullName ?? '',
    contactNumber: customer?.contactNumber ?? '',
    address: customer?.address ?? '',
    clothingPhoto: customer?.clothingPhoto ?? null,
  })
  const [errors, setErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: '' }))
    setSaveError('')
  }

  const handlePhotoChange = async (event) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) {
      return
    }

    setPhotoError('')
    setIsPreparingPhoto(true)
    try {
      const clothingPhoto = await prepareClothingPhoto(file)
      setValues((current) => ({ ...current, clothingPhoto }))
    } catch (error) {
      setPhotoError(error.message || 'The clothing photo could not be prepared.')
    } finally {
      setIsPreparingPhoto(false)
    }
  }

  const removePhoto = () => {
    setValues((current) => ({ ...current, clothingPhoto: null }))
    setPhotoError('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (isPreparingPhoto) {
      return
    }
    const nextErrors = {}
    const fullName = values.fullName.trim()
    const contactNumber = values.contactNumber.trim()
    const address = values.address.trim()

    if (!fullName) {
      nextErrors.fullName = 'Enter the customer’s full name.'
    } else if (fullName.length > 160) {
      nextErrors.fullName = 'Full name must be 160 characters or fewer.'
    }

    if (!contactNumber) {
      nextErrors.contactNumber = 'Enter a contact number.'
    } else if (!isValidPhilippineContactNumber(contactNumber)) {
      nextErrors.contactNumber =
        'Enter a valid Philippine mobile or landline number (for example, 0917 123 4567).'
    }

    if (!address) {
      nextErrors.address = 'Enter the customer’s complete address.'
    } else if (address.length > 1000) {
      nextErrors.address = 'Address must be 1000 characters or fewer.'
    }

    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) {
      return
    }

    setIsSaving(true)
    setSaveError('')
    try {
      onSave({ fullName, contactNumber, address, clothingPhoto: values.clothingPhoto })
    } catch (error) {
      setSaveError(error.message || 'The customer could not be saved.')
      setIsSaving(false)
    }
  }

  return (
    <section aria-labelledby="customer-form-title" className="customer-card customer-form-card">
      <div className="customer-section-heading">
        <div>
          <p className="customer-eyebrow">{isEditing ? 'CUSTOMER DETAILS' : 'NEW PROFILE'}</p>
          <h2 id="customer-form-title">
            {isEditing ? 'Edit customer' : 'Register a customer'}
          </h2>
          <p>Save contact details to keep every fitting and order connected.</p>
        </div>
        <span className="customer-step-badge">
          {isEditing ? 'UPDATE PROFILE' : 'NEW CUSTOMER'}
        </span>
      </div>

      {saveError && (
        <div className="customer-alert customer-alert--error" role="alert">
          {saveError}
        </div>
      )}

      <form className="customer-form" noValidate onSubmit={handleSubmit}>
        <div className="customer-form-grid">
          <label className="customer-field">
            <span>Customer ID</span>
            <input
              aria-describedby="customer-id-help"
              readOnly
              value={customer?.customerId ?? nextCustomerNumber}
            />
            <small id="customer-id-help">
              {isEditing ? 'Permanent ID; it cannot be changed.' : 'Assigned automatically when saved.'}
            </small>
          </label>

          <label className="customer-field">
            <span>Date registered</span>
            <input
              readOnly
              value={formatDate(customer?.registeredAt ?? newCustomerRegisteredAt)}
            />
            <small>{isEditing ? 'Original registration date.' : 'Set automatically when saved.'}</small>
          </label>

          <label className="customer-field customer-field--wide">
            <span>Full name <b aria-hidden="true">*</b></span>
            <input
              aria-describedby={errors.fullName ? 'customer-name-error' : undefined}
              aria-invalid={Boolean(errors.fullName)}
              autoComplete="name"
              maxLength={160}
              onChange={(event) => updateField('fullName', event.target.value)}
              placeholder="e.g. Maria Santos"
              required
              value={values.fullName}
            />
            {errors.fullName && (
              <small className="customer-field-error" id="customer-name-error">
                {errors.fullName}
              </small>
            )}
          </label>

          <label className="customer-field customer-field--wide">
            <span>Contact number <b aria-hidden="true">*</b></span>
            <input
              aria-describedby={errors.contactNumber ? 'customer-phone-error' : 'customer-phone-help'}
              aria-invalid={Boolean(errors.contactNumber)}
              autoComplete="tel"
              inputMode="tel"
              maxLength={40}
              onChange={(event) => updateField('contactNumber', event.target.value)}
              placeholder="0917 123 4567"
              required
              type="tel"
              value={values.contactNumber}
            />
            {errors.contactNumber ? (
              <small className="customer-field-error" id="customer-phone-error">
                {errors.contactNumber}
              </small>
            ) : (
              <small id="customer-phone-help">Use a Philippine mobile or landline number.</small>
            )}
          </label>

          <label className="customer-field customer-field--wide">
            <span>Complete address <b aria-hidden="true">*</b></span>
            <textarea
              aria-describedby={errors.address ? 'customer-address-error' : undefined}
              aria-invalid={Boolean(errors.address)}
              autoComplete="street-address"
              maxLength={1000}
              onChange={(event) => updateField('address', event.target.value)}
              placeholder="House or unit, street, barangay, city or municipality, province"
              required
              rows={4}
              value={values.address}
            />
            {errors.address && (
              <small className="customer-field-error" id="customer-address-error">
                {errors.address}
              </small>
            )}
          </label>

          <div className="customer-field customer-field--wide customer-photo-field">
            <label htmlFor="customer-clothing-photo">Clothing photo (optional)</label>
            <input
              accept="image/*"
              aria-describedby={photoError ? 'customer-photo-error' : 'customer-photo-help'}
              aria-invalid={Boolean(photoError)}
              disabled={isPreparingPhoto}
              id="customer-clothing-photo"
              onChange={handlePhotoChange}
              type="file"
            />
            <small id="customer-photo-help">
              Add a garment reference photo. It is resized and stored on this device only.
            </small>
            {photoError && (
              <small className="customer-field-error" id="customer-photo-error" role="alert">
                {photoError}
              </small>
            )}
            {values.clothingPhoto && (
              <div className="customer-photo-preview">
                <img alt="Clothing reference preview" src={values.clothingPhoto} />
                <button
                  className="customer-text-button"
                  disabled={isPreparingPhoto}
                  onClick={removePhoto}
                  type="button"
                >
                  Remove clothing photo
                </button>
              </div>
            )}
          </div>
        </div>

        <p className="customer-required-note">
          <b aria-hidden="true">*</b> Required fields
        </p>

        <div className="customer-form-actions">
          <button
            className="customer-button customer-button--secondary"
            disabled={isPreparingPhoto}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="customer-button customer-button--primary"
            disabled={isSaving || isPreparingPhoto}
            type="submit"
          >
            {isPreparingPhoto
              ? 'Preparing photo…'
              : isSaving
                ? 'Saving…'
                : isEditing
                  ? 'Save changes'
                  : 'Save customer'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default CustomerForm
