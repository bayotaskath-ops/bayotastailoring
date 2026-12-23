import { useState } from 'react'
import bayotasLogo from '../assets/bayotas-logo.png'
import Icon from './Icon.jsx'

function LoginScreen({ staff, initialStaffId, onLogin }) {
  const activeStaff = staff.filter((member) => member.accountStatus === 'Active')
  const [selectedStaffId, setSelectedStaffId] = useState(
    activeStaff.some((member) => member.staffId === initialStaffId)
      ? initialStaffId
      : activeStaff[0]?.staffId ?? '',
  )

  const submit = (event) => {
    event.preventDefault()
    if (selectedStaffId) {
      onLogin(selectedStaffId)
    }
  }

  return (
    <main className="login-screen">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-brand">
          <img alt="Bayotas Tailoring" src={bayotasLogo} />
          <div><strong>Bayotas</strong><span>TAILORING</span></div>
        </div>
        <div className="login-heading">
          <p>LOCAL DEMO WORKSPACE</p>
          <h1 id="login-title">Sign in</h1>
          <span>Choose the local staff identity you want to use.</span>
        </div>
        <form className="login-form" onSubmit={submit}>
          <label className="customer-field">
            <span>Local identity</span>
            <select
              onChange={(event) => setSelectedStaffId(event.target.value)}
              value={selectedStaffId}
            >
              {activeStaff.map((member) => (
                <option key={member.staffId} value={member.staffId}>
                  {member.fullName} · {member.role}
                </option>
              ))}
            </select>
          </label>
          <button
            className="customer-button customer-button--primary login-submit"
            disabled={!selectedStaffId}
            type="submit"
          >
            Continue to workspace
            <Icon name="arrowUpRight" size={16} />
          </button>
        </form>
        <div className="login-demo-note">
          <Icon name="alert" size={16} />
          <p>
            This is a local demo sign-in, not secure authentication. No password or server account is checked.
          </p>
        </div>
      </section>
      <aside className="login-showcase" aria-hidden="true">
        <div className="login-showcase-mark"><Icon name="orders" size={29} /></div>
        <p>BAYOTAS TAILORING</p>
        <h2>Every fitting, deadline, and detail in one place.</h2>
      </aside>
    </main>
  )
}

export default LoginScreen
