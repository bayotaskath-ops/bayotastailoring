import { useState } from 'react'
import Icon from './Icon.jsx'
import ProductionProgress from './ProductionProgress.jsx'
import {
  getProductionGroup,
} from '../services/productionTracking.js'
import { loadCustomerData } from '../services/customerStorage.js'
import { getLocalBusinessDate, loadOrderData } from '../services/orderStorage.js'

const GROUPS = [
  'Not Started',
  'In Progress',
  'Awaiting Final Inspection',
  'Ready for Pickup',
]

const initialFilters = {
  search: '',
  group: 'All groups',
  priority: 'All priorities',
  pickup: 'Any pickup date',
}

const statusClass = (status) =>
  `order-status order-status--${status.toLowerCase().replaceAll(' ', '-')}`

const formatDate = (value) => {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day, 12))
}

const getGarmentName = (item) =>
  item.category === 'Custom' ? item.customName || 'Custom garment' : item.category

const groupMeta = {
  'Not Started': { detail: 'Ready to enter the queue', icon: 'clock' },
  'In Progress': { detail: 'Currently on the work floor', icon: 'orders' },
  'Awaiting Final Inspection': { detail: 'Needs the last quality check', icon: 'checkCircle' },
  'Ready for Pickup': { detail: 'Finished and waiting for collection', icon: 'check' },
}

function getInitialBoardData() {
  try {
    return {
      orders: loadOrderData().orders,
      customers: loadCustomerData().customers,
      today: getLocalBusinessDate(),
      error: '',
    }
  } catch (error) {
    return {
      orders: [],
      customers: [],
      today: getLocalBusinessDate(),
      error: error.message || 'Production data could not be loaded.',
    }
  }
}

