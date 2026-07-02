import { Server, Clock, Wifi } from 'lucide-react'

function SystemStatus({ status, connected }) {
  const formatUptime = s => `${Math.floor(s/3600)}h ${Math.floor((s%3600)/60)}m`
  const badge = st => {
    if (st === 'online')  return 'status-good'
    if (st === 'warning') return 'status-warn'
    if (st === 'offline') return 'status-error'
    return 'status-unknown'
  }
  const stale = Math.floor((Date.now() - status.lastUpdate) / 1000) > 30

  return (
    <div className="system-status">
      <div className="status-section">
        <Clock size={18} />
        <div className="status-info">
          <span className="status-label">System Uptime</span>
          <span className="status-value">{formatUptime(status.uptime)}</span>
        </div>
      </div>

      <div className="status-divider" />

      <div className="status-section">
        <Server size={18} />
        <div className="status-info">
          <span className="status-label">ESP32 Controller</span>
          <span className={`status-badge ${badge(status.esp32Status)}`}>
            {status.esp32Status || 'Unknown'}
          </span>
        </div>
      </div>

      <div className="status-divider" />

      <div className="status-section">
        <Wifi size={18} />
        <div className="status-info">
          <span className="status-label">MQTT Broker</span>
          <span className={`status-badge ${connected ? 'status-good' : 'status-error'}`}>
            {connected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>

      {stale && (
        <>
          <div className="status-divider" />
          <span className="stale-warning">⚠ Data stale</span>
        </>
      )}
    </div>
  )
}
export default SystemStatus