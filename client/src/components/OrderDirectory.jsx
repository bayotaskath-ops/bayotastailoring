import Icon from './Icon.jsx'
import ProductionProgress from './ProductionProgress.jsx'
import { formatPhp } from '../services/garmentItems.js'

const formatDate = (value) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day, 12))
}

const formatReleaseDate = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date(value))

const releaseStatusLabel = (order) =>
  order.status === 'Ready' ? 'Ready for Pickup' : order.status

const statusClass = (status) =>
  `order-status order-status--${status.toLowerCase().replaceAll(' ', '-')}`

function OrderDirectory({
  customers,
  disableCreate = false,
  filters,
  onAddOrder,
  onClearFilters,
  onDeleteOrder,
  onEditOrder,
  onFilterChange,
  onOpenOrder,
  orders,
  paymentDataError = '',
  paymentSummaries = new Map(),
  today,
}) {
  const customerById = new Map(
    customers.map((customer) => [customer.customerId, customer]),
  )
  const query = filters.search.trim().toLowerCase()
  const visibleOrders = orders
    .filter((order) => {
      const customer = customerById.get(order.customerId)
      const searchText = [
        order.orderId,
        order.queueNumber,
        customer?.fullName ?? 'Unavailable customer',
        order.customerId,
      ].join(' ').toLowerCase()
      if (query && !searchText.includes(query)) {
        return false
      }
      if (filters.status !== 'All statuses' && order.status !== filters.status) {
        return false
      }
      if (filters.priority !== 'All priorities' && order.priority !== filters.priority) {
        return false
      }
      if (
        filters.pickup === 'Overdue' &&
        (order.requestedPickupDate >= today ||
          ['Collected', 'Cancelled'].includes(order.status))
      ) {
        return false
      }
      if (filters.pickup === 'Today' && order.requestedPickupDate !== today) {
        return false
      }
      if (
        filters.pickup === 'Choose date' &&
        (!filters.pickupDate || order.requestedPickupDate !== filters.pickupDate)
      ) {
        return false
      }
      return true
    })
    .sort((left, right) => {
      if (filters.sort === 'Oldest first') {
        return left.createdAt.localeCompare(right.createdAt)
      }
      if (filters.sort === 'Pickup date') {
        return (
          left.requestedPickupDate.localeCompare(right.requestedPickupDate) ||
          right.createdAt.localeCompare(left.createdAt)
        )
      }
      return right.createdAt.localeCompare(left.createdAt)
    })

  const hasFilters =
    Boolean(filters.search) ||
    filters.status !== 'All statuses' ||
    filters.priority !== 'All priorities' ||
    filters.pickup !== 'Any pickup date' ||
    filters.sort !== 'Newest first'

  const paymentInfo = (order) =>
    paymentDataError ? null : paymentSummaries.get(order.orderId) ?? null

  const orderActions = (order) => {
    const summary = paymentInfo(order)
    const deletionDisabled =
      Boolean(paymentDataError) ||
      (summary?.paymentCount ?? 0) > 0 ||
      (order.releaseHistory ?? []).length > 0

    return (
    <div className="order-row-actions">
      <button
        aria-label={`View ${order.orderId} details`}
        onClick={() => onOpenOrder(order)}
        type="button"
      >
        View
      </button>
      <button
        aria-label={`Edit ${order.orderId}`}
        onClick={() => onEditOrder(order)}
        type="button"
      >
        Edit
      </button>
      <button
        aria-label={`Delete ${order.orderId}`}
        className="customer-row-delete"
        disabled={deletionDisabled}
        onClick={() => onDeleteOrder(order)}
        title={
          deletionDisabled
            ? 'Orders with payment or release history cannot be deleted.'
            : undefined
        }
        type="button"
      >
        Delete
      </button>
    </div>
    )
  }

  const paymentStatus = (summary) => (
    <span className={`payment-status payment-status--${(summary?.paymentStatus ?? 'unavailable').toLowerCase().replaceAll(' ', '-')}`}>
      {summary?.paymentStatus ?? 'Unavailable'}
    </span>
  )

  const paymentBalance = (summary) =>
    summary
      ? summary.remainingBalanceCents < 0
        ? `Credit ${formatPhp(Math.abs(summary.remainingBalanceCents) / 100)}`
        : `Due ${formatPhp(summary.remainingBalanceCents / 100)}`
      : 'Payment data unavailable'

  const customerDetails = (order) => {
    const customer = customerById.get(order.customerId)
    return {
      name: customer?.fullName ?? 'Customer unavailable',
      id: order.customerId,
    }
  }

  return (
    <section aria-labelledby="order-directory-title" className="customer-card order-directory-card">
      <div className="customer-directory-heading">
        <div>
          <h2 id="order-directory-title">Order directory</h2>
          <p>Search orders, customers, and queue numbers.</p>
        </div>
        <span className="customer-count-pill">
          {visibleOrders.length} of {orders.length} {orders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      <div className="order-filter-grid">
        <label className="customer-search-field order-search-field">
          <Icon name="search" size={18} />
          <span className="visually-hidden">Search orders</span>
          <input
            onChange={(event) => onFilterChange('search', event.target.value)}
            placeholder="Search order, queue, customer, or ID"
            type="search"
            value={filters.search}
          />
        </label>

        <label className="customer-field">
          <span>Status</span>
          <select
            onChange={(event) => onFilterChange('status', event.target.value)}
            value={filters.status}
          >
            {['All statuses', 'Received', 'In Progress', 'Ready', 'Collected', 'Cancelled'].map(
              (status) => <option key={status} value={status}>{status}</option>,
            )}
          </select>
        </label>

        <label className="customer-field">
          <span>Priority</span>
          <select
            onChange={(event) => onFilterChange('priority', event.target.value)}
            value={filters.priority}
          >
            {['All priorities', 'Normal', 'Urgent'].map(
              (priority) => <option key={priority} value={priority}>{priority}</option>,
            )}
          </select>
        </label>

        <label className="customer-field">
          <span>Pickup date</span>
          <select
            onChange={(event) => onFilterChange('pickup', event.target.value)}
            value={filters.pickup}
          >
            {['Any pickup date', 'Overdue', 'Today', 'Choose date'].map(
              (pickup) => <option key={pickup} value={pickup}>{pickup}</option>,
            )}
          </select>
        </label>

        {filters.pickup === 'Choose date' && (
          <label className="customer-field order-filter-date">
            <span>Requested pickup date</span>
            <input
              onChange={(event) => onFilterChange('pickupDate', event.target.value)}
              type="date"
              value={filters.pickupDate}
            />
          </label>
        )}

        <label className="customer-field order-sort-field">
          <span>Sort by</span>
          <select
            onChange={(event) => onFilterChange('sort', event.target.value)}
            value={filters.sort}
          >
            {['Newest first', 'Oldest first', 'Pickup date'].map(
              (sort) => <option key={sort} value={sort}>{sort}</option>,
            )}
          </select>
        </label>
        {hasFilters && (
          <button className="customer-clear-search order-clear-filters" onClick={onClearFilters} type="button">
            <Icon name="x" size={16} />
            Clear filters
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="customer-empty-state">
          <span aria-hidden="true" className="customer-empty-icon">
            <Icon name="orders" size={23} />
          </span>
          <h3>No orders yet</h3>
          <p>Create an order to start tracking a customer’s tailoring work.</p>
          <button
            className="customer-button customer-button--primary"
            disabled={disableCreate}
            onClick={onAddOrder}
            type="button"
          >
            <Icon name="plus" size={16} />
            Create first order
          </button>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="customer-empty-state customer-empty-state--search">
          <span aria-hidden="true" className="customer-empty-icon">
            <Icon name="search" size={22} />
          </span>
          <h3>No matching orders</h3>
          <p>Try changing the search or filters.</p>
          <button className="customer-text-button" onClick={onClearFilters} type="button">
            Clear search and filters
          </button>
        </div>
      ) : (
        <>
          <div className="customer-table-wrap order-table-wrap">
            <table className="customer-table order-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Queue</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Order date</th>
                  <th scope="col">Requested pickup</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Status</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Production</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => {
                  const customer = customerDetails(order)
                  const overdue =
                    order.requestedPickupDate < today &&
                    !['Collected', 'Cancelled'].includes(order.status)
                  const summary = paymentInfo(order)
                  return (
                    <tr key={order.orderId}>
                      <td><button className="order-link-button" onClick={() => onOpenOrder(order)} type="button">{order.orderId}</button></td>
                      <td><span className="order-queue-pill">{order.queueNumber}</span></td>
                      <td>
                        <strong className="order-table-customer">{customer.name}</strong>
                        <span className="order-table-customer-id">{customer.id}</span>
                      </td>
                      <td>{formatDate(order.orderDate)}</td>
                      <td className={overdue ? 'order-overdue' : ''}>
                        {formatDate(order.requestedPickupDate)}
                        {overdue && <span>Overdue</span>}
                      </td>
                      <td><span className={`order-priority order-priority--${order.priority.toLowerCase()}`}>{order.priority}</span></td>
                      <td>
                        <div className="order-directory-status">
                          <span className={statusClass(order.status)}>{releaseStatusLabel(order)}</span>
                          {order.releaseHistory?.[0]?.releasedAt && (
                            <span className="order-release-date">
                              Released {formatReleaseDate(order.releaseHistory[0].releasedAt)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="order-payment-cell">
                          {paymentStatus(summary)}
                          <span>{paymentBalance(summary)}</span>
                        </div>
                      </td>
                      <td><ProductionProgress compact tasks={order.productionTasks ?? []} /></td>
                      <td>{orderActions(order)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="order-card-grid">
            {visibleOrders.map((order) => {
              const customer = customerDetails(order)
              const overdue =
                order.requestedPickupDate < today &&
                !['Collected', 'Cancelled'].includes(order.status)
              const summary = paymentInfo(order)
              return (
                <article className="order-card" key={order.orderId}>
                  <div className="order-card-header">
                    <div>
                      <button className="order-link-button" onClick={() => onOpenOrder(order)} type="button">
                        {order.orderId}
                      </button>
                      <span className="order-queue-pill">{order.queueNumber}</span>
                    </div>
                    <span className={statusClass(order.status)}>{releaseStatusLabel(order)}</span>
                  </div>
                  {order.releaseHistory?.[0]?.releasedAt && (
                    <span className="order-release-date order-release-date--mobile">
                      Released {formatReleaseDate(order.releaseHistory[0].releasedAt)}
                    </span>
                  )}
                  <div className="order-card-customer">
                    <strong>{customer.name}</strong>
                    <span>{customer.id}</span>
                  </div>
                  <dl>
                    <div><dt>Order date</dt><dd>{formatDate(order.orderDate)}</dd></div>
                    <div className={overdue ? 'order-overdue' : ''}>
                      <dt>Requested pickup</dt>
                      <dd>{formatDate(order.requestedPickupDate)}{overdue && <span>Overdue</span>}</dd>
                    </div>
                    <div><dt>Priority</dt><dd><span className={`order-priority order-priority--${order.priority.toLowerCase()}`}>{order.priority}</span></dd></div>
                  </dl>
                  <div className="order-card-production">
                    <span>Production progress</span>
                    <ProductionProgress compact tasks={order.productionTasks ?? []} />
                  </div>
                  <div className="order-card-payment">
                    <span>Payment status</span>
                    {paymentStatus(summary)}
                    <span>{paymentBalance(summary)}</span>
                  </div>
                  {orderActions(order)}
                </article>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}

export default OrderDirectory
