import { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { loadActivityLogData } from '../services/activityLogStorage.js'

const formatTimestamp = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

const formatLogDate = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${value}T12:00:00`))

const localDateKey = (value) => {
  const date = new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function ActivityLogsWorkspace() {
  const [data] = useState(() => {
    try { return loadActivityLogData() }
    catch { return { entries: [], error: 'Activity log data could not be loaded.' } }
  })
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('All actions')
  const [staffFilter, setStaffFilter] = useState('All staff')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [today] = useState(() => localDateKey(new Date().toISOString()))

  const actionTypes = useMemo(
    () => ['All actions', ...new Set(data.entries.map((entry) => entry.actionType))],
    [data.entries],
  )
  const staffNames = useMemo(
    () => ['All staff', ...new Set(data.entries.map((entry) => entry.staffName))],
    [data.entries],
  )
  const visible = data.entries.filter((entry) => {
    const query = search.trim().toLowerCase()
    const matchesSearch =
      !query ||
      `${entry.description} ${entry.relatedId ?? ''} ${entry.activityId} ${entry.staffName}`.toLowerCase().includes(query)
    const matchesAction = actionFilter === 'All actions' || entry.actionType === actionFilter
    const matchesStaff = staffFilter === 'All staff' || entry.staffName === staffFilter
    const date = entry.createdAt.slice(0, 10)
    const matchesStart = !startDate || date >= startDate
    const matchesEnd = !endDate || date <= endDate
    return matchesSearch && matchesAction && matchesStaff && matchesStart && matchesEnd
  }).sort((left, right) => right.createdAt.localeCompare(left.createdAt))

  const todayCount = data.entries.filter((entry) => localDateKey(entry.createdAt) === today).length
  const activeStaffCount = new Set(data.entries.map((entry) => entry.staffId)).size
  const actionCount = new Set(data.entries.map((entry) => entry.actionType)).size
  const hasFilters =
    Boolean(search) ||
    actionFilter !== 'All actions' ||
    staffFilter !== 'All staff' ||
    Boolean(startDate) ||
    Boolean(endDate)

  const clearFilters = () => {
    setSearch('')
    setActionFilter('All actions')
    setStaffFilter('All staff')
    setStartDate('')
    setEndDate('')
  }

  const groupedEntries = visible.reduce((groups, entry) => {
    const date = entry.createdAt.slice(0, 10)
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date).push(entry)
    return groups
  }, new Map())

  return (
    <div className="workspace-page activity-page">
      <header className="workspace-page-heading activity-page-header">
        <div>
          <p className="eyebrow">STAFF &amp; BUSINESS HISTORY</p>
          <h1>Activity Logs</h1>
          <p>Follow every important change with a clear, read-only staff timeline.</p>
        </div>
        <div className="activity-owner-badge">
          <Icon name="checkCircle" size={16} />
          <span><strong>Read-only archive</strong><small>Owner view</small></span>
        </div>
      </header>

      {data.error && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} /> {data.error}
        </div>
      )}

      <section aria-label="Activity overview" className="activity-overview-grid">
        <article>
          <span className="activity-overview-icon"><Icon name="clock" size={18} /></span>
          <div><strong>{data.entries.length}</strong><span>Total entries</span></div>
        </article>
        <article>
          <span className="activity-overview-icon"><Icon name="customers" size={18} /></span>
          <div><strong>{activeStaffCount}</strong><span>Staff represented</span></div>
        </article>
        <article>
          <span className="activity-overview-icon"><Icon name="reports" size={18} /></span>
          <div><strong>{actionCount}</strong><span>Action types</span></div>
        </article>
        <article>
          <span className="activity-overview-icon"><Icon name="calendar" size={18} /></span>
          <div><strong>{todayCount}</strong><span>Recorded today</span></div>
        </article>
      </section>

      <section aria-label="Activity filters" className="workspace-card activity-filter-card">
        <div className="activity-filter-heading">
          <div>
            <strong>Find activity</strong>
            <span>Search records or narrow the archive.</span>
          </div>
          {hasFilters && (
            <button className="customer-text-button" onClick={clearFilters} type="button">
              <Icon name="x" size={14} /> Clear filters
            </button>
          )}
        </div>
        <div className="activity-filter-grid">
          <label className="search-field">
            <Icon name="search" size={18} />
            <input
              aria-label="Search activity logs"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search description or record ID"
              type="search"
              value={search}
            />
          </label>
          <label className="customer-field">
            <span>Action</span>
            <select onChange={(event) => setActionFilter(event.target.value)} value={actionFilter}>
              {actionTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label className="customer-field">
            <span>Staff</span>
            <select onChange={(event) => setStaffFilter(event.target.value)} value={staffFilter}>
              {staffNames.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="customer-field">
            <span>Start date</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label className="customer-field">
            <span>End date</span>
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </label>
        </div>
        <p className="activity-result-count">
          Showing <strong>{visible.length}</strong> of {data.entries.length} entries
        </p>
      </section>

      <section className="workspace-card activity-timeline-card">
        {visible.length === 0 ? (
          <div className="activity-empty-state">
            <span><Icon name={data.entries.length ? 'search' : 'clock'} size={23} /></span>
            <h2>{data.entries.length ? 'No matching activity' : 'No activity recorded yet'}</h2>
            <p>{data.entries.length ? 'Try clearing or changing the filters above.' : 'Saved staff actions will appear here automatically.'}</p>
            {hasFilters && <button className="customer-button customer-button--secondary" onClick={clearFilters} type="button">Clear filters</button>}
          </div>
        ) : (
          <div className="activity-log-days">
            {[...groupedEntries.entries()].map(([date, entries]) => (
              <section className="activity-log-day" key={date}>
                <div className="activity-log-day-heading">
                  <h2>{formatLogDate(date)}</h2>
                  <span>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</span>
                </div>
                <ol className="activity-timeline">
                  {entries.map((entry) => (
                    <li key={entry.activityId}>
                      <span className="activity-timeline-dot" />
                      <div className="activity-timeline-main">
                        <div>
                          <span className="activity-action-type">{entry.actionType}</span>
                          <strong>{entry.description}</strong>
                        </div>
                        <time dateTime={entry.createdAt}>{formatTimestamp(entry.createdAt)}</time>
                      </div>
                      <dl className="activity-timeline-meta">
                        {entry.relatedId && <div><dt>Record</dt><dd>{entry.relatedId}</dd></div>}
                        <div><dt>Staff</dt><dd>{entry.staffName}</dd></div>
                        <div><dt>Staff ID</dt><dd>{entry.staffId}</dd></div>
                        <div><dt>Role</dt><dd>{entry.staffRole}</dd></div>
                      </dl>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default ActivityLogsWorkspace
