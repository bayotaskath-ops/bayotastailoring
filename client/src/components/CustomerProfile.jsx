import Icon from './Icon.jsx'
import { formatPhp } from '../services/garmentItems.js'

const formatDate = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))

const formatDateOnly = (value) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day, 12))
}

const formatTimestamp = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

function CustomerProfile({
  canDelete = true,
  customer,
  message,
  onBack,
  onDelete,
  onEdit,
  orders = [],
  ordersError = '',
  paymentSummaries = new Map(),
  paymentsError = '',
}) {
  const customerOrders = orders.filter(
    (order) => order.customerId === customer.customerId,
  )
  const paymentDetails = (orderId) => {
    const summary = paymentSummaries.get(orderId)
    if (!summary) {
      return null
    }

    const balanceText =
      summary.remainingBalanceCents < 0
        ? `Credit ${formatPhp(Math.abs(summary.remainingBalanceCents) / 100)}`
        : `Balance ${formatPhp(summary.remainingBalanceCents / 100)}`
    return `${summary.paymentStatus} · Paid ${formatPhp(summary.totalPaidCents / 100)} · ${balanceText}`
  }

  return (
    <div className="customer-profile">
      <button className="customer-back-button" onClick={onBack} type="button">
        <Icon name="chevronLeft" size={17} />
        Back to customers
      </button>

      {message && (
        <div className="customer-alert customer-alert--success" role="status">
          <Icon name="checkCircle" size={17} />
          {message}
        </div>
      )}

      <section aria-labelledby="customer-profile-title" className="customer-card customer-profile-card">
        <div className="customer-profile-header">
          <span aria-hidden="true" className="customer-profile-avatar">
            {customer.fullName.trim().charAt(0).toUpperCase()}
          </span>
          <div className="customer-profile-heading">
            <p className="customer-eyebrow">CUSTOMER PROFILE</p>
            <h2 id="customer-profile-title">{customer.fullName}</h2>
            <span className="customer-id-pill">{customer.customerId}</span>
          </div>
          <div className="customer-profile-actions">
            <button className="customer-button customer-button--secondary" onClick={onEdit} type="button">
              <Icon name="edit" size={16} />
              Edit details
            </button>
            {canDelete && (
              <button className="customer-button customer-button--danger-outline" onClick={onDelete} type="button">
                <Icon name="trash" size={16} />
                Delete
              </button>
            )}
          </div>
        </div>

        <dl className="customer-details-grid">
          <div>
            <dt>Contact number</dt>
            <dd>{customer.contactNumber}</dd>
          </div>
          <div>
            <dt>Date registered</dt>
            <dd>{formatDate(customer.registeredAt)}</dd>
          </div>
          <div className="customer-details-address">
            <dt>Complete address</dt>
            <dd>{customer.address}</dd>
          </div>
          <div className="customer-details-photo">
            <dt>Clothing reference photo</dt>
            <dd>
              {customer.clothingPhoto ? (
                <img
                  alt={`Clothing reference for ${customer.fullName}`}
                  className="customer-profile-photo"
                  src={customer.clothingPhoto}
                />
              ) : (
                'No clothing photo added.'
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="customer-orders-title" className="customer-card customer-history-card">
        <div className="customer-section-heading">
          <div>
            <p className="customer-eyebrow">CUSTOMER ACTIVITY</p>
            <h2 id="customer-orders-title">Order history</h2>
            <p>Orders linked to this customer and their requested pickup dates.</p>
          </div>
          <span className="customer-history-count">
            {customerOrders.length} {customerOrders.length === 1 ? 'order' : 'orders'}
          </span>
        </div>
        {paymentsError && !ordersError && (
          <div className="customer-alert customer-alert--error" role="alert">
            Payment summaries could not be loaded. {paymentsError}
          </div>
        )}
        {ordersError ? (
          <div className="customer-alert customer-alert--error" role="alert">
            {ordersError}
          </div>
        ) : customerOrders.length === 0 ? (
          <div className="customer-history-empty">
            <span aria-hidden="true" className="customer-history-icon">
              <Icon name="orders" size={21} />
            </span>
            <strong>No orders on record yet</strong>
            <p>Orders created for this customer will appear here.</p>
          </div>
        ) : (
          <ul className="customer-order-history">
            {customerOrders.map((order) => (
              <li key={order.orderId}>
                <div>
                  <strong>{order.orderId}</strong>
                  <span>{order.queueNumber} · Pickup {formatDateOnly(order.requestedPickupDate)}</span>
                  {(order.releaseHistory?.[0]) && (
                    <span>
                      Collected {formatTimestamp(order.releaseHistory[0].releasedAt)}
                      {' · Received by '}
                      {order.releaseHistory[0].receivedBy}
                    </span>
                  )}
                  {paymentsError ? (
                    <span className="customer-order-payment-error">Payment summary unavailable</span>
                  ) : (
                    paymentDetails(order.orderId) && (
                      <span className="customer-order-payment">
                        {paymentDetails(order.orderId)}
                      </span>
                    )
                  )}
                </div>
                <span className={`order-status order-status--${order.status.toLowerCase().replaceAll(' ', '-')}`}>
                  {order.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default CustomerProfile
