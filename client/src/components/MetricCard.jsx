import Icon from './Icon.jsx'

function MetricCard({ accent, change, footnote, icon, label, trend, value }) {
  return (
    <article className={`metric-card metric-card--${accent}`}>
      <div className="metric-card-top">
        <span className="metric-icon">
          <Icon name={icon} size={19} />
        </span>
        {change && (
          <span className={`metric-change metric-change--${trend}`}>
            <Icon name={trend === 'down' ? 'arrowDown' : 'arrowUpRight'} size={13} />
            {change}
          </span>
        )}
      </div>
      <p className="metric-label">{label}</p>
      <div className="metric-value">{value}</div>
      <p className="metric-footnote">{footnote}</p>
    </article>
  )
}

export default MetricCard
