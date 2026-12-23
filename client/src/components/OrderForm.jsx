import { useState } from 'react'
import GarmentItemsEditor from './GarmentItemsEditor.jsx'
import { createEmptyGarmentItem } from '../services/garmentItems.js'
import { isValidDateOnly } from '../services/orderStorage.js'

function OrderForm({
  customers,
  newOrderDate,
  nextOrderNumber,
  nextQueueNumber,
  onCancel,
  onOpenCustomer,
  onSave,
  order,
}) {
  const isEditing = Boolean(order)
  const [values, setValues] = useState({
    customerId: order?.customerId ?? '',
    orderDate: order?.orderDate ?? newOrderDate,
    requestedPickupDate: order?.requestedPickupDate ?? '',
    intendedUseDate: order?.intendedUseDate ?? '',
    priority: order?.priority ?? 'Normal',
    status: order?.status ?? 'Received',
    notes: order?.notes ?? '',
    items: order?.items ?? [],
  })
  const [errors, setErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [processingItemIds, setProcessingItemIds] = useState([])

  const selectedCustomer = customers.find(
    (customer) => customer.customerId === values.customerId,
  )

  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: '' }))
    setSaveError('')
  }

  const addGarmentItem = () => {
    setValues((current) => ({
      ...current,
      items: [...current.items, createEmptyGarmentItem()],
    }))
    setErrors((current) => ({ ...current, items: '' }))
    setSaveError('')
  }

  const updatePhotoProcessing = (itemId, isProcessing) => {
    setProcessingItemIds((current) =>
      isProcessing
        ? [...new Set([...current, itemId])]
        : current.filter((id) => id !== itemId),
    )
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = {}

    if (!values.customerId || !selectedCustomer) {
      nextErrors.customerId = 'Select an existing customer.'
    }
    if (!isValidDateOnly(values.orderDate)) {
      nextErrors.orderDate = 'Enter a valid order date.'
    }
    if (!isValidDateOnly(values.requestedPickupDate)) {
      nextErrors.requestedPickupDate = 'Choose a requested pickup date.'
    } else if (
      isValidDateOnly(values.orderDate) &&
      values.requestedPickupDate < values.orderDate
    ) {
      nextErrors.requestedPickupDate =
        'Pickup date cannot be earlier than the order date.'
    }
    if (
      values.intendedUseDate &&
      (!isValidDateOnly(values.intendedUseDate) ||
        (isValidDateOnly(values.orderDate) &&
          values.intendedUseDate < values.orderDate))
    ) {
      nextErrors.intendedUseDate =
        'Intended-use date must be on or after the order date.'
    }
    if (values.notes.trim().length > 2000) {
      nextErrors.notes = 'Instructions must be 2000 characters or fewer.'
    }
    if (values.items.length === 0) {
      nextErrors.items = 'Add at least one garment item before saving the order.'
    }
    if (processingItemIds.length > 0) {
      nextErrors.items = 'Wait for garment photos to finish preparing before saving.'
    }

    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) {
      return
    }

    setIsSaving(true)
    setSaveError('')
    try {
      onSave({
        ...values,
        notes: values.notes.trim(),
      })
    } catch (error) {
      setSaveError(error.message || 'The order could not be saved.')
      setIsSaving(false)
    }
  }

  return (
    <section aria-labelledby="order-form-title" className="customer-card order-form-card">
      <div className="customer-section-heading">
        <div>
          <p className="customer-eyebrow">{isEditing ? 'ORDER DETAILS' : 'NEW ORDER'}</p>
          <h2 id="order-form-title">{isEditing ? 'Edit order' : 'Create an order'}</h2>
          <p>Keep pickup dates and customer instructions easy to find.</p>
        </div>
        <span className="customer-step-badge">{isEditing ? order.orderId : 'NEW ORDER'}</span>
      </div>

      {saveError && (
        <div className="customer-alert customer-alert--error" role="alert">
          {saveError}
        </div>
      )}

      <form className="customer-form" noValidate onSubmit={handleSubmit}>
        <div className="order-reference-row">
          <label className="customer-field">
            <span>Order number</span>
            <input readOnly value={order?.orderId ?? nextOrderNumber} />
            <small>Assigned automatically and never reused.</small>
          </label>
          <label className="customer-field">
            <span>Daily queue number</span>
            <input readOnly value={order?.queueNumber ?? nextQueueNumber} />
            <small>
              {order
                ? `Created ${order.queueDate}; queue is kept with this order.`
                : 'Assigned for today’s local business date.'}
            </small>
          </label>
        </div>

        <div className="customer-form-grid">
          <label className="customer-field customer-field--wide">
            <span>Customer <b aria-hidden="true">*</b></span>
            <select
              aria-describedby={errors.customerId ? 'order-customer-error' : 'order-customer-help'}
              aria-invalid={Boolean(errors.customerId)}
              onChange={(event) => updateField('customerId', event.target.value)}
              required
              value={values.customerId}
            >
              <option value="">Select a registered customer</option>
              {customers.map((customer) => (
                <option key={customer.customerId} value={customer.customerId}>
                  {customer.fullName} · {customer.customerId} · {customer.contactNumber}
                </option>
              ))}
            </select>
            {errors.customerId ? (
              <small className="customer-field-error" id="order-customer-error">
                {errors.customerId}
              </small>
            ) : (
              <small id="order-customer-help">
                Select a saved customer; orders are linked to their customer ID.
              </small>
            )}
            {selectedCustomer && (
              <div className="order-selected-customer">
                <span>
                  {selectedCustomer.customerId} · {selectedCustomer.contactNumber}
                </span>
                <button
                  className="customer-text-button"
                  onClick={() => onOpenCustomer(selectedCustomer.customerId)}
                  type="button"
                >
                  Open customer profile
                </button>
              </div>
            )}
          </label>

          <label className="customer-field">
            <span>Order date <b aria-hidden="true">*</b></span>
            <input
              aria-describedby={errors.orderDate ? 'order-date-error' : undefined}
              aria-invalid={Boolean(errors.orderDate)}
              onChange={(event) => updateField('orderDate', event.target.value)}
              required
              type="date"
              value={values.orderDate}
            />
            {errors.orderDate && (
              <small className="customer-field-error" id="order-date-error">
                {errors.orderDate}
              </small>
            )}
          </label>

          <label className="customer-field order-pickup-field">
            <span>Requested pickup date <b aria-hidden="true">*</b></span>
            <input
              aria-describedby={errors.requestedPickupDate ? 'order-pickup-error' : 'order-pickup-help'}
              aria-invalid={Boolean(errors.requestedPickupDate)}
              onChange={(event) =>
                updateField('requestedPickupDate', event.target.value)
              }
              required
              type="date"
              value={values.requestedPickupDate}
            />
            {errors.requestedPickupDate ? (
              <small className="customer-field-error" id="order-pickup-error">
                {errors.requestedPickupDate}
              </small>
            ) : (
              <small id="order-pickup-help">The date the customer is requesting.</small>
            )}
          </label>

          <label className="customer-field">
            <span>Intended-use date</span>
            <input
              aria-describedby={errors.intendedUseDate ? 'order-intended-error' : undefined}
              aria-invalid={Boolean(errors.intendedUseDate)}
              onChange={(event) => updateField('intendedUseDate', event.target.value)}
              type="date"
              value={values.intendedUseDate}
            />
            {errors.intendedUseDate && (
              <small className="customer-field-error" id="order-intended-error">
                {errors.intendedUseDate}
              </small>
            )}
            <small>For a wedding, birthday, school opening, or other event.</small>
          </label>

          <label className="customer-field">
            <span>Priority</span>
            <select
              onChange={(event) => updateField('priority', event.target.value)}
              value={values.priority}
            >
              <option value="Normal">Normal</option>
              <option value="Urgent">Urgent</option>
            </select>
          </label>

          <label className="customer-field">
            <span>Order status</span>
            <select
              disabled={isEditing && order.status === 'Collected'}
              onChange={(event) => updateField('status', event.target.value)}
              value={values.status}
            >
              {['Received', 'In Progress', 'Ready', 'Collected', 'Cancelled'].map(
                (status) => (
                  <option
                    disabled={status === 'Collected' && order?.status !== 'Collected'}
                    key={status}
                    value={status}
                  >
                    {status}
                  </option>
                ),
              )}
            </select>
            {order?.status === 'Collected' && (
              <small>Collected orders cannot be returned to production.</small>
            )}
          </label>

          <label className="customer-field customer-field--wide">
            <span>General instructions or notes</span>
            <textarea
              aria-describedby={errors.notes ? 'order-notes-error' : undefined}
              aria-invalid={Boolean(errors.notes)}
              maxLength={2000}
              onChange={(event) => updateField('notes', event.target.value)}
              placeholder="Add fitting notes, special instructions, or reminders"
              rows={4}
              value={values.notes}
            />
            {errors.notes && (
              <small className="customer-field-error" id="order-notes-error">
                {errors.notes}
              </small>
            )}
          </label>
        </div>

        <GarmentItemsEditor
          items={values.items}
          onAddItem={addGarmentItem}
          onChange={(updateItems) => {
            setValues((current) => ({
              ...current,
              items: updateItems(current.items),
            }))
            setErrors((current) => ({ ...current, items: '' }))
            setSaveError('')
          }}
          onProcessingChange={updatePhotoProcessing}
          productionTasks={order?.productionTasks ?? []}
        />
        {errors.items && (
          <div className="customer-alert customer-alert--error" role="alert">
            {errors.items}
          </div>
        )}

        <p className="customer-required-note">
          <b aria-hidden="true">*</b> Required fields
        </p>

        <div className="customer-form-actions">
          <button
            className="customer-button customer-button--secondary"
            disabled={isSaving || processingItemIds.length > 0}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="customer-button customer-button--primary"
            disabled={isSaving || customers.length === 0 || processingItemIds.length > 0}
            type="submit"
          >
            {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Save order'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default OrderForm
