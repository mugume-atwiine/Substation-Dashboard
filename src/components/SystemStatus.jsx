import { Server, Clock, Wifi } from 'lucide-react'

function SystemStatus({ status, connected }) {
  const formatUptime = (seconds) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    return `${hours}h ${minutes}m`
  }

  const getStatusColor = (deviceStatus) => {
    switch(deviceStatus) {
      case 'online': return 'status-good'
      case 'warning': return 'status-warn'
      case 'offline': return 'status-error'
      default: return 'status-unknown'
    }
  }

  const timeSinceUpdate = Math.floor((Date.now() - status.lastUpdate) / 1000)
  const isStale = timeSinceUpdate > 30 // Data older than 30s is stale

  return (
    <div className="system-status">
      <div className="status-section">
        <Clock size={18} />
        <div className="status-info">
          <span className="status-label">System Uptime</span>
          <span className="status-value">{formatUptime(status.uptime)}</span>
        </div>
      </div>

      <div className="status-divider"></div>

      <div className="status-section">
        <Server size={18} />
        <div className="status-info">
          <span className="status-label">ESP32 Controller</span>
          <span className={`status-badge ${getStatusColor(status.esp32Status)}`}>
            {status.esp32Status || 'Unknown'}
          </span>
        </div>
      </div>

      <div className="status-divider"></div>

      <div className="status-section">
        <Server size={18} />
        <div className="status-info">
          <span className="status-label">RPi4 Gateway</span>
          <span className={`status-badge ${getStatusColor(status.rpi4Status)}`}>
            {status.rpi4Status || 'Unknown'}
          </span>
        </div>
      </div>

      <div className="status-divider"></div>

      <div className="status-section">
        <Wifi size={18} />
        <div className="status-info">
          <span className="status-label">MQTT Broker</span>
          <span className={`status-badge ${connected ? 'status-good' : 'status-error'}`}>
            {connected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>

      {isStale && (
        <>
          <div className="status-divider"></div>
          <div className="status-section status-warning">
            <span className="stale-warning">⚠ Data stale ({timeSinceUpdate}s)</span>
          </div>
        </>
      )}
    </div>
  )
}

export default SystemStatus
