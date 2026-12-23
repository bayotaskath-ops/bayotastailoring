import { useState } from 'react'
import Icon from './Icon.jsx'
import OrderPayments from './OrderPayments.jsx'
import OrderReleaseSection from './OrderReleaseSection.jsx'
import ProductionChecklist from './ProductionChecklist.jsx'
import { calculateProductionProgress } from '../services/productionTracking.js'
import {
  calculateOrderTotals,
  formatPhp,
  getItemSubtotal,
} from '../services/garmentItems.js'
import { getLocalBusinessDate } from '../services/orderStorage.js'

const formatDate = (value) => {
  if (!value) {
    return 'Not specified'
  }
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, day, 12))
}

const formatTimestamp = (value) => {
  if (!value) {
    return 'Not updated'
  }
  return new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

const statusClass = (status) =>
  `order-status order-status--${status.toLowerCase().replaceAll(' ', '-')}`

function OrderDetails({
  activeStaff,
  customer,
  deleteDisabled = false,
  message,
  onBack,
  onDelete,
  onEdit,
  onOpenCustomer,
  onOrderRelease,
  onPaymentsChanged,
  onProductionTasksChange,
  onStatusChange,
  order,
  paymentSummary,
  payments = [],
  paymentsError = '',
}) {
  const [statusChoice, setStatusChoice] = useState({
    orderId: order.orderId,
    baseStatus: order.status,
    status: order.status,
  })
  const pendingStatus =
    statusChoice.orderId === order.orderId &&
    statusChoice.baseStatus === order.status
      ? statusChoice.status
      : order.status
  const [statusError, setStatusError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const isOverdue =
    order.requestedPickupDate < getLocalBusinessDate() &&
    !['Collected', 'Cancelled'].includes(order.status)
  const items = order.items ?? []
  const totals = calculateOrderTotals(items)
  const productionProgress = calculateProductionProgress(order.productionTasks ?? [])

  const saveStatus = () => {
    try {
      onStatusChange(order.orderId, pendingStatus)
      setStatusMessage('Order status updated.')
      setStatusError('')
    } catch (error) {
      setStatusError(error.message || 'The order status could not be updated.')
    }
  }

  return (
    <div className="order-details">
      <button className="customer-back-button" onClick={onBack} type="button">
        <Icon name="chevronLeft" size={17} />
        Back to orders
      </button>

      {message && (
        <div className="customer-alert customer-alert--success" role="status">
          <Icon name="checkCircle" size={17} />
          {message}
        </div>
      )}
      {statusMessage && (
        <div className="customer-alert customer-alert--success" role="status">
          <Icon name="checkCircle" size={17} />
          {statusMessage}
        </div>
      )}
      {statusError && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          {statusError}
        </div>
      )}

      <section aria-labelledby="order-details-title" className="customer-card order-details-card">
        <div className="order-details-heading">
          <div className="order-details-title">
            <p className="customer-eyebrow">ORDER DETAILS</p>
            <h2 id="order-details-title">{order.orderId}</h2>
            <span className="order-queue-pill">{order.queueNumber} · {formatDate(order.queueDate)}</span>
          </div>
          <div className="order-details-actions">
            <button className="customer-button customer-button--secondary" onClick={onEdit} type="button">
              <Icon name="edit" size={16} />
              Edit order
            </button>
            <button
              className="customer-button customer-button--danger-outline"
              disabled={deleteDisabled}
              onClick={onDelete}
              title={deleteDisabled
                ? 'Orders with payment or release history cannot be deleted.'
                : undefined}
              type="button"
            >
              <Icon name="trash" size={16} />
              Delete
            </button>
          </div>
        </div>
        {deleteDisabled && (
          <p className="payment-delete-note">
            This order cannot be deleted while payment or release records exist, or payment storage cannot be verified.
          </p>
        )}

        <div className="order-status-bar">
          <div>
            <span className="order-detail-label">Current status</span>
            <span className={statusClass(order.status)}>{order.status}</span>
          </div>
          <div className="order-status-update">
            <label className="customer-field" htmlFor="order-status-update">
              Change status
              <select
                id="order-status-update"
                disabled={order.status === 'Collected'}
                onChange={(event) => {
                  setStatusChoice({
                    orderId: order.orderId,
                    baseStatus: order.status,
                    status: event.target.value,
                  })
                  setStatusMessage('')
                  setStatusError('')
                }}
                value={pendingStatus}
              >
                {['Received', 'In Progress', 'Ready', 'Collected', 'Cancelled'].map(
                  (status) => (
                    <option
                      disabled={status === 'Collected' && order.status !== 'Collected'}
                      key={status}
                      value={status}
                    >
                      {status}
                    </option>
                  ),
                )}
              </select>
            </label>
            <button
              className="customer-button customer-button--primary"
              disabled={order.status === 'Collected' || pendingStatus === order.status}
              onClick={saveStatus}
              type="button"
            >
              Update status
            </button>
          </div>
          {pendingStatus === 'Ready' && productionProgress.remaining > 0 && (
            <p className="production-ready-hint" role="status">
              {order.status === 'Ready'
                ? `This order is already marked Ready with ${productionProgress.remaining} incomplete production ${productionProgress.remaining === 1 ? 'task' : 'tasks'}.`
                : `Complete all ${productionProgress.remaining} remaining production ${productionProgress.remaining === 1 ? 'task' : 'tasks'} before marking this order Ready.`}
            </p>
          )}
          {order.status === 'Collected' && (
            <p className="production-ready-hint" role="status">
              This order was collected through the handover workflow and cannot be returned to production.
            </p>
          )}
        </div>

        <div className="order-detail-grid">
          <section className="order-customer-block">
            <div className="order-subsection-heading">
              <h3>Customer</h3>
              {customer && (
                <button
                  className="customer-text-button"
                  onClick={() => onOpenCustomer(customer.customerId)}
                  type="button"
                >
                  Open customer profile
                </button>
              )}
            </div>
            {customer ? (
              <dl className="order-customer-grid">
                <div><dt>Name</dt><dd>{customer.fullName}</dd></div>
                <div><dt>Customer ID</dt><dd>{customer.customerId}</dd></div>
                <div><dt>Contact number</dt><dd>{customer.contactNumber}</dd></div>
                <div className="order-customer-address"><dt>Complete address</dt><dd>{customer.address}</dd></div>
              </dl>
            ) : (
              <div className="customer-alert customer-alert--error" role="status">
                This customer profile is unavailable or has been deleted. The order record is retained.
                <span>Customer ID: {order.customerId}</span>
              </div>
            )}
          </section>

          <section className="order-schedule-block">
            <div className="order-subsection-heading">
              <h3>Schedule and priority</h3>
              <span className={`order-priority order-priority--${order.priority.toLowerCase()}`}>
                {order.priority}
              </span>
            </div>
            <dl className="order-customer-grid">
              <div><dt>Order date</dt><dd>{formatDate(order.orderDate)}</dd></div>
              <div className={isOverdue ? 'order-overdue' : ''}>
                <dt>Requested pickup</dt>
                <dd>{formatDate(order.requestedPickupDate)}{isOverdue && <span>Overdue</span>}</dd>
              </div>
              <div><dt>Intended-use date</dt><dd>{formatDate(order.intendedUseDate)}</dd></div>
              <div><dt>Date created</dt><dd>{formatTimestamp(order.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatTimestamp(order.updatedAt)}</dd></div>
            </dl>
          </section>

          <section className="order-notes-block">
            <h3>General instructions</h3>
            <p>{order.notes || 'No general instructions were added.'}</p>
          </section>

          <section className="order-garments-block">
            <div className="garment-items-heading">
              <div>
                <h3>Garment items</h3>
                <p>{items.length} {items.length === 1 ? 'item' : 'items'} · {totals.totalQuantity} total garments</p>
              </div>
              <button
                className="customer-button customer-button--secondary"
                onClick={onEdit}
                type="button"
              >
                <Icon name="edit" size={15} />
                Edit garment items
              </button>
            </div>

            {items.length === 0 ? (
              <div className="garment-details-empty">
                <span aria-hidden="true" className="customer-empty-icon">
                  <Icon name="orders" size={20} />
                </span>
                <div>
                  <strong>No garment items have been added.</strong>
                  <p>This older order can still be viewed. Edit the order to add its garments.</p>
                </div>
              </div>
            ) : (
              <div className="garment-details-list">
                {items.map((item, index) => {
                  const itemName =
                    item.category === 'Custom'
                      ? item.customName || 'Custom garment'
                      : item.category
                  return (
                    <article className="garment-details-card" key={item.itemId}>
                      <header className="garment-details-heading">
                        <div>
                          <span className="garment-details-index">GARMENT {index + 1}</span>
                          <h4>{itemName}</h4>
                        </div>
                        <div className="garment-details-price">
                          <span>{item.quantity} × {formatPhp(item.unitPrice)}</span>
                          <strong>{formatPhp(getItemSubtotal(item))}</strong>
                        </div>
                      </header>

                      <p className="garment-details-description">
                        {item.description || 'No design details added.'}
                      </p>

                      <dl className="garment-specs-grid">
                        <div>
                          <dt>Quantity</dt>
                          <dd>{item.quantity}</dd>
                        </div>
                        <div>
                          <dt>Fabric / material</dt>
                          <dd>{item.fabric || 'Not specified'}</dd>
                        </div>
                        <div>
                          <dt>Color</dt>
                          <dd>{item.color || 'Not specified'}</dd>
                        </div>
                        <div className="garment-specs-instructions">
                          <dt>Special instructions</dt>
                          <dd>{item.instructions || 'None'}</dd>
                        </div>
                      </dl>

                      <section className="garment-measurements-display">
                        <h5>Measurements</h5>
                        {item.measurements.length === 0 ? (
                          <p>No measurements recorded.</p>
                        ) : (
                          <ul>
                            {item.measurements.map((measurement) => (
                              <li key={measurement.measurementId}>
                                <span>{measurement.label}</span>
                                <strong>{measurement.value} {measurement.unit}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>

                      <section className="garment-photos-display">
                        <h5>Reference photos</h5>
                        {item.photos.length === 0 ? (
                          <p>No reference photos added.</p>
                        ) : (
                          <div className="garment-photo-gallery">
                            {item.photos.map((photo, photoIndex) => (
                              <figure className="garment-photo-card" key={photo.photoId}>
                                <img
                                  alt={`${itemName} reference photo ${photoIndex + 1}`}
                                  src={photo.dataUrl}
                                />
                                <figcaption>{photo.name || `Reference ${photoIndex + 1}`}</figcaption>
                              </figure>
                            ))}
                          </div>
                        )}
                      </section>
                    </article>
                  )
                })}
              </div>
            )}

            <div className="garment-order-total garment-details-total">
              <div>
                <span>Total garment quantity</span>
                <strong>{totals.totalQuantity}</strong>
              </div>
              <div>
                <span>Order garment total</span>
                <strong>{formatPhp(totals.totalAmount)}</strong>
              </div>
            </div>
          </section>
        </div>
      </section>

      <OrderReleaseSection
        activeStaff={activeStaff}
        customer={customer}
        onRelease={onOrderRelease}
        order={order}
        paymentSummary={paymentSummary}
        paymentsError={paymentsError}
      />

      <OrderPayments
        activeStaff={activeStaff}
        onPaymentsChanged={onPaymentsChanged}
        order={order}
        payments={payments}
        paymentsError={paymentsError}
      />

      <ProductionChecklist
        activeStaff={activeStaff}
        items={items}
        onSave={(tasks) => {
          const updatedOrder = onProductionTasksChange(order.orderId, tasks)
          setStatusError('')
          setStatusMessage('')
          return updatedOrder
        }}
        orderStatus={order.status}
        tasks={order.productionTasks ?? []}
      />

      <section aria-labelledby="order-status-history-title" className="customer-card order-history-card">
        <div className="customer-section-heading">
          <div>
            <p className="customer-eyebrow">ORDER ACTIVITY</p>
            <h2 id="order-status-history-title">Status history</h2>
          </div>
          <span className="customer-history-count">
            {order.statusHistory.length} {order.statusHistory.length === 1 ? 'change' : 'changes'}
          </span>
        </div>
        <ol className="order-status-history">
          {order.statusHistory.map((entry, index) => (
            <li key={`${entry.changedAt}-${index}`}>
              <span className={statusClass(entry.status)}>{entry.status}</span>
              <time dateTime={entry.changedAt}>{formatTimestamp(entry.changedAt)}</time>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

export default OrderDetails
