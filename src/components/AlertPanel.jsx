import { AlertTriangle, CheckCircle, X } from 'lucide-react'

function AlertPanel({ alerts, onClearAlerts }) {
  const getSeverityIcon = (severity) => {
    switch(severity) {
      case 'critical':
        return <AlertTriangle size={18} />
      case 'warning':
        return <AlertTriangle size={18} />
      default:
        return <CheckCircle size={18} />
    }
  }

  const formatTime = (timestamp) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('en-GB', { 
      hour: '2-digit', 
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const formatTimeSince = (timestamp) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000)
    if (seconds < 60) return `${seconds}s ago`
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    return `${hours}h ago`
  }

  return (
    <div className="alert-panel">
      <div className="alert-header">
        <div className="alert-title-section">
          <AlertTriangle size={20} />
          <h3>Anomaly Detection</h3>
        </div>
        {alerts.length > 0 && (
          <button className="clear-alerts-btn" onClick={onClearAlerts}>
            <X size={16} />
            Clear All
          </button>
        )}
      </div>

      <div className="alert-stats">
        <div className="alert-stat">
          <span className="stat-count">{alerts.length}</span>
          <span className="stat-label">Total Alerts</span>
        </div>
        <div className="alert-stat">
          <span className="stat-count">
            {alerts.filter(a => a.severity === 'critical').length}
          </span>
          <span className="stat-label">Critical</span>
        </div>
        <div className="alert-stat">
          <span className="stat-count">
            {alerts.filter(a => a.severity === 'warning').length}
          </span>
          <span className="stat-label">Warnings</span>
        </div>
      </div>

      <div className="alerts-list">
        {alerts.length === 0 ? (
          <div className="no-alerts">
            <CheckCircle size={48} strokeWidth={1.5} />
            <p>All Systems Normal</p>
            <p className="no-alerts-hint">No anomalies detected</p>
          </div>
        ) : (
          alerts.map(alert => (
            <div key={alert.id} className={`alert-item severity-${alert.severity}`}>
              <div className="alert-icon">
                {getSeverityIcon(alert.severity)}
              </div>
              <div className="alert-content">
                <div className="alert-message">{alert.message}</div>
                <div className="alert-details">
                  {alert.temperature && (
                    <span className="alert-detail">Temp: {alert.temperature.toFixed(1)}°C</span>
                  )}
                  {alert.location && (
                    <span className="alert-detail">Location: {alert.location}</span>
                  )}
                  <span className="alert-time">{formatTime(alert.timestamp)}</span>
                  <span className="alert-time-since">{formatTimeSince(alert.timestamp)}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="alert-footer">
        <div className="isolation-forest-status">
          <span className="status-indicator active"></span>
          <span>Isolation Forest: Active</span>
        </div>
        <div className="model-metrics">
          <span>Precision: ≥90%</span>
          <span>FPR: ≤5%</span>
        </div>
      </div>
    </div>
  )
}

export default AlertPanel
