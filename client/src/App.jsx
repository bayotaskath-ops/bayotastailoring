import { useEffect, useState } from 'react'
import Dashboard from './components/Dashboard.jsx'
import CustomerManagement from './components/CustomerManagement.jsx'
import Icon from './components/Icon.jsx'
import OrderManagement from './components/OrderManagement.jsx'
import PaymentsOverview from './components/PaymentsOverview.jsx'
import ProductionBoard from './components/ProductionBoard.jsx'
import Sidebar from './components/Sidebar.jsx'
import StaffManagement from './components/StaffManagement.jsx'
import ScheduleWorkspace from './components/ScheduleWorkspace.jsx'
import ReportsWorkspace from './components/ReportsWorkspace.jsx'
import NotificationsCenter from './components/NotificationsCenter.jsx'
import ActivityLogsWorkspace from './components/ActivityLogsWorkspace.jsx'
import LoginScreen from './components/LoginScreen.jsx'
import { loadOrderData } from './services/orderStorage.js'
import {
  loadStaffData,
  resolveActiveStaff,
  saveActiveStaffId,
} from './services/staffStorage.js'
import { hasPermission, STAFF_PERMISSIONS } from './services/staffPermissions.js'
import { syncGeneratedNotifications } from './services/notificationStorage.js'
import almaOwnerImage from './assets/alma-owner.png'
import './App.css'

function getInitialOrderCount() {
  try {
    return loadOrderData().orders.length
  } catch {
    return null
  }
}

