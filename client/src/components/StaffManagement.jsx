import { useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import {
  createStaff,
  deleteStaff,
  setStaffAccountStatus,
  updateStaff,
} from '../services/staffStorage.js'
import { recordActivity } from '../services/activityLogStorage.js'
import useDialogFocus from '../hooks/useDialogFocus.js'

const formatDate = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

function emptyDraft() {
  return {
    fullName: '',
    contactNumber: '',
    address: '',
    position: '',
    role: 'Staff',
    accountStatus: 'Active',
  }
}

function StaffManagement({
  activeStaff,
  onActiveStaffChange,
  onStaffChanged,
  staffData,
}) {
  const [view, setView] = useState('directory')
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [editingStaff, setEditingStaff] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [staffToDelete, setStaffToDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  useDialogFocus(
    deleteDialogRef,
    () => setStaffToDelete(null),
    staffToDelete?.staffId ?? '',
  )

  const selectedStaff = staffData.staff.find(
    (staff) => staff.staffId === selectedStaffId,
  ) ?? null

  const visibleStaff = useMemo(() => staffData.staff.filter((staff) => {
    const query = search.trim().toLowerCase()
    const searchText = [
      staff.staffId,
      staff.fullName,
      staff.contactNumber,
      staff.position,
    ].join(' ').toLowerCase()
    return (
      (!query || searchText.includes(query)) &&
      (roleFilter === 'All roles' || staff.role === roleFilter) &&
      (statusFilter === 'All statuses' || staff.accountStatus === statusFilter)
    )
  }), [staffData.staff, search, roleFilter, statusFilter])

  const refresh = (successMessage = '') => {
    onStaffChanged()
    setMessage(successMessage)
    setError('')
  }

  const openCreate = () => {
    setEditingStaff(null)
    setDraft(emptyDraft())
    setError('')
    setMessage('')
    setView('form')
  }

  const openEdit = (staff) => {
    setEditingStaff(staff)
    setDraft({
      fullName: staff.fullName,
      contactNumber: staff.contactNumber,
      address: staff.address,
      position: staff.position,
      role: staff.role,
      accountStatus: staff.accountStatus,
    })
    setError('')
    setMessage('')
    setView('form')
  }

  const openProfile = (staff) => {
    setSelectedStaffId(staff.staffId)
    setMessage('')
    setError('')
    setView('profile')
  }

  const saveStaff = (event) => {
    event.preventDefault()
    try {
      const saved = editingStaff
        ? updateStaff(editingStaff.staffId, draft)
        : createStaff(draft)
      recordActivity(activeStaff, {
        actionType: editingStaff ? 'Staff updated' : 'Staff created',
        description: `${saved.fullName} (${saved.staffId}) was ${editingStaff ? 'updated' : 'created'}.`,
        relatedId: saved.staffId,
      })
      refresh(`${saved.staffId} ${editingStaff ? 'was updated' : 'was added'} successfully.`)
      setSelectedStaffId(saved.staffId)
      setView(editingStaff ? 'profile' : 'directory')
    } catch (saveError) {
      setError(saveError.message || 'The staff record could not be saved.')
      setMessage('')
    }
  }

  const changeStatus = (staff) => {
    if (staff.isOwner) {
      setError('The owner account cannot be deactivated.')
      return
    }
    const nextStatus = staff.accountStatus === 'Active' ? 'Inactive' : 'Active'
    try {
      const updated = setStaffAccountStatus(staff.staffId, nextStatus)
      recordActivity(activeStaff, {
        actionType: nextStatus === 'Active' ? 'Staff reactivated' : 'Staff deactivated',
        description: `${updated.fullName} (${updated.staffId}) was ${nextStatus.toLowerCase()}.`,
        relatedId: updated.staffId,
      })
      refresh(`${updated.fullName} is now ${nextStatus.toLowerCase()}.`)
      onActiveStaffChange(updated)
    } catch (statusError) {
      setError(statusError.message || 'The account status could not be changed.')
    }
  }

  const confirmDelete = () => {
    if (!staffToDelete) {
      return
    }
    try {
      deleteStaff(staffToDelete.staffId)
      recordActivity(activeStaff, {
        actionType: 'Staff deleted',
        description: `${staffToDelete.fullName} (${staffToDelete.staffId}) was deleted.`,
        relatedId: staffToDelete.staffId,
      })
      setStaffToDelete(null)
      setView('directory')
      refresh(`${staffToDelete.staffId} was deleted. Its ID will not be reused.`)
    } catch (deleteError) {
      setError(deleteError.message || 'The staff record could not be deleted.')
      setMessage('')
    }
  }

  return (
    <div className="staff-management">
      {message && (
        <div className="customer-alert customer-alert--success" role="status">
          <Icon name="checkCircle" size={17} />
          {message}
        </div>
      )}
      {error && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          {error}
        </div>
      )}

      {view === 'directory' && (
        <>
          <div className="customer-page-header staff-page-header">
            <div>
              <p className="customer-eyebrow">STAFF MANAGEMENT</p>
              <h1>Staff</h1>
              <p>Organize local identities, roles, and account availability.</p>
            </div>
            <button className="customer-button customer-button--primary" onClick={openCreate} type="button">
              <Icon name="plus" size={16} />
              Add staff
            </button>
          </div>

          <section aria-label="Staff overview" className="staff-overview-grid">
            <article>
              <span><Icon name="customers" size={18} /></span>
              <div><strong>{staffData.staff.length}</strong><small>Total staff</small></div>
            </article>
            <article>
              <span><Icon name="checkCircle" size={18} /></span>
              <div><strong>{staffData.staff.filter((staff) => staff.accountStatus === 'Active').length}</strong><small>Active accounts</small></div>
            </article>
            <article>
              <span><Icon name="clock" size={18} /></span>
              <div><strong>{staffData.staff.filter((staff) => staff.accountStatus === 'Inactive').length}</strong><small>Inactive accounts</small></div>
            </article>
            <article>
              <span><Icon name="customers" size={18} /></span>
              <div><strong>{staffData.staff.filter((staff) => staff.role === 'Owner').length}</strong><small>Owner accounts</small></div>
            </article>
          </section>

          <div className="customer-alert customer-alert--info">
            <Icon name="alert" size={17} />
            Local demo identities are workflow labels, not real authentication or server-side security.
          </div>

          <section className="customer-card staff-directory-card" aria-labelledby="staff-directory-title">
            <div className="customer-section-heading">
              <div>
                <h2 id="staff-directory-title">Staff directory</h2>
                <p>Search and filter active and inactive local accounts.</p>
              </div>
              <span className="customer-history-count">
                {visibleStaff.length} of {staffData.staff.length} shown
              </span>
            </div>

            <div className="staff-filter-grid">
              <label className="search-field staff-search">
                <Icon name="search" size={18} />
                <input
                  aria-label="Search staff"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search staff"
                  type="search"
                  value={search}
                />
              </label>
              <label className="customer-field">
                <span>Role</span>
                <select onChange={(event) => setRoleFilter(event.target.value)} value={roleFilter}>
                  <option>All roles</option>
                  <option>Owner</option>
                  <option>Staff</option>
                </select>
              </label>
              <label className="customer-field">
                <span>Account status</span>
                <select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                  <option>All statuses</option>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>
              {(search || roleFilter !== 'All roles' || statusFilter !== 'All statuses') && (
                <button
                  className="customer-clear-search staff-clear-filter"
                  onClick={() => {
                    setSearch('')
                    setRoleFilter('All roles')
                    setStatusFilter('All statuses')
                  }}
                  type="button"
                >
                  <Icon name="x" size={16} /> Clear filters
                </button>
              )}
            </div>

            {visibleStaff.length === 0 ? (
              <div className="customer-history-empty">
                <strong>No staff records found</strong>
                <p>Adjust the filters or add a staff member.</p>
              </div>
            ) : (
              <div className="staff-directory-list">
                {visibleStaff.map((staff) => (
                  <article className="staff-card" key={staff.staffId}>
                    <div className="staff-card-heading">
                      <span className="customer-profile-avatar">
                        {staff.fullName.trim().charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <strong>{staff.fullName}</strong>
                        <span>{staff.staffId}</span>
                      </div>
                      <span className={`staff-status staff-status--${staff.accountStatus.toLowerCase()}`}>
                        {staff.accountStatus}
                      </span>
                    </div>
                    <dl className="staff-card-details">
                      <div><dt>Position</dt><dd>{staff.position}</dd></div>
                      <div><dt>Role</dt><dd>{staff.role}</dd></div>
                      <div><dt>Contact</dt><dd>{staff.contactNumber || 'Not provided'}</dd></div>
                      <div><dt>Added</dt><dd>{formatDate(staff.dateAdded)}</dd></div>
                    </dl>
                    <div className="staff-card-actions">
                      <button className="customer-button customer-button--secondary" onClick={() => openProfile(staff)} type="button">
                        <Icon name="customers" size={16} /> View
                      </button>
                      <button className="customer-button customer-button--secondary" onClick={() => openEdit(staff)} type="button">
                        <Icon name="edit" size={16} /> Edit
                      </button>
                      {!staff.isOwner && (
                        <>
                          <button
                            className="customer-button customer-button--secondary"
                            onClick={() => changeStatus(staff)}
                            type="button"
                          >
                            {staff.accountStatus === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            className="customer-button customer-button--danger-outline"
                            onClick={() => setStaffToDelete(staff)}
                            type="button"
                          >
                            <Icon name="trash" size={16} /> Delete
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {view === 'form' && (
        <section className="customer-card staff-form-card">
          <div className="customer-section-heading">
            <div>
              <p className="customer-eyebrow">{editingStaff ? 'EDIT STAFF' : 'ADD STAFF'}</p>
              <h2>{editingStaff ? editingStaff.fullName : 'New staff member'}</h2>
            </div>
            <button
              className="customer-button customer-button--secondary"
              onClick={() => setView('directory')}
              type="button"
            >
              Cancel
            </button>
          </div>
          <form className="staff-form" onSubmit={saveStaff}>
            <label className="customer-field">
              <span>Full name *</span>
              <input
                maxLength={120}
                onChange={(event) => setDraft((current) => ({ ...current, fullName: event.target.value }))}
                required
                value={draft.fullName}
              />
            </label>
            <label className="customer-field">
              <span>Contact number</span>
              <input
                maxLength={40}
                onChange={(event) => setDraft((current) => ({ ...current, contactNumber: event.target.value }))}
                value={draft.contactNumber}
              />
            </label>
            <label className="customer-field staff-form-address">
              <span>Address</span>
              <textarea
                maxLength={500}
                onChange={(event) => setDraft((current) => ({ ...current, address: event.target.value }))}
                rows={3}
                value={draft.address}
              />
            </label>
            <label className="customer-field">
              <span>Position *</span>
              <input
                maxLength={120}
                onChange={(event) => setDraft((current) => ({ ...current, position: event.target.value }))}
                required
                value={draft.position}
              />
            </label>
            <label className="customer-field">
              <span>Role</span>
              <select
                disabled={Boolean(editingStaff?.isOwner)}
                onChange={(event) => setDraft((current) => ({ ...current, role: event.target.value }))}
                value={editingStaff?.isOwner ? 'Owner' : draft.role}
              >
                <option>Owner</option>
                <option>Staff</option>
              </select>
            </label>
            <label className="customer-field">
              <span>Account status</span>
              <select
                disabled={Boolean(editingStaff?.isOwner)}
                onChange={(event) => setDraft((current) => ({ ...current, accountStatus: event.target.value }))}
                value={editingStaff?.isOwner ? 'Active' : draft.accountStatus}
              >
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>
            <div className="customer-form-actions staff-form-actions">
              <button className="customer-button customer-button--secondary" onClick={() => setView('directory')} type="button">Cancel</button>
              <button className="customer-button customer-button--primary" type="submit">
                {editingStaff ? 'Save staff' : 'Add staff'}
              </button>
            </div>
          </form>
        </section>
      )}

      {view === 'profile' && selectedStaff && (
        <section className="customer-card staff-profile-card">
          <button className="customer-back-button" onClick={() => setView('directory')} type="button">
            <Icon name="chevronLeft" size={17} /> Back to staff
          </button>
          <div className="customer-profile-header">
            <span className="customer-profile-avatar">
              {selectedStaff.fullName.trim().charAt(0).toUpperCase()}
            </span>
            <div className="customer-profile-heading">
              <p className="customer-eyebrow">STAFF PROFILE</p>
              <h2>{selectedStaff.fullName}</h2>
              <span className="customer-id-pill">{selectedStaff.staffId}</span>
            </div>
            <div className="customer-profile-actions">
              <button className="customer-button customer-button--secondary" onClick={() => openEdit(selectedStaff)} type="button">
                <Icon name="edit" size={16} /> Edit
              </button>
            </div>
          </div>
          <dl className="customer-details-grid">
            <div><dt>Contact number</dt><dd>{selectedStaff.contactNumber || 'Not provided'}</dd></div>
            <div><dt>Position</dt><dd>{selectedStaff.position}</dd></div>
            <div><dt>Role</dt><dd>{selectedStaff.role}</dd></div>
            <div><dt>Account status</dt><dd>{selectedStaff.accountStatus}</dd></div>
            <div><dt>Date added</dt><dd>{formatDate(selectedStaff.dateAdded)}</dd></div>
            <div className="customer-details-address"><dt>Address</dt><dd>{selectedStaff.address || 'Not provided'}</dd></div>
          </dl>
          {activeStaff?.staffId === selectedStaff.staffId && (
            <p className="payment-delete-note">This is the active local demo identity.</p>
          )}
        </section>
      )}

      {staffToDelete && (
        <div className="customer-dialog-backdrop">
          <section
            ref={deleteDialogRef}
            aria-modal="true"
            className="customer-dialog"
            role="dialog"
            aria-labelledby="delete-staff-title"
          >
            <p className="customer-eyebrow">CONFIRM DELETION</p>
            <h2 id="delete-staff-title">Delete {staffToDelete.fullName}?</h2>
            <p>The permanent staff ID {staffToDelete.staffId} will not be reused.</p>
            <div className="customer-dialog-actions">
              <button className="customer-button customer-button--secondary" onClick={() => setStaffToDelete(null)} type="button">Cancel</button>
              <button className="customer-button customer-button--danger" onClick={confirmDelete} type="button">Delete staff</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default StaffManagement
