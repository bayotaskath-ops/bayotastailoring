import { useRef, useState } from 'react'
import Icon from './Icon.jsx'
import useDialogFocus from '../hooks/useDialogFocus.js'
import {
  calculateOrderTotals,
  COMMON_MEASUREMENT_LABELS,
  createLocalId,
  formatPhp,
  getItemSubtotal,
  GARMENT_CATEGORIES,
  MAX_GARMENT_PHOTOS,
  MAX_ORDER_PHOTO_DATA_URL_LENGTH,
} from '../services/garmentItems.js'
import { prepareClothingPhoto } from '../services/customerPhoto.js'

function GarmentItemCard({
  index,
  item,
  onProcessingChange,
  onRemove,
  onUpdate,
}) {
  const [measurementChoice, setMeasurementChoice] = useState('')
  const [customMeasurementLabel, setCustomMeasurementLabel] = useState('')
  const [measurementValue, setMeasurementValue] = useState('')
  const [measurementUnit, setMeasurementUnit] = useState('cm')
  const [measurementError, setMeasurementError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [photoToRemove, setPhotoToRemove] = useState(null)
  const photoDialogRef = useRef(null)
  useDialogFocus(
    photoDialogRef,
    () => setPhotoToRemove(null),
    photoToRemove?.photoId ?? '',
  )
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false)
  const photos = Array.isArray(item.photos) ? item.photos : []
  const measurements = Array.isArray(item.measurements) ? item.measurements : []
  const displayName =
    item.category === 'Custom' ? item.customName || 'Custom garment' : item.category || 'Garment'

  const updateItem = (field, value) => {
    onUpdate(item.itemId, (current) => ({ ...current, [field]: value }))
  }

  const updateMeasurement = (measurementId, field, value) => {
    onUpdate(item.itemId, (current) => ({
      ...current,
      measurements: current.measurements.map((measurement) =>
        measurement.measurementId === measurementId
          ? { ...measurement, [field]: value }
          : measurement,
      ),
    }))
    setMeasurementError('')
  }

  const addMeasurement = () => {
    const label =
      measurementChoice === '__custom'
        ? customMeasurementLabel.trim()
        : measurementChoice
    const value = Number(measurementValue)

    if (!label || !Number.isFinite(value) || value <= 0) {
      setMeasurementError('Choose a label and enter a measurement greater than zero.')
      return
    }
    if (measurements.some((measurement) => measurement.label.toLowerCase() === label.toLowerCase())) {
      setMeasurementError('That measurement is already listed. Edit its value instead.')
      return
    }

    onUpdate(item.itemId, (current) => ({
      ...current,
      measurements: [
        ...current.measurements,
        {
          measurementId: createLocalId('measurement'),
          label,
          value: String(value),
          unit: measurementUnit,
        },
      ],
    }))
    setMeasurementChoice('')
    setCustomMeasurementLabel('')
    setMeasurementValue('')
    setMeasurementUnit('cm')
    setMeasurementError('')
  }

  const handlePhotoSelection = async (event) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (selectedFiles.length === 0) {
      return
    }

    const availableSlots = MAX_GARMENT_PHOTOS - photos.length
    if (availableSlots <= 0) {
      setPhotoError(`Each garment can have up to ${MAX_GARMENT_PHOTOS} reference photos.`)
      return
    }

    const filesToProcess = selectedFiles.slice(0, availableSlots)
    const preparedPhotos = []
    const errors = []
    if (selectedFiles.length > availableSlots) {
      errors.push(`Only ${availableSlots} more photo${availableSlots === 1 ? '' : 's'} can be added to this garment.`)
    }

    setIsProcessingPhotos(true)
    onProcessingChange(item.itemId, true)
    setPhotoError('')
    try {
      for (const file of filesToProcess) {
        try {
          const dataUrl = await prepareClothingPhoto(file, {
            maxDataUrlLength: MAX_ORDER_PHOTO_DATA_URL_LENGTH,
          })
          preparedPhotos.push({
            photoId: createLocalId('photo'),
            name: file.name.slice(0, 255),
            dataUrl,
          })
        } catch (error) {
          errors.push(`${file.name || 'Selected file'}: ${error.message}`)
        }
      }

      if (preparedPhotos.length > 0) {
        onUpdate(item.itemId, (current) => ({
          ...current,
          photos: [...current.photos, ...preparedPhotos],
        }))
      }
      setPhotoError(errors.join(' '))
    } finally {
      setIsProcessingPhotos(false)
      onProcessingChange(item.itemId, false)
    }
  }

  const removePhoto = () => {
    if (!photoToRemove) {
      return
    }
    onUpdate(item.itemId, (current) => ({
      ...current,
      photos: current.photos.filter((photo) => photo.photoId !== photoToRemove.photoId),
    }))
    setPhotoToRemove(null)
    setPhotoError('')
  }

  return (
    <article className="garment-item-editor">
      <header className="garment-item-editor-heading">
        <div>
          <p className="customer-eyebrow">GARMENT ITEM {index + 1}</p>
          <h3>{displayName}</h3>
        </div>
        <button
          aria-label={`Remove garment ${displayName} ${index + 1}`}
          className="customer-button customer-button--danger-outline garment-remove-button"
          disabled={isProcessingPhotos}
          onClick={onRemove}
          type="button"
        >
          <Icon name="trash" size={15} />
          Remove item
        </button>
      </header>

      <div className="garment-fields-grid">
        <label className="customer-field">
          <span>Garment category <b aria-hidden="true">*</b></span>
          <select
            onChange={(event) => updateItem('category', event.target.value)}
            required
            value={item.category}
          >
            <option value="">Choose a category</option>
            {GARMENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>{category === 'Custom' ? 'Custom name' : category}</option>
            ))}
          </select>
        </label>

        {item.category === 'Custom' && (
          <label className="customer-field">
            <span>Custom garment name <b aria-hidden="true">*</b></span>
            <input
              maxLength={120}
              onChange={(event) => updateItem('customName', event.target.value)}
              placeholder="For example, Filipiniana"
              required
              value={item.customName}
            />
          </label>
        )}

        <label className="customer-field garment-field-wide">
          <span>Description or design details</span>
          <textarea
            maxLength={2000}
            onChange={(event) => updateItem('description', event.target.value)}
            placeholder="Describe the cut, style, or design details"
            rows={2}
            value={item.description}
          />
        </label>

        <label className="customer-field">
          <span>Quantity <b aria-hidden="true">*</b></span>
          <input
            max="9999"
            min="1"
            onChange={(event) => updateItem('quantity', event.target.value)}
            required
            step="1"
            type="number"
            value={item.quantity}
          />
        </label>

        <label className="customer-field">
          <span>Unit price (PHP) <b aria-hidden="true">*</b></span>
          <input
            max="1000000000"
            min="0"
            onChange={(event) => updateItem('unitPrice', event.target.value)}
            placeholder="0.00"
            required
            step="0.01"
            type="number"
            value={item.unitPrice}
          />
        </label>

        <label className="customer-field">
          <span>Fabric or material</span>
          <input
            maxLength={120}
            onChange={(event) => updateItem('fabric', event.target.value)}
            placeholder="For example, cotton"
            value={item.fabric}
          />
        </label>

        <label className="customer-field">
          <span>Color</span>
          <input
            maxLength={80}
            onChange={(event) => updateItem('color', event.target.value)}
            placeholder="For example, navy blue"
            value={item.color}
          />
        </label>

        <label className="customer-field garment-field-wide">
          <span>Special instructions</span>
          <textarea
            maxLength={2000}
            onChange={(event) => updateItem('instructions', event.target.value)}
            placeholder="Add garment-specific fitting or finishing instructions"
            rows={2}
            value={item.instructions}
          />
        </label>
      </div>

      <section aria-label={`Measurements for ${displayName}`} className="garment-measurements">
        <div className="garment-section-heading">
          <div>
            <h4>Measurements</h4>
            <p>Add only the measurements needed for this garment. Changing category will not remove them.</p>
          </div>
        </div>

        {measurements.length > 0 ? (
          <div className="garment-measurement-list">
            {measurements.map((measurement) => (
              <div className="garment-measurement-row" key={measurement.measurementId}>
                <label className="customer-field">
                  <span>Measurement label</span>
                  <input
                    aria-label={`${measurement.label} label`}
                    maxLength={80}
                    onChange={(event) => updateMeasurement(
                      measurement.measurementId,
                      'label',
                      event.target.value,
                    )}
                    value={measurement.label}
                  />
                </label>
                <label className="customer-field">
                  <span>Value</span>
                  <input
                    aria-label={`${measurement.label} value`}
                    max="9999"
                    min="0.1"
                    onChange={(event) => updateMeasurement(
                      measurement.measurementId,
                      'value',
                      event.target.value,
                    )}
                    placeholder="0"
                    step="0.1"
                    type="number"
                    value={measurement.value}
                  />
                </label>
                <label className="customer-field">
                  <span>Unit</span>
                  <select
                    aria-label={`${measurement.label} unit`}
                    onChange={(event) => updateMeasurement(
                      measurement.measurementId,
                      'unit',
                      event.target.value,
                    )}
                    value={measurement.unit}
                  >
                    <option value="cm">cm</option>
                    <option value="in">in</option>
                  </select>
                </label>
                <button
                  aria-label={`Remove ${measurement.label} measurement`}
                  className="garment-measurement-remove"
                  onClick={() => onUpdate(item.itemId, (current) => ({
                    ...current,
                    measurements: current.measurements.filter(
                      (entry) => entry.measurementId !== measurement.measurementId,
                    ),
                  }))}
                  type="button"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="garment-empty-note">No measurements added yet.</p>
        )}

        <div className="garment-measurement-add">
          <label className="customer-field">
            <span>Measurement</span>
            <select
              onChange={(event) => setMeasurementChoice(event.target.value)}
              value={measurementChoice}
            >
              <option value="">Choose measurement</option>
              {COMMON_MEASUREMENT_LABELS.map((label) => (
                <option key={label} value={label}>{label}</option>
              ))}
              <option value="__custom">Custom measurement…</option>
            </select>
          </label>
          {measurementChoice === '__custom' && (
            <label className="customer-field">
              <span>Custom label</span>
              <input
                maxLength={80}
                onChange={(event) => setCustomMeasurementLabel(event.target.value)}
                placeholder="For example, cuff width"
                value={customMeasurementLabel}
              />
            </label>
          )}
          <label className="customer-field">
            <span>Value</span>
            <input
              max="9999"
              min="0.1"
              onChange={(event) => setMeasurementValue(event.target.value)}
              placeholder="0"
              step="0.1"
              type="number"
              value={measurementValue}
            />
          </label>
          <label className="customer-field garment-measurement-unit">
            <span>Unit</span>
            <select
              onChange={(event) => setMeasurementUnit(event.target.value)}
              value={measurementUnit}
            >
              <option value="cm">cm</option>
              <option value="in">in</option>
            </select>
          </label>
          <button
            className="customer-button customer-button--secondary"
            onClick={addMeasurement}
            type="button"
          >
            <Icon name="plus" size={15} />
            Add measurement
          </button>
        </div>
        {measurementError && (
          <p className="customer-field-error" role="alert">{measurementError}</p>
        )}
      </section>

      <section aria-label={`Reference photos for ${displayName}`} className="garment-photos">
        <div className="garment-section-heading">
          <div>
            <h4>Reference photos</h4>
            <p>{photos.length} of {MAX_GARMENT_PHOTOS} photos · Images are resized before saving on this device.</p>
          </div>
        </div>
        <label className="customer-field customer-photo-field">
          <span>Add photos from device or camera</span>
          <input
            accept="image/*"
            capture="environment"
            disabled={isProcessingPhotos || photos.length >= MAX_GARMENT_PHOTOS}
            multiple
            onChange={handlePhotoSelection}
            type="file"
          />
        </label>
        {isProcessingPhotos && (
          <p className="garment-photo-processing" role="status">Preparing photos…</p>
        )}
        {photoError && (
          <p className="customer-field-error" role="alert">{photoError}</p>
        )}
        {photos.length > 0 && (
          <div className="garment-photo-gallery">
            {photos.map((photo, photoIndex) => (
              <figure className="garment-photo-card" key={photo.photoId}>
                <img
                  alt={`${displayName} reference ${photoIndex + 1}`}
                  src={photo.dataUrl}
                />
                <figcaption>
                  <span title={photo.name}>{photo.name || `Reference ${photoIndex + 1}`}</span>
                  <button
                    aria-label={`Remove photo ${photo.name || photoIndex + 1} from ${displayName}`}
                    className="customer-text-button customer-row-delete"
                    onClick={() => setPhotoToRemove(photo)}
                    type="button"
                  >
                    Remove
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      <footer className="garment-item-footer">
        <span>Item subtotal</span>
        <strong>{formatPhp(getItemSubtotal(item))}</strong>
      </footer>

      {photoToRemove && (
        <div className="customer-dialog-backdrop">
          <section
            ref={photoDialogRef}
            aria-describedby="remove-garment-photo-description"
            aria-labelledby="remove-garment-photo-title"
            aria-modal="true"
            className="customer-delete-dialog"
            role="alertdialog"
          >
            <span aria-hidden="true" className="customer-delete-icon">
              <Icon name="trash" size={20} />
            </span>
            <h2 id="remove-garment-photo-title">Remove this reference photo?</h2>
            <p id="remove-garment-photo-description">
              {photoToRemove.name || 'This photo'} will be removed from this garment when the order is saved.
            </p>
            <div className="customer-dialog-actions">
              <button
                className="customer-button customer-button--secondary"
                onClick={() => setPhotoToRemove(null)}
                type="button"
              >
                Keep photo
              </button>
              <button
                className="customer-button customer-button--danger"
                onClick={removePhoto}
                type="button"
              >
                Remove photo
              </button>
            </div>
          </section>
        </div>
      )}
    </article>
  )
}

function GarmentItemsEditor({
  items,
  onAddItem,
  onChange,
  onProcessingChange,
  productionTasks = [],
}) {
  const [itemToRemove, setItemToRemove] = useState(null)
  const itemDialogRef = useRef(null)
  useDialogFocus(
    itemDialogRef,
    () => setItemToRemove(null),
    itemToRemove?.itemId ?? '',
  )
  const totals = calculateOrderTotals(items)

  const updateItem = (itemId, updater) => {
    onChange((currentItems) => currentItems.map((item) =>
      item.itemId === itemId ? updater(item) : item,
    ))
  }

  const removeItem = () => {
    if (!itemToRemove) {
      return
    }
    onChange((currentItems) =>
      currentItems.filter((item) => item.itemId !== itemToRemove.itemId),
    )
    setItemToRemove(null)
  }

  return (
    <section aria-labelledby="garment-items-title" className="garment-items-editor-section">
      <div className="garment-items-heading">
        <div>
          <p className="customer-eyebrow">ORDER GARMENTS</p>
          <h3 id="garment-items-title">Garment items</h3>
          <p>Add at least one item. Measurements and photos are optional per garment.</p>
        </div>
        <button
          className="customer-button customer-button--secondary"
          onClick={onAddItem}
          type="button"
        >
          <Icon name="plus" size={16} />
          Add garment item
        </button>
      </div>

      {items.length === 0 ? (
        <div className="garment-editor-empty">
          <span aria-hidden="true" className="customer-empty-icon">
            <Icon name="orders" size={20} />
          </span>
          <strong>No garment items yet</strong>
          <p>Add a garment before saving this order.</p>
        </div>
      ) : (
        <div className="garment-item-editor-list">
          {items.map((item, index) => (
            <GarmentItemCard
              index={index}
              item={item}
              key={item.itemId}
              onProcessingChange={onProcessingChange}
              onRemove={() => setItemToRemove(item)}
              onUpdate={updateItem}
            />
          ))}
        </div>
      )}

      <div className="garment-order-total">
        <div>
          <span>Total garment quantity</span>
          <strong>{totals.totalQuantity}</strong>
        </div>
        <div>
          <span>Order garment total</span>
          <strong>{formatPhp(totals.totalAmount)}</strong>
        </div>
      </div>

      {itemToRemove && (
        <div className="customer-dialog-backdrop">
          <section
            ref={itemDialogRef}
            aria-describedby="remove-garment-description"
            aria-labelledby="remove-garment-title"
            aria-modal="true"
            className="customer-delete-dialog"
            role="alertdialog"
          >
            <span aria-hidden="true" className="customer-delete-icon">
              <Icon name="trash" size={20} />
            </span>
            <h2 id="remove-garment-title">Remove this garment item?</h2>
            <p id="remove-garment-description">
              {itemToRemove.category === 'Custom'
                ? itemToRemove.customName || 'Custom garment'
                : itemToRemove.category || 'This garment'}{' '}
              and its measurements and photos will be removed when the order is saved.
              {productionTasks.some(
                (task) =>
                  task.scope === 'garment' &&
                  task.itemId === itemToRemove.itemId,
              ) &&
                ' Tasks assigned to this garment will be kept in the order-wide checklist.'}
            </p>
            <div className="customer-dialog-actions">
              <button
                className="customer-button customer-button--secondary"
                onClick={() => setItemToRemove(null)}
                type="button"
              >
                Keep item
              </button>
              <button
                className="customer-button customer-button--danger"
                onClick={removeItem}
                type="button"
              >
                Remove item
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

export default GarmentItemsEditor
