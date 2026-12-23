import Icon from './Icon.jsx'
import { hasPermission, STAFF_PERMISSIONS } from '../services/staffPermissions.js'
import bayotasLogo from '../assets/bayotas-logo.png'

const navigation = [
  { label: 'Overview', icon: 'dashboard' },
  { label: 'Customers', icon: 'customers' },
  { label: 'Orders', icon: 'orders' },
  { label: 'Production', icon: 'clock' },
  { label: 'Schedule', icon: 'calendar' },
  { label: 'Payments', icon: 'creditCard' },
  { label: 'Reports', icon: 'reports' },
]

function Sidebar({
  activeSection,
  activeStaff,
  isMobileNavOpen,
  unreadNotificationCount = 0,
  onClose,
  onNavigate,
  orderCount,
}) {
  return (
    <aside className={`sidebar${isMobileNavOpen ? ' sidebar--open' : ''}`}>
      <div className="brand">
        <img
          alt="Bayotas Tailoring"
          className="brand-mark brand-mark--logo"
          src={bayotasLogo}
        />
        <span className="brand-copy">
          <strong>Bayotas</strong>
          <span>TAILORING</span>
        </span>
        <button
          aria-label="Close navigation menu"
          className="icon-button sidebar-close-button"
          onClick={onClose}
          type="button"
        >
          <Icon name="chevronRight" />
        </button>
      </div>

      <div className="sidebar-label">WORKSPACE</div>
      <nav aria-label="Main navigation" className="side-nav">
        {navigation.map((item) => (
          <button
            aria-current={activeSection === item.label ? 'page' : undefined}
            className={`nav-item${activeSection === item.label ? ' nav-item--active' : ''}`}
            key={item.label}
            onClick={() => onNavigate(item.label)}
            type="button"
          >
            <Icon name={item.icon} size={19} />
            <span>{item.label}</span>
            {item.label === 'Orders' && orderCount !== null && (
              <span className="nav-count">{orderCount}</span>
            )}
          </button>
        ))}
        {hasPermission(activeStaff, STAFF_PERMISSIONS.NOTIFICATIONS_VIEW) && (
          <button
            aria-current={activeSection === 'Notifications' ? 'page' : undefined}
            className={`nav-item${activeSection === 'Notifications' ? ' nav-item--active' : ''}`}
            onClick={() => onNavigate('Notifications')}
            type="button"
          >
            <Icon name="bell" size={19} />
            <span>Notifications</span>
            {unreadNotificationCount > 0 && (
              <span className="nav-count">{unreadNotificationCount}</span>
            )}
          </button>
        )}
        {hasPermission(activeStaff, STAFF_PERMISSIONS.ACTIVITY_VIEW) && (
          <button
            aria-current={activeSection === 'Activity Logs' ? 'page' : undefined}
            className={`nav-item${activeSection === 'Activity Logs' ? ' nav-item--active' : ''}`}
            onClick={() => onNavigate('Activity Logs')}
            type="button"
          >
            <Icon name="clock" size={19} />
            <span>Activity Logs</span>
          </button>
        )}
        {hasPermission(activeStaff, STAFF_PERMISSIONS.STAFF_VIEW) && (
          <button
            aria-current={activeSection === 'Staff' ? 'page' : undefined}
            className={`nav-item${activeSection === 'Staff' ? ' nav-item--active' : ''}`}
            onClick={() => onNavigate('Staff')}
            type="button"
          >
            <Icon name="customers" size={19} />
            <span>Staff</span>
          </button>
        )}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-label">PREFERENCES</div>
        <button
          aria-current={activeSection === 'Settings' ? 'page' : undefined}
          className={`nav-item${activeSection === 'Settings' ? ' nav-item--active' : ''}`}
          onClick={() => onNavigate('Settings')}
          type="button"
        >
          <Icon name="settings" size={19} />
          <span>Settings</span>
        </button>
        <div className="sidebar-help">
          <span className="help-icon">
            <Icon name="sparkles" size={17} />
          </span>
          <strong>Made for your craft</strong>
          <p>Keep every fitting, deadline, and detail in one place.</p>
          <span className="help-link">Bayotas Tailoring <span aria-hidden="true">↗</span></span>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
