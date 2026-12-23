import { useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { formatPhp } from '../services/garmentItems.js'
import { prepareClothingPhoto } from '../services/customerPhoto.js'
import { MAX_RELEASE_PROOF_PHOTO_DATA_URL_LENGTH } from '../services/releaseRecords.js'
import { hasPermission, STAFF_PERMISSIONS } from '../services/staffPermissions.js'
import useDialogFocus from '../hooks/useDialogFocus.js'

const formatTimestamp = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date(value))

const releaseItemName = (item) =>
  item.category === 'Custom' ? item.customName || 'Custom garment' : item.category

const createDraft = (customer, activeStaff) => ({
  releasedBy: activeStaff?.fullName || 'Local user',
  receivedBy: customer?.fullName ?? '',
  customerCollecting: true,
  receivingPersonType: 'Customer',
  releaseTimestamp: null,
  remarks: '',
  proofPhotoDataUrl: null,
})

function OrderReleaseSection({
  activeStaff,
  customer,
  onRelease,
  order,
  paymentSummary,
  paymentsError,
}) {
  const canRelease = hasPermission(activeStaff, STAFF_PERMISSIONS.RELEASES_CREATE)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [step, setStep] = useState('details')
  const [draft, setDraft] = useState(() => createDraft(customer, activeStaff))
  const [photoError, setPhotoError] = useState('')
  const [releaseError, setReleaseError] = useState('')
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [handoverConfirmed, setHandoverConfirmed] = useState(false)
  const [balanceAcknowledged, setBalanceAcknowledged] = useState(false)
  const submitLock = useRef(false)
  const dialogRef = useRef(null)
  useDialogFocus(
    dialogRef,
    () => {
      if (!isSaving && !isPreparingPhoto) {
        setIsDialogOpen(false)
        setReleaseError('')
      }
    },
    isDialogOpen ? step : '',
  )
  const releaseHistory = order.releaseHistory ?? []
  const balanceDueCents = paymentSummary
    ? Math.max(0, paymentSummary.remainingBalanceCents)
    : null
  const items = order.items ?? []

  let ineligibleReason = ''
  if (releaseHistory.length > 0) {
    ineligibleReason = 'This order already has a handover record and cannot be released again.'
  } else if (order.status === 'Collected') {
    ineligibleReason = 'This order is already marked Collected. A second release is not allowed.'
  } else if (order.status === 'Cancelled') {
    ineligibleReason = 'Cancelled orders cannot be released.'
  } else if (order.status !== 'Ready') {
    ineligibleReason = `This order is ${order.status}. Only orders marked Ready can be released.`
  } else if (!customer) {
    ineligibleReason = 'The customer profile is unavailable, so the handover cannot be recorded.'
  } else if (items.length === 0) {
    ineligibleReason = 'Add garment items to this order before recording its release.'
  } else if (paymentsError) {
    ineligibleReason = 'Payment history could not be verified, so the balance cannot be confirmed.'
  }

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setReleaseError('')
  }

  const openDialog = () => {
    setDraft(createDraft(customer, activeStaff))
    setStep('details')
    setPhotoError('')
    setReleaseError('')
    setHandoverConfirmed(false)
    setBalanceAcknowledged(false)
    setIsDialogOpen(true)
  }

  const closeDialog = () => {
    if (isSaving || isPreparingPhoto) {
      return
    }
    setIsDialogOpen(false)
    setReleaseError('')
  }

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }

    setIsPreparingPhoto(true)
    setPhotoError('')
    setReleaseError('')
    try {
      const proofPhotoDataUrl = await prepareClothingPhoto(file, {
        maxDataUrlLength: MAX_RELEASE_PROOF_PHOTO_DATA_URL_LENGTH,
      })
      updateDraft('proofPhotoDataUrl', proofPhotoDataUrl)
    } catch (error) {
      setPhotoError(error.message || 'The proof photo could not be prepared.')
    } finally {
      setIsPreparingPhoto(false)
    }
  }

  const reviewRelease = (event) => {
    event.preventDefault()
    if (isPreparingPhoto || !draft.releasedBy.trim() || !draft.receivedBy.trim()) {
      return
    }
    setReleaseError('')
    setDraft((current) => ({
      ...current,
      releaseTimestamp: current.releaseTimestamp ?? new Date().toISOString(),
    }))
    setStep('review')
  }

  const confirmRelease = () => {
    if (
      submitLock.current ||
      isSaving ||
      !handoverConfirmed ||
      (balanceDueCents > 0 && !balanceAcknowledged)
    ) {
      return
    }
    if (!canRelease) {
      setReleaseError('You do not have permission to record order releases.')
      return
    }

    submitLock.current = true
    setIsSaving(true)
    setReleaseError('')
    try {
      onRelease(order.orderId, {
        releasedBy: draft.releasedBy,
        receivedBy: draft.receivedBy,
        receivingPersonType: draft.receivingPersonType,
        releaseTimestamp: draft.releaseTimestamp,
        remarks: draft.remarks,
        proofPhotoDataUrl: draft.proofPhotoDataUrl,
        balanceAcknowledged,
      })
      setIsDialogOpen(false)
    } catch (error) {
      setReleaseError(error.message || 'The handover could not be recorded.')
    } finally {
      submitLock.current = false
      setIsSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="order-release-title"
      className="customer-card order-release-section"
    >
      <div className="customer-section-heading order-release-heading">
        <div>
          <p className="customer-eyebrow">ORDER HANDOVER</p>
          <h2 id="order-release-title">Release and collection</h2>
          <p>Record who released and received the finished garments.</p>
        </div>
        {balanceDueCents !== null && (
          <div
            className={`order-release-balance${balanceDueCents > 0 ? ' order-release-balance--due' : ''}`}
          >
            <span>Balance due</span>
            <strong>{formatPhp(balanceDueCents / 100)}</strong>
          </div>
        )}
      </div>

      {paymentsError && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>{paymentsError} Payment history was not changed.</span>
        </div>
      )}

      {ineligibleReason ? (
        <p className="order-release-eligibility" role="status">
          <Icon name={order.status === 'Collected' ? 'checkCircle' : 'alert'} size={17} />
          <span>{ineligibleReason}</span>
        </p>
      ) : !canRelease ? (
        <p className="order-release-eligibility" role="status">
          <Icon name="alert" size={17} />
          <span>You do not have permission to record order releases.</span>
        </p>
      ) : (
        <div className="order-release-eligibility order-release-eligibility--ready">
          <span>
            <Icon name="checkCircle" size={17} />
            Ready orders can be handed over. Payment status will remain unchanged.
          </span>
          <button
            className="customer-button customer-button--primary"
            onClick={openDialog}
            type="button"
          >
            <Icon name="check" size={16} />
            Record handover
          </button>
        </div>
      )}

      <section aria-labelledby="release-history-title" className="order-release-history">
        <div className="order-release-history-heading">
          <h3 id="release-history-title">Release history</h3>
          <span>{releaseHistory.length} {releaseHistory.length === 1 ? 'release' : 'releases'}</span>
        </div>
        {releaseHistory.length === 0 ? (
          <p className="order-release-empty">No handover has been recorded for this order.</p>
        ) : (
          <ol className="order-release-history-list">
            {releaseHistory.map((release) => (
              <li key={release.releaseId}>
                <div className="order-release-record-heading">
                  <div>
                    <strong>
                      {release.orderId} · {release.customerName} · {release.customerId}
                    </strong>
                    <span>
                      {release.queueNumber && `${release.queueNumber} · `}
                      Released {formatTimestamp(release.releasedAt)}
                    </span>
                  </div>
                  <span className="order-status order-status--collected">Collected</span>
                </div>
                <dl className="order-release-record-grid">
                  <div>
                    <dt>Released by</dt>
                    <dd>{release.releasedBy}</dd>
                  </div>
                  <div>
                    <dt>Received by</dt>
                    <dd>{release.receivedBy}</dd>
                  </div>
                  {release.receivingPersonType && (
                    <div>
                      <dt>Receiving person type</dt>
                      <dd>{release.receivingPersonType}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Balance due at release</dt>
                    <dd>{formatPhp(release.balanceDueCents / 100)}</dd>
                  </div>
                </dl>
                <div className="order-release-items">
                  <strong>Garments handed over</strong>
                  <ul>
                    {release.items.map((item) => (
                      <li key={item.itemId}>
                        {item.name} <span>× {item.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {release.remarks && (
                  <p className="order-release-remarks">
                    <strong>Remarks:</strong> {release.remarks}
                  </p>
                )}
                {release.proofPhotoDataUrl && (
                  <figure className="order-release-proof">
                    <img
                      alt={`Proof of release for ${release.orderId}`}
                      src={release.proofPhotoDataUrl}
                    />
                    <figcaption>Proof of release</figcaption>
                  </figure>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      {isDialogOpen && (
        <div className="order-release-backdrop">
          <section
            ref={dialogRef}
            aria-labelledby="order-release-dialog-title"
            aria-modal="true"
            className="order-release-dialog"
            role="dialog"
          >
            <div className="order-release-dialog-heading">
              <div>
                <p className="customer-eyebrow">
                  {step === 'details' ? 'HANDOVER DETAILS' : 'FINAL CONFIRMATION'}
                </p>
                <h2 id="order-release-dialog-title">
                  {step === 'details' ? 'Prepare order release' : 'Review handover'}
                </h2>
              </div>
              <button
                aria-label="Close release dialog"
                className="icon-button"
                disabled={isSaving || isPreparingPhoto}
                onClick={closeDialog}
                type="button"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {step === 'details' ? (
              <form className="order-release-form" onSubmit={reviewRelease}>
                <div className="order-release-order-summary">
                  <strong>{order.orderId} · {customer?.fullName}</strong>
                  <span>{customer?.customerId} · {order.queueNumber || 'No queue number'}</span>
                </div>

                <label className="customer-field">
                  <span>Released by *</span>
                  <input
                    autoComplete="name"
                    maxLength={120}
                    onChange={(event) => updateDraft('releasedBy', event.target.value)}
                    required
                    value={draft.releasedBy}
                  />
                </label>

                <label className="order-release-collecting">
                  <input
                    checked={draft.customerCollecting}
                    onChange={(event) => {
                      const customerCollecting = event.target.checked
                      updateDraft('customerCollecting', customerCollecting)
                      updateDraft(
                        'receivingPersonType',
                        customerCollecting ? 'Customer' : 'Authorized Representative',
                      )
                      updateDraft(
                        'receivedBy',
                        customerCollecting ? customer?.fullName ?? '' : '',
                      )
                    }}
                    type="checkbox"
                  />
                  <span>The customer is collecting this order</span>
                </label>

                <label className="customer-field">
                  <span>
                    {draft.customerCollecting
                      ? 'Received by (customer) *'
                      : 'Received by (authorized representative) *'}
                  </span>
                  <input
                    autoComplete="name"
                    maxLength={120}
                    onChange={(event) => updateDraft('receivedBy', event.target.value)}
                    placeholder={
                      draft.customerCollecting
                        ? customer?.fullName ?? 'Customer name'
                        : 'Enter the receiving person’s full name'
                    }
                    required
                    value={draft.receivedBy}
                  />
                  <small>
                    {draft.customerCollecting
                      ? 'The customer’s name is recorded separately as the person receiving the garments.'
                      : 'Record the full name of the person collecting on the customer’s behalf.'}
                  </small>
                </label>

                <label className="customer-field">
                  <span>Remarks (optional)</span>
                  <textarea
                    maxLength={1000}
                    onChange={(event) => updateDraft('remarks', event.target.value)}
                    rows={3}
                    value={draft.remarks}
                  />
                </label>

                <label className="customer-field">
                  <span>Proof-of-release photo (optional)</span>
                  <input
                    accept="image/*"
                    capture="environment"
                    disabled={isPreparingPhoto}
                    onChange={handlePhotoChange}
                    type="file"
                  />
                  <small>Images are resized before saving. A photo is not required.</small>
                </label>
                {isPreparingPhoto && (
                  <p className="order-release-photo-status" role="status">
                    Preparing proof photo…
                  </p>
                )}
                {photoError && (
                  <div className="customer-alert customer-alert--error" role="alert">
                    <Icon name="alert" size={17} />
                    <span>{photoError}</span>
                  </div>
                )}
                {draft.proofPhotoDataUrl && (
                  <figure className="order-release-proof order-release-proof--preview">
                    <img alt="Preview of proof-of-release attachment" src={draft.proofPhotoDataUrl} />
                    <figcaption>
                      <span>Proof photo preview</span>
                      <button
                        className="customer-text-button customer-row-delete"
                        onClick={() => updateDraft('proofPhotoDataUrl', null)}
                        type="button"
                      >
                        Remove photo
                      </button>
                    </figcaption>
                  </figure>
                )}

                {releaseError && (
                  <div className="customer-alert customer-alert--error" role="alert">
                    <Icon name="alert" size={17} />
                    <span>{releaseError}</span>
                  </div>
                )}

                <div className="customer-form-actions">
                  <button
                    className="customer-button customer-button--secondary"
                    disabled={isPreparingPhoto}
                    onClick={closeDialog}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="customer-button customer-button--primary"
                    disabled={isPreparingPhoto}
                    type="submit"
                  >
                    Review release
                  </button>
                </div>
              </form>
            ) : (
              <div className="order-release-review">
                <div className="order-release-review-section">
                  <h3>Order and customer</h3>
                  <p><strong>{order.orderId}</strong> · {order.queueNumber}</p>
                  <p>{customer?.fullName} · {customer?.customerId}</p>
                </div>
                <div className="order-release-review-section">
                  <h3>Garments and quantities</h3>
                  <ul className="order-release-review-items">
                    {items.map((item) => (
                      <li key={item.itemId}>
                        <span>{releaseItemName(item)}</span>
                        <strong>× {item.quantity}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="order-release-review-parties">
                  <div>
                    <span>Released by</span>
                    <strong>{draft.releasedBy.trim()}</strong>
                  </div>
                  <div>
                    <span>Received by</span>
                    <strong>{draft.receivedBy.trim()}</strong>
                    <small>{draft.receivingPersonType}</small>
                  </div>
                </div>
                <div className="order-release-review-section">
                  <h3>Release date and time</h3>
                  <p>{draft.releaseTimestamp ? formatTimestamp(draft.releaseTimestamp) : 'Captured at confirmation'}</p>
                </div>
                <div className="order-release-review-balance">
                  <span>Outstanding balance</span>
                  <strong>
                    {balanceDueCents === null
                      ? 'Unavailable'
                      : formatPhp(balanceDueCents / 100)}
                  </strong>
                </div>
                {balanceDueCents > 0 && (
                  <div className="customer-alert customer-alert--info order-release-warning" role="note">
                    <Icon name="alert" size={17} />
                    <span>
                      This release does not record a payment. The {formatPhp(balanceDueCents / 100)} balance will remain due.
                    </span>
                  </div>
                )}
                {draft.remarks.trim() && (
                  <div className="order-release-review-section">
                    <h3>Remarks</h3>
                    <p>{draft.remarks.trim()}</p>
                  </div>
                )}
                {!draft.remarks.trim() && (
                  <div className="order-release-review-section">
                    <h3>Remarks</h3>
                    <p>None</p>
                  </div>
                )}
                {draft.proofPhotoDataUrl && (
                  <figure className="order-release-proof order-release-proof--preview">
                    <img alt="Proof-of-release attachment for review" src={draft.proofPhotoDataUrl} />
                    <figcaption>Proof-of-release photo attached</figcaption>
                  </figure>
                )}
                {releaseError && (
                  <div className="customer-alert customer-alert--error" role="alert">
                    <Icon name="alert" size={17} />
                    <span>{releaseError}</span>
                  </div>
                )}
                <label className="order-release-confirmation">
                  <input
                    checked={handoverConfirmed}
                    onChange={(event) => setHandoverConfirmed(event.target.checked)}
                    type="checkbox"
                  />
                  <span>I confirm that these garments have been handed over.</span>
                </label>
                {balanceDueCents > 0 && (
                  <label className="order-release-confirmation order-release-confirmation--balance">
                    <input
                      checked={balanceAcknowledged}
                      onChange={(event) => setBalanceAcknowledged(event.target.checked)}
                      type="checkbox"
                    />
                    <span>I understand the outstanding balance remains due after release.</span>
                  </label>
                )}
                <div className="customer-form-actions">
                  <button
                    className="customer-button customer-button--secondary"
                    disabled={isSaving}
                    onClick={() => {
                      setStep('details')
                      setReleaseError('')
                    }}
                    type="button"
                  >
                    Back
                  </button>
                  <button
                    className="customer-button customer-button--secondary"
                    disabled={isSaving}
                    onClick={closeDialog}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="customer-button customer-button--primary"
                    disabled={
                      isSaving ||
                      !handoverConfirmed ||
                      (balanceDueCents > 0 && !balanceAcknowledged)
                    }
                    onClick={confirmRelease}
                    type="button"
                  >
                    {isSaving ? 'Saving…' : 'Confirm release'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default OrderReleaseSection