function ProductionBoard({ onOpenOrder }) {
  const [boardData] = useState(getInitialBoardData)
  const [filters, setFilters] = useState(initialFilters)
  const customerById = new Map(
    boardData.customers.map((customer) => [customer.customerId, customer]),
  )
  const query = filters.search.trim().toLowerCase()
  const activeOrders = boardData.orders.filter(
    (order) => !['Collected', 'Cancelled'].includes(order.status),
  )
  const matchingOrders = activeOrders.filter((order) => {
    const customer = customerById.get(order.customerId)
    const group = getProductionGroup(order)
    const searchText = [
      order.orderId,
      order.queueNumber,
      order.customerId,
      customer?.fullName ?? 'Customer unavailable',
      ...(order.items ?? []).map(getGarmentName),
      order.requestedPickupDate,
    ].join(' ').toLowerCase()
    if (query && !searchText.includes(query)) {
      return false
    }
    if (filters.group !== 'All groups' && group !== filters.group) {
      return false
    }
    if (filters.priority !== 'All priorities' && order.priority !== filters.priority) {
      return false
    }
    if (
      filters.pickup === 'Overdue' &&
      (order.requestedPickupDate >= boardData.today ||
        ['Ready', 'Collected', 'Cancelled'].includes(order.status))
    ) {
      return false
    }
    if (
      filters.pickup === 'Today' &&
      order.requestedPickupDate !== boardData.today
    ) {
      return false
    }
    if (
      filters.pickup === 'Upcoming' &&
      order.requestedPickupDate < boardData.today
    ) {
      return false
    }
    return true
  })
  const hasFilters =
    Boolean(filters.search) ||
    filters.group !== 'All groups' ||
    filters.priority !== 'All priorities' ||
    filters.pickup !== 'Any pickup date'

  const clearFilters = () => setFilters(initialFilters)
  const updateFilter = (field, value) =>
    setFilters((current) => ({ ...current, [field]: value }))
  const overdueCount = activeOrders.filter(
    (order) =>
      order.requestedPickupDate < boardData.today &&
      !['Ready', 'Collected', 'Cancelled'].includes(order.status),
  ).length
  const urgentCount = activeOrders.filter((order) => order.priority === 'Urgent').length
  const readyCount = activeOrders.filter(
    (order) => getProductionGroup(order) === 'Ready for Pickup',
  ).length

  const setGroupFilter = (group) =>
    setFilters((current) => ({
      ...current,
      group: current.group === group ? 'All groups' : group,
    }))

  return (
    <section className="production-board">
      <header className="customer-page-header production-page-header">
        <div>
          <p className="customer-eyebrow">SHOP FLOOR CONTROL</p>
          <h1 id="production-board-title">Production</h1>
          <p>Move work forward, spot delays, and keep every handover on schedule.</p>
        </div>
        <div className="production-header-status">
          <span aria-hidden="true" />
          <div>
            <strong>{activeOrders.length} active orders</strong>
            <small>Current workload</small>
          </div>
        </div>
      </header>

      <section aria-label="Production overview" className="production-overview-grid">
        <button
          aria-pressed={filters.group === 'All groups'}
          className={`production-overview-card${filters.group === 'All groups' ? ' production-overview-card--active' : ''}`}
          onClick={() => setFilters((current) => ({ ...current, group: 'All groups' }))}
          type="button"
        >
          <span className="production-overview-icon"><Icon name="orders" size={18} /></span>
          <span><strong>{activeOrders.length}</strong><small>Active orders</small></span>
          <Icon name="chevronRight" size={15} />
        </button>
        <button
          aria-pressed={filters.priority === 'Urgent'}
          className={`production-overview-card production-overview-card--urgent${filters.priority === 'Urgent' ? ' production-overview-card--active' : ''}`}
          onClick={() =>
            setFilters((current) => ({
              ...current,
              priority: current.priority === 'Urgent' ? 'All priorities' : 'Urgent',
            }))
          }
          type="button"
        >
          <span className="production-overview-icon"><Icon name="alert" size={18} /></span>
          <span><strong>{urgentCount}</strong><small>Urgent</small></span>
          <Icon name="chevronRight" size={15} />
        </button>
        <button
          aria-pressed={filters.pickup === 'Overdue'}
          className={`production-overview-card production-overview-card--overdue${filters.pickup === 'Overdue' ? ' production-overview-card--active' : ''}`}
          onClick={() =>
            setFilters((current) => ({
              ...current,
              pickup: current.pickup === 'Overdue' ? 'Any pickup date' : 'Overdue',
            }))
          }
          type="button"
        >
          <span className="production-overview-icon"><Icon name="clock" size={18} /></span>
          <span><strong>{overdueCount}</strong><small>Overdue pickups</small></span>
          <Icon name="chevronRight" size={15} />
        </button>
        <button
          aria-pressed={filters.group === 'Ready for Pickup'}
          className={`production-overview-card production-overview-card--ready${filters.group === 'Ready for Pickup' ? ' production-overview-card--active' : ''}`}
          onClick={() => setGroupFilter('Ready for Pickup')}
          type="button"
        >
          <span className="production-overview-icon"><Icon name="checkCircle" size={18} /></span>
          <span><strong>{readyCount}</strong><small>Ready for pickup</small></span>
          <Icon name="chevronRight" size={15} />
        </button>
      </section>

      <div className="customer-local-notice production-local-notice">
        <span className="customer-local-indicator" />
        <div>
          <strong>Live from saved order checklists</strong>
          <span>Progress and statuses are stored in this browser.</span>
        </div>
      </div>

      {boardData.error && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>{boardData.error} Saved order data was not changed.</span>
        </div>
      )}

      <section aria-label="Production board filters" className="customer-card production-board-filter-card">
        <div className="production-board-filter-grid">
          <label className="customer-search-field production-board-search">
            <Icon name="search" size={18} />
            <span className="visually-hidden">Search production orders</span>
            <input
              onChange={(event) => updateFilter('search', event.target.value)}
              placeholder="Search order, customer, garment, or queue"
              type="search"
              value={filters.search}
            />
          </label>
          <label className="customer-field">
            <span>Production group</span>
            <select
              onChange={(event) => updateFilter('group', event.target.value)}
              value={filters.group}
            >
              <option>All groups</option>
              {GROUPS.map((group) => <option key={group}>{group}</option>)}
            </select>
          </label>
          <label className="customer-field">
            <span>Priority</span>
            <select
              onChange={(event) => updateFilter('priority', event.target.value)}
              value={filters.priority}
            >
              {['All priorities', 'Normal', 'Urgent'].map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>
          </label>
          <label className="customer-field">
            <span>Pickup date</span>
            <select
              onChange={(event) => updateFilter('pickup', event.target.value)}
              value={filters.pickup}
            >
              {['Any pickup date', 'Overdue', 'Today', 'Upcoming'].map((pickup) => (
                <option key={pickup}>{pickup}</option>
              ))}
            </select>
          </label>
          {hasFilters && (
            <button
              className="customer-clear-search production-clear-filters"
              onClick={clearFilters}
              type="button"
            >
              <Icon name="x" size={16} />
              Clear filters
            </button>
          )}
        </div>
        <p className="production-board-count">
          Showing {matchingOrders.length} of {activeOrders.length} active orders
        </p>
      </section>

      {boardData.error ? null : activeOrders.length === 0 ? (
        <div className="customer-card customer-empty-state">
          <span aria-hidden="true" className="customer-empty-icon">
            <Icon name="checkCircle" size={23} />
          </span>
          <h2>No active production orders</h2>
          <p>New and in-progress orders will appear here.</p>
        </div>
      ) : matchingOrders.length === 0 ? (
        <div className="customer-card customer-empty-state customer-empty-state--search">
          <span aria-hidden="true" className="customer-empty-icon">
            <Icon name="search" size={22} />
          </span>
          <h2>No matching production orders</h2>
          <p>Try changing the search or filters.</p>
          <button className="customer-text-button" onClick={clearFilters} type="button">
            Clear search and filters
          </button>
        </div>
      ) : (
        <div className="production-board-groups">
          {GROUPS.filter(
            (group) => filters.group === 'All groups' || filters.group === group,
          ).map((group) => {
            const groupOrders = matchingOrders.filter(
              (order) => getProductionGroup(order) === group,
            )
            return (
              <section
                aria-labelledby={`production-group-${group.replaceAll(' ', '-').toLowerCase()}`}
                className="production-board-group"
                key={group}
              >
                <div className="production-board-group-heading">
                  <div className="production-board-group-title">
                    <span className="production-board-group-icon">
                      <Icon name={groupMeta[group].icon} size={16} />
                    </span>
                    <div>
                      <h2 id={`production-group-${group.replaceAll(' ', '-').toLowerCase()}`}>
                        {group}
                      </h2>
                      <small>{groupMeta[group].detail}</small>
                    </div>
                  </div>
                  <span>{groupOrders.length}</span>
                </div>
                {groupOrders.length === 0 ? (
                  <p className="production-board-empty-group">No orders in this group.</p>
                ) : (
                  <div className="production-board-cards">
                    {groupOrders.map((order) => {
                      const customer = customerById.get(order.customerId)
                      const overdue =
                        order.requestedPickupDate < boardData.today &&
                        !['Ready', 'Collected', 'Cancelled'].includes(order.status)
                      const garmentNames = (order.items ?? []).map(getGarmentName)
                      return (
                        <article className="production-board-card" key={order.orderId}>
                          <div className="production-board-card-heading">
                            <div>
                              <strong>{order.orderId}</strong>
                              <span className="order-queue-pill">{order.queueNumber}</span>
                            </div>
                            <span className={statusClass(order.status)}>{order.status}</span>
                          </div>
                          <div className="production-board-customer">
                            <h3>{customer?.fullName ?? 'Customer unavailable'}</h3>
                            <span>{order.customerId}</span>
                          </div>
                          <p className="production-board-garments">
                            <Icon name="orders" size={15} />
                            <span>
                              {garmentNames.length > 0
                                ? garmentNames.join(', ')
                                : 'No garment details'}
                            </span>
                          </p>
                          <dl className="production-board-details">
                            <div>
                              <dt>Pickup</dt>
                              <dd className={overdue ? 'order-overdue' : ''}>
                                {formatDate(order.requestedPickupDate)}
                                {overdue && <span>Overdue</span>}
                              </dd>
                            </div>
                            <div>
                              <dt>Priority</dt>
                              <dd>
                                <span
                                  className={`order-priority order-priority--${order.priority.toLowerCase()}`}
                                >
                                  {order.priority}
                                </span>
                              </dd>
                            </div>
                          </dl>
                          <ProductionProgress tasks={order.productionTasks ?? []} compact />
                          <button
                            className="customer-button customer-button--secondary production-open-order"
                            onClick={() => onOpenOrder(order.orderId)}
                            type="button"
                          >
                            Open order
                            <Icon name="arrowUpRight" size={15} />
                          </button>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default ProductionBoard