function App() {
  const [activeSection, setActiveSection] = useState('Overview')
  const [searchQuery, setSearchQuery] = useState('')
  const [theme, setTheme] = useState(() => {
    try {
      const saved = window.localStorage.getItem('bayotas-tsms.theme.v1')
      return saved === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [areNotificationsOpen, setAreNotificationsOpen] = useState(false)
  const [orderCount, setOrderCount] = useState(getInitialOrderCount)
  const [customerProfileToOpen, setCustomerProfileToOpen] = useState('')
  const [orderToOpen, setOrderToOpen] = useState('')
  const [staffData, setStaffData] = useState(() => {
    try {
      return loadStaffData()
    } catch {
      return {
        version: 1,
        nextSequence: 2,
        staff: [{
          staffId: 'STAFF-0001',
          fullName: 'Alma Bayotas',
          contactNumber: '',
          address: '',
          position: 'Shop Owner',
          role: 'Owner',
          accountStatus: 'Active',
          dateAdded: new Date().toISOString(),
          isOwner: true,
        }],
      }
    }
  })
  const [activeStaff, setActiveStaff] = useState(() => {
    try {
      return resolveActiveStaff(staffData)
    } catch {
      return {
        staffId: 'STAFF-0001',
        fullName: 'Alma Bayotas',
        role: 'Owner',
        accountStatus: 'Active',
        isOwner: true,
      }
    }
  })
  const [isDemoSessionActive, setIsDemoSessionActive] = useState(() => {
    try {
      const sessionStaffId = window.sessionStorage.getItem('bayotas-tsms.demo-session.v1')
      return Boolean(
        sessionStaffId &&
        staffData.staff.some(
          (staff) =>
            staff.staffId === sessionStaffId &&
            staff.accountStatus === 'Active',
        ),
      )
    } catch {
      return false
    }
  })
  const [notificationData, setNotificationData] = useState(() => {
    try {
      return syncGeneratedNotifications().data
    } catch {
      return { notifications: [] }
    }
  })
  const can = (permission) => hasPermission(activeStaff, permission)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      window.localStorage.setItem('bayotas-tsms.theme.v1', theme)
    } catch {
      // Theme remains active for this session if browser storage is unavailable.
    }
  }, [theme])

  const navigateToCustomer = (customerId = '') => {
    setCustomerProfileToOpen(customerId)
    setOrderToOpen('')
    setActiveSection('Customers')
    setIsMobileNavOpen(false)
  }

  const navigateToOrder = (orderId) => {
    setOrderToOpen(orderId)
    setActiveSection('Orders')
    setIsMobileNavOpen(false)
  }

  const refreshOrderCount = () => {
    try {
      setOrderCount(loadOrderData().orders.length)
    } catch {
      setOrderCount(null)
    }
  }

  const refreshStaffData = () => {
    try {
      const nextData = loadStaffData()
      setStaffData(nextData)
      setActiveStaff(resolveActiveStaff(nextData))
      return nextData
    } catch {
      return null
    }
  }

  const changeActiveStaff = (staff) => {
    try {
      const selected = saveActiveStaffId(staff.staffId)
      setActiveStaff(selected)
      window.sessionStorage.setItem('bayotas-tsms.demo-session.v1', selected.staffId)
    } catch {
      const fallback = staffData.staff.find((member) =>
        member.isOwner && member.accountStatus === 'Active'
      )
      if (fallback) {
        try {
          saveActiveStaffId(fallback.staffId)
          window.sessionStorage.setItem('bayotas-tsms.demo-session.v1', fallback.staffId)
        } catch {
          // The owner is also unavailable; keep the current demo context.
        }
        setActiveStaff(fallback)
      }
    }
  }

  const pageTitle = activeSection === 'Overview' ? 'Dashboard' : activeSection

  const loginDemo = (staffId) => {
    const staff = staffData.staff.find(
      (member) =>
        member.staffId === staffId &&
        member.accountStatus === 'Active',
    )
    if (!staff) {
      return
    }
    changeActiveStaff(staff)
    setIsDemoSessionActive(true)
  }

  const logoutDemo = () => {
    try {
      window.sessionStorage.removeItem('bayotas-tsms.demo-session.v1')
    } catch {
      // Session state remains unavailable if browser storage is blocked.
    }
    setIsDemoSessionActive(false)
  }

  if (!isDemoSessionActive) {
    return (
      <LoginScreen
        initialStaffId={activeStaff.staffId}
        onLogin={loginDemo}
        staff={staffData.staff}
      />
    )
  }

  return (
    <div className="app-shell">
      {isMobileNavOpen && (
        <button
          aria-label="Close navigation menu"
          className="sidebar-backdrop"
          onClick={() => setIsMobileNavOpen(false)}
          type="button"
        />
      )}
      <Sidebar
        activeSection={activeSection}
        activeStaff={activeStaff}
        isMobileNavOpen={isMobileNavOpen}
        orderCount={orderCount}
        unreadNotificationCount={
          notificationData.notifications.filter((item) => !item.isRead).length
        }
        onClose={() => setIsMobileNavOpen(false)}
        onNavigate={(section) => {
          if (
            section === 'Staff' &&
            !can(STAFF_PERMISSIONS.STAFF_VIEW)
          ) {
            return
          }
          setActiveSection(section)
          if (section !== 'Customers') {
            setCustomerProfileToOpen('')
          }
          if (section !== 'Orders') {
            setOrderToOpen('')
          }
          setIsMobileNavOpen(false)
        }}
      />

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              aria-label="Open navigation menu"
              className="icon-button mobile-menu-button"
              onClick={() => setIsMobileNavOpen(true)}
              type="button"
            >
              <Icon name="menu" />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <Icon name="chevronRight" size={14} />
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            {activeSection === 'Overview' && (
              <label className="search-field">
                <Icon name="search" size={18} />
                <input
                  aria-label="Search dashboard"
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search anything..."
                  type="search"
                  value={searchQuery}
                />
                <kbd>⌘ K</kbd>
              </label>
            )}

            <div className="notification-wrap">
              <button
                aria-expanded={areNotificationsOpen}
                aria-label="Toggle notifications"
                className="icon-button notification-button"
                onClick={() => setAreNotificationsOpen((open) => !open)}
                type="button"
              >
                <Icon name="bell" />
                {notificationData.notifications.some((item) => !item.isRead) && (
                  <span className="notification-dot" />
                )}
              </button>
              {areNotificationsOpen && (
                <div className="notification-popover">
                  <div className="popover-heading">
                    <strong>Notifications</strong>
                    <span>{notificationData.notifications.filter((item) => !item.isRead).length}</span>
                  </div>
                  {notificationData.notifications.slice(0, 3).map((item) => (
                    <p key={item.notificationId}>
                      <span className="popover-dot popover-dot--amber" />
                      {item.title}
                    </p>
                  ))}
                  {notificationData.notifications.length === 0 && (
                    <span className="popover-note">No notifications yet.</span>
                  )}
                  {notificationData.notifications.length > 0 && (
                    <button
                      className="customer-text-button"
                      onClick={() => setActiveSection('Notifications')}
                      type="button"
                    >
                      View notifications
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="icon-button theme-toggle"
              onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              type="button"
            >
              <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
            </button>

            <div className="topbar-divider" />
            <button
              aria-label="Sign out of local demo"
              className="icon-button"
              onClick={logoutDemo}
              title="Sign out"
              type="button"
            >
              <Icon name="x" size={17} />
            </button>
            <label className="account-button account-button--staff">
              {activeStaff.role === 'Owner' ? (
                <img
                  alt={activeStaff.fullName}
                  className="account-avatar account-avatar--photo"
                  src={almaOwnerImage}
                />
              ) : (
                <span className="account-avatar">
                  {activeStaff.fullName.trim().charAt(0).toUpperCase()}
                </span>
              )}
              <span className="account-details">
                <strong>{activeStaff.fullName}</strong>
                <select
                  aria-label="Active local demo identity"
                  onChange={(event) => {
                    const staff = staffData.staff.find(
                      (member) => member.staffId === event.target.value,
                    )
                    if (staff) {
                      changeActiveStaff(staff)
                    }
                  }}
                  value={activeStaff.staffId}
                >
                  {staffData.staff
                    .filter((staff) => staff.accountStatus === 'Active')
                    .map((staff) => (
                      <option key={staff.staffId} value={staff.staffId}>
                        {staff.fullName} · {staff.role}
                      </option>
                    ))}
                </select>
              </span>
              <Icon name="chevronDown" size={16} />
            </label>
          </div>
        </header>

        <div className="page-content">
          {activeSection === 'Overview' ? (
            <Dashboard
              onNavigate={(section) => setActiveSection(section)}
              onOpenOrder={navigateToOrder}
              searchQuery={searchQuery}
            />
          ) : activeSection === 'Customers' ? (
            <CustomerManagement
              activeStaff={activeStaff}
              openCustomerId={customerProfileToOpen}
            />
          ) : activeSection === 'Orders' ? (
            <OrderManagement
              activeStaff={activeStaff}
              initialOrderId={orderToOpen}
              onNavigateCustomers={() => navigateToCustomer()}
              onOpenCustomer={navigateToCustomer}
              onOrdersChanged={refreshOrderCount}
            />
          ) : activeSection === 'Production' ? (
            <ProductionBoard onOpenOrder={navigateToOrder} />
          ) : activeSection === 'Payments' ? (
            <PaymentsOverview onOpenOrder={navigateToOrder} />
          ) : activeSection === 'Staff' ? (
            can(STAFF_PERMISSIONS.STAFF_VIEW) ? (
              <StaffManagement
                activeStaff={activeStaff}
                onActiveStaffChange={changeActiveStaff}
                onStaffChanged={refreshStaffData}
                staffData={staffData}
              />
            ) : (
              <section className="coming-soon-card">
                <Icon name="alert" size={24} />
                <h1>Staff management unavailable</h1>
                <p>Your active local identity does not have staff management permission.</p>
              </section>
            )
          ) : activeSection === 'Schedule' ? (
            <ScheduleWorkspace onOpenOrder={navigateToOrder} />
          ) : activeSection === 'Reports' ? (
            can(STAFF_PERMISSIONS.REPORTS_VIEW) ? (
              <ReportsWorkspace />
            ) : (
              <section className="coming-soon-card">
                <Icon name="alert" size={24} />
                <h1>Reports unavailable</h1>
                <p>Your active local identity does not have report access.</p>
              </section>
            )
          ) : activeSection === 'Notifications' ? (
            can(STAFF_PERMISSIONS.NOTIFICATIONS_VIEW) ? (
              <NotificationsCenter
                onNotificationChanged={() => setNotificationData(syncGeneratedNotifications().data)}
                onNavigateCustomer={navigateToCustomer}
                onNavigateOrder={navigateToOrder}
              />
            ) : (
              <section className="coming-soon-card">
                <Icon name="alert" size={24} />
                <h1>Notifications unavailable</h1>
              </section>
            )
          ) : activeSection === 'Activity Logs' ? (
            can(STAFF_PERMISSIONS.ACTIVITY_VIEW) ? (
              <ActivityLogsWorkspace />
            ) : (
              <section className="coming-soon-card">
                <Icon name="alert" size={24} />
                <h1>Activity logs unavailable</h1>
                <p>Your active local identity does not have activity-log access.</p>
              </section>
            )
          ) : activeSection === 'Settings' ? (
            <section className="settings-page" aria-labelledby="settings-page-title">
              <header className="settings-page-heading">
                <div>
                  <p className="eyebrow">BAYOTAS TAILORING</p>
                  <h1 id="settings-page-title">Settings</h1>
                  <p>Everything in place. Your workspace, your way.</p>
                </div>
                <span className="settings-header-mark" aria-hidden="true">
                  <Icon name="settings" size={21} />
                </span>
              </header>

              <section className="settings-dashboard" aria-label="Workspace settings">
                <div className="settings-account-strip">
                  <div className="settings-account-avatar" aria-hidden="true">
                    {activeStaff.fullName.trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="settings-account-copy">
                    <span>Current local identity</span>
                    <strong>{activeStaff.fullName}</strong>
                    <small>{activeStaff.role} · {activeStaff.staffId}</small>
                  </div>
                  <span className="settings-status-pill settings-status-pill--warning">Login not connected</span>
                </div>

                <div className="settings-card-grid">
                  <section className="settings-card" id="settings-account">
                    <header>
                      <span className="settings-card-icon"><Icon name="customers" size={18} /></span>
                      <div>
                        <p>IDENTITY</p>
                        <h2>Account & sign-in</h2>
                      </div>
                    </header>
                    <dl className="settings-detail-list">
                      <div><dt>Active identity</dt><dd>{activeStaff.fullName}</dd></div>
                      <div><dt>Role</dt><dd>{activeStaff.role}</dd></div>
                      <div><dt>Staff ID</dt><dd>{activeStaff.staffId}</dd></div>
                      <div><dt>Authentication</dt><dd>Not connected</dd></div>
                    </dl>
                    <p className="settings-card-note">
                      The current identity switcher is a local demo workflow. It is not sign-in or account security.
                    </p>
                    <button
                      className="customer-button customer-button--secondary"
                      onClick={() => setActiveSection('Staff')}
                      type="button"
                    >
                      <Icon name="customers" size={16} />
                      Manage local staff
                    </button>
                  </section>

                  <section className="settings-card" id="settings-security">
                    <header>
                      <span className="settings-card-icon"><Icon name="checkCircle" size={18} /></span>
                      <div>
                        <p>LOGIN READINESS</p>
                        <h2>Security & access</h2>
                      </div>
                    </header>
                    <div className="settings-readiness-list">
                      <div><span>Email / password sign-in</span><strong>Pending</strong></div>
                      <div><span>Password reset</span><strong>Pending</strong></div>
                      <div><span>Active sessions</span><strong>Pending</strong></div>
                      <div><span>Server-side permissions</span><strong>Pending</strong></div>
                    </div>
                    <p className="settings-card-note">
                      These controls are reserved for the future login integration. Frontend staff selection must not be treated as authentication.
                    </p>
                  </section>

                  <section className="settings-card settings-card--appearance" id="settings-appearance">
                    <header>
                      <span className="settings-card-icon"><Icon name="sparkles" size={18} /></span>
                      <div>
                        <p>APPEARANCE</p>
                        <h2>Display theme</h2>
                      </div>
                    </header>
                    <div className="settings-theme-control" aria-label="Appearance settings">
                      <span>Current appearance</span>
                      <strong>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</strong>
                      <div aria-label="Color theme" className="settings-theme-options" role="group">
                        <button
                          aria-pressed={theme === 'light'}
                          className={`settings-theme-option${theme === 'light' ? ' settings-theme-option--active' : ''}`}
                          onClick={() => setTheme('light')}
                          type="button"
                        >
                          <Icon name="sun" size={16} />
                          <span>Light</span>
                          {theme === 'light' && <Icon name="checkCircle" size={15} />}
                        </button>
                        <button
                          aria-pressed={theme === 'dark'}
                          className={`settings-theme-option${theme === 'dark' ? ' settings-theme-option--active' : ''}`}
                          onClick={() => setTheme('dark')}
                          type="button"
                        >
                          <Icon name="moon" size={16} />
                          <span>Dark</span>
                          {theme === 'dark' && <Icon name="checkCircle" size={15} />}
                        </button>
                      </div>
                      <small className="settings-theme-note">Theme preference is stored in this browser.</small>
                    </div>
                  </section>

                  <section className="settings-card" id="settings-workspace">
                    <header>
                      <span className="settings-card-icon"><Icon name="settings" size={18} /></span>
                      <div>
                        <p>LOCAL WORKSPACE</p>
                        <h2>Data & notifications</h2>
                      </div>
                    </header>
                    <dl className="settings-detail-list">
                      <div><dt>Data storage</dt><dd>This browser only</dd></div>
                      <div><dt>Synchronization</dt><dd>Not connected</dd></div>
                      <div><dt>Notification center</dt><dd>Local updates</dd></div>
                    </dl>
                    <div className="settings-card-actions">
                      <button
                        className="customer-button customer-button--secondary"
                        onClick={() => setActiveSection('Notifications')}
                        type="button"
                      >
                        <Icon name="bell" size={16} />
                        Open notifications
                      </button>
                      <button
                        className="customer-button customer-button--secondary"
                        onClick={() => setActiveSection('Overview')}
                        type="button"
                      >
                        <Icon name="chevronLeft" size={16} />
                        Dashboard
                      </button>
                    </div>
                  </section>
                </div>
              </section>
            </section>
          ) : (
            <section className="coming-soon-card">
              <span className="coming-soon-icon">
                <Icon name="sparkles" size={24} />
              </span>
              <p className="eyebrow">Bayotas Tailoring</p>
              <h1>{activeSection}</h1>
              <p>
                This area is not available yet. The {activeSection.toLowerCase()}{' '}
                module will be available in a future update.
              </p>
              <button
                className="button button--primary"
                onClick={() => setActiveSection('Overview')}
                type="button"
              >
                Back to dashboard
              </button>
            </section>
          )}
          <footer className="page-footer">
            <span>Bayotas Tailoring Management System</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
