import { useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import useDialogFocus from '../hooks/useDialogFocus.js'
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  syncGeneratedNotifications,
} from '../services/notificationStorage.js'

const formatTimestamp = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

const notificationIcon = (type) =>
  type === 'Payment'
    ? 'creditCard'
    : type === 'Handover'
      ? 'checkCircle'
      : type === 'Production'
        ? 'orders'
        : 'bell'

function NotificationsCenter({ onNavigateOrder, onNavigateCustomer, onNotificationChanged }) {
  const initial = useMemo(() => syncGeneratedNotifications(), [])
  const [notificationData, setNotificationData] = useState(initial.data)
  const [statusFilter, setStatusFilter] = useState('All')
  const [typeFilter, setTypeFilter] = useState('All types')
  const [search, setSearch] = useState('')
  const [error, setError] = useState(initial.error)
  const [confirmDeleteId, setConfirmDeleteId] = useState('')
  const deleteDialogRef = useRef(null)
  useDialogFocus(deleteDialogRef, () => setConfirmDeleteId(''), confirmDeleteId)

  const notifications = [...notificationData.notifications].sort(
    (left, right) =>
      right.createdAt.localeCompare(left.createdAt) ||
      right.notificationId.localeCompare(left.notificationId),
  )
  const unreadCount = notifications.filter((item) => !item.isRead).length
  const types = ['All types', ...new Set(notifications.map((item) => item.type))]
  const query = search.trim().toLowerCase()
  const visible = notifications.filter((item) => {
    const matchesStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Unread' && !item.isRead) ||
      (statusFilter === 'Read' && item.isRead)
    const matchesType = typeFilter === 'All types' || item.type === typeFilter
    const matchesSearch =
      !query ||
      `${item.title} ${item.description} ${item.relatedId ?? ''}`.toLowerCase().includes(query)
    return matchesStatus && matchesType && matchesSearch
  })

  const update = (operation) => {
    try {
      const next = operation()
      setNotificationData(next)
      onNotificationChanged?.()
      setError('')
    } catch (operationError) {
      setError(operationError.message)
    }
  }

  const openNotification = (item) => {
    update(() => markNotificationRead(item.notificationId))
    if (item.targetSection === 'Orders' && item.targetId) {
      onNavigateOrder(item.targetId)
    } else if (item.targetSection === 'Payments' && item.targetId) {
      onNavigateOrder(item.targetId)
    } else if (item.targetSection === 'Customers' && item.targetId) {
      onNavigateCustomer(item.targetId)
    }
  }

  const clearFilters = () => {
    setStatusFilter('All')
    setTypeFilter('All types')
    setSearch('')
  }

  return (
    <div className="workspace-page notifications-page">
      <header className="workspace-page-heading notifications-page-header">
        <div>
          <p className="eyebrow">WORKSPACE UPDATES</p>
          <h1>Notifications</h1>
          <p>Stay informed about pickups, production, payments, and collections.</p>
        </div>
        <button
          className="customer-button customer-button--secondary"
          disabled={unreadCount === 0}
          onClick={() => update(markAllNotificationsRead)}
          type="button"
        >
          <Icon name="checkCircle" size={16} /> Mark all as read
        </button>
      </header>

      {error && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} /> {error}
        </div>
      )}

      <section aria-label="Notification overview" className="notifications-overview">
        <article>
          <span><Icon name="bell" size={18} /></span>
          <div><strong>{notifications.length}</strong><small>Total notifications</small></div>
        </article>
        <article className="notifications-overview--unread">
          <span><Icon name="alert" size={18} /></span>
          <div><strong>{unreadCount}</strong><small>Unread</small></div>
        </article>
        <article>
          <span><Icon name="checkCircle" size={18} /></span>
          <div><strong>{notifications.length - unreadCount}</strong><small>Read</small></div>
        </article>
      </section>

      <section aria-label="Notification controls" className="workspace-card notifications-inbox-card">
        <div className="notifications-status-tabs" role="tablist" aria-label="Notification status">
          {['All', 'Unread', 'Read'].map((status) => (
            <button
              aria-selected={statusFilter === status}
              className={statusFilter === status ? 'notifications-status-tab--active' : ''}
              key={status}
              onClick={() => setStatusFilter(status)}
              role="tab"
              type="button"
            >
              {status}
              {status === 'Unread' && unreadCount > 0 && <span>{unreadCount}</span>}
            </button>
          ))}
        </div>

        <div className="notifications-filter-row">
          <label className="search-field notifications-search">
            <Icon name="search" size={18} />
            <input
              aria-label="Search notifications"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notifications"
              type="search"
              value={search}
            />
          </label>
          <label className="customer-field notifications-type-filter">
            <span>Type</span>
            <select onChange={(event) => setTypeFilter(event.target.value)} value={typeFilter}>
              {types.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
        </div>

        <div className="notifications-list-heading">
          <strong>Inbox</strong>
          <span>{visible.length} {visible.length === 1 ? 'notification' : 'notifications'}</span>
          {(statusFilter !== 'All' || typeFilter !== 'All types' || search) && (
            <button className="customer-text-button" onClick={clearFilters} type="button">Clear filters</button>
          )}
        </div>

        {visible.length === 0 ? (
          <div className="notifications-empty">
            <span><Icon name={notifications.length ? 'search' : 'bell'} size={23} /></span>
            <h2>{notifications.length ? 'No matching notifications' : 'You are all caught up'}</h2>
            <p>{notifications.length ? 'Try changing the status, type, or search.' : 'New workspace updates will appear here.'}</p>
            {(statusFilter !== 'All' || typeFilter !== 'All types' || search) && (
              <button className="customer-button customer-button--secondary" onClick={clearFilters} type="button">Clear filters</button>
            )}
          </div>
        ) : (
          <div className="notification-list">
            {visible.map((item) => (
              <article className={`notification-item${item.isRead ? '' : ' notification-item--unread'}`} key={item.notificationId}>
                <button className="notification-open" onClick={() => openNotification(item)} type="button">
                  <span className="notification-item-icon"><Icon name={notificationIcon(item.type)} size={17} /></span>
                  <span className="notification-item-copy">
                    <span className="notification-item-kicker">
                      <strong>{item.type}</strong>
                      {!item.isRead && <em>Unread</em>}
                    </span>
                    <strong>{item.title}</strong>
                    <p>{item.description}</p>
                    <time dateTime={item.createdAt}>{formatTimestamp(item.createdAt)}</time>
                  </span>
                </button>
                <div className="notification-item-actions">
                  {!item.isRead && (
                    <button
                      className="customer-text-button"
                      onClick={() => update(() => markNotificationRead(item.notificationId))}
                      type="button"
                    >
                      Mark read
                    </button>
                  )}
                  <button
                    aria-label={`Delete ${item.title}`}
                    className="notification-delete"
                    onClick={() => setConfirmDeleteId(item.notificationId)}
                    type="button"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {confirmDeleteId && (
        <div className="customer-dialog-backdrop">
          <section
            ref={deleteDialogRef}
            className="customer-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-notification-title"
          >
            <h2 id="delete-notification-title">Delete notification?</h2>
            <p>This removes the notification from this browser only.</p>
            <div className="customer-dialog-actions">
              <button
                className="customer-button customer-button--secondary"
                onClick={() => setConfirmDeleteId('')}
                type="button"
              >
                Cancel
              </button>
              <button
                className="customer-button customer-button--danger"
                onClick={() => {
                  update(() => deleteNotification(confirmDeleteId))
                  setConfirmDeleteId('')
                }}
                type="button"
              >
                Delete
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default NotificationsCenter
