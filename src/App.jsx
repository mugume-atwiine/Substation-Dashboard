import { useState, useEffect, useRef } from 'react'
import mqtt from 'mqtt'
import { Activity, Zap, Thermometer, Signal, Database, LogOut } from 'lucide-react'

import Navigation   from './components/Navigation'
import SensorCard   from './components/SensorCard'
import ThermalView  from './components/ThermalView'
import AlertPanel   from './components/AlertPanel'
import SystemStatus from './components/SystemStatus'
import PowerChart   from './components/PowerChart'
import ControlPanel from './components/ControlPanel'
import ThreeDView   from './components/ThreeDView'
import DataExport   from './components/DataExport'
import LoginScreen  from './components/LoginScreen'

// ── FIXED: added :9001 WebSocket port ────────────────────────
const MQTT_BROKER = 'ws://172.20.10.2:9001'

const MQTT_TOPICS = {
  sensors:          'substation/sensors',
  thermal:          'substation/thermal',
  thermalAnnotated: 'substation/thermal/annotated',
  anomaly:          'substation/anomaly',
  status:           'substation/status',
  breakerStatus:    'substation/relay/status',
}

function App() {
  // ── Auth ─────────────────────────────────────────────────
  const [authUser, setAuthUser] = useState(() => {
    const token    = sessionStorage.getItem('auth_token')
    const username = sessionStorage.getItem('username')
    const role     = sessionStorage.getItem('role')
    return token && username ? { token, username, role } : null
  })

  // ── Dashboard state ───────────────────────────────────────
  const [activeView,     setActiveView]     = useState('overview')
  const [connected,      setConnected]      = useState(false)
  const [thermalImage,   setThermalImage]   = useState(null)
  const [annotatedImage, setAnnotatedImage] = useState(null)
  const [alerts,         setAlerts]         = useState([])
  const [breakerStates,  setBreakerStates]  = useState({ cb1: 'open', cb2: 'open', cb3: 'open' })
  const [systemStatus,   setSystemStatus]   = useState({
    uptime: 0, lastUpdate: Date.now(), esp32Status: 'unknown'
  })
  const [sensorData, setSensorData] = useState({
    v_pri: null, i_pri: null, p_pri: null,
    v_sec: null, i_sec: null, p_sec: null,
    temperature: null
  })

  // ── 30-second aggregated data for chart ──────────────────
  const [aggregatedData, setAggregatedData] = useState([])
  const bufferRef       = useRef([])
  const lastAggTimeRef  = useRef(Date.now())

  const clientRef = useRef(null)

  function parse(val, prev) {
    if (val == null) return prev
    const n = Number(val)
    return isNaN(n) || n < 0 ? prev : n
  }

  const handleLogout = () => {
    sessionStorage.clear()
    setAuthUser(null)
    clientRef.current?.end()
  }

  const handleBreakerControl = (breakerId, action) => {
    const topic = `substation/relay/${breakerId}`
    if (!clientRef.current?.connected) return
    clientRef.current.publish(topic, action.toUpperCase())
    setBreakerStates(prev => ({
      ...prev,
      [breakerId]: action === 'close' ? 'closed'  :
                   action === 'open'  ? 'open'     :
                   action === 'trip'  ? 'tripped'  :
                   action === 'reset' ? 'closed'   : prev[breakerId]
    }))
    // Log to DB
    if (authUser?.token) {
      fetch('http://localhost:3001/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authUser.token}` },
        body: JSON.stringify({ breakerId, action, result: 'SUCCESS' })
      }).catch(() => {})
    }
  }

  // ── MQTT ──────────────────────────────────────────────────
  useEffect(() => {
    if (!authUser) return
    const c = mqtt.connect(MQTT_BROKER, { reconnectPeriod: 3000, connectTimeout: 10000 })

    c.on('connect', () => {
      setConnected(true)
      Object.values(MQTT_TOPICS).forEach(t => c.subscribe(t))
    })

    c.on('message', (topic, message) => {
      const ts = Date.now()
      try {
        const d = JSON.parse(message.toString())

        if (topic === MQTT_TOPICS.sensors) {
          setSensorData(prev => {
            const v_pri = parse(d.v_pri, prev.v_pri)
            const i_pri = parse(d.i_pri, prev.i_pri)
            const v_sec = parse(d.v_sec, prev.v_sec)
            const i_sec = parse(d.i_sec, prev.i_sec)
            const p_pri = v_pri !== null && i_pri !== null ? v_pri * i_pri : null
            const p_sec = v_sec !== null && i_sec !== null ? v_sec * i_sec : null
            return {
              ...prev, v_pri, i_pri, p_pri, v_sec, i_sec, p_sec,
              temperature: parse(d.temperature, prev.temperature)
            }
          })
          setSystemStatus(prev => ({ ...prev, lastUpdate: ts, esp32Status: 'online' }))
        }

        else if (topic === MQTT_TOPICS.thermal) {
          setThermalImage(d)
        }

        else if (topic === MQTT_TOPICS.thermalAnnotated) {
          setAnnotatedImage(d)
          if (d.hasHotspot) {
            setAlerts(prev => [{
              id: ts, severity: 'critical',
              message: `Thermal hotspot — Max ${d.maxTemp?.toFixed(1)}°C, ${d.hotspots} region(s)`,
              timestamp: ts
            }, ...prev].slice(0, 100))
          }
        }

        else if (topic === MQTT_TOPICS.anomaly) {
          if (d.detected || d.alert) {
            setAlerts(prev => [{
              id: ts, severity: d.severity || 'warning',
              message: d.message || 'Anomaly detected', timestamp: ts
            }, ...prev].slice(0, 100))
          }
        }

        else if (topic === MQTT_TOPICS.status) {
          setSystemStatus(prev => ({
            ...prev, uptime: d.uptime || prev.uptime,
            lastUpdate: ts, esp32Status: d.esp32 || prev.esp32Status
          }))
        }

        else if (topic === MQTT_TOPICS.breakerStatus) {
          setBreakerStates(prev => ({ ...prev, ...d }))
        }

      } catch (e) {}
    })

    c.on('close', () => setConnected(false))
    c.on('error', () => setConnected(false))
    clientRef.current = c
    return () => c.end()
  }, [authUser])

  // ── 30-second aggregation (display only — DB handled by bridge) ──
  useEffect(() => {
    if (sensorData.v_pri === null && sensorData.p_pri === null) return

    bufferRef.current.push({
      v_pri: sensorData.v_pri, i_pri: sensorData.i_pri, p_pri: sensorData.p_pri,
      v_sec: sensorData.v_sec, i_sec: sensorData.i_sec, p_sec: sensorData.p_sec,
      temperature: sensorData.temperature,
    })

    const now = Date.now()
    if (now - lastAggTimeRef.current >= 30000) {
      const buf = bufferRef.current.filter(r => r.p_pri !== null)
      if (buf.length > 0) {
        const avg = k => buf.reduce((s, x) => s + (Number(x[k]) || 0), 0) / buf.length
        setAggregatedData(prev => [...prev.slice(-200), {
          timestamp:   now,
          v_pri:       +avg('v_pri').toFixed(2),
          i_pri:       +avg('i_pri').toFixed(3),
          p_pri:       +avg('p_pri').toFixed(2),
          v_sec:       +avg('v_sec').toFixed(2),
          i_sec:       +avg('i_sec').toFixed(3),
          p_sec:       +avg('p_sec').toFixed(2),
          temperature: +avg('temperature').toFixed(1),
        }])
      }
      bufferRef.current  = []
      lastAggTimeRef.current = now
    }
  }, [sensorData.v_pri, sensorData.i_pri, sensorData.v_sec, sensorData.i_sec, sensorData.p_pri])

  if (!authUser) return <LoginScreen onLogin={setAuthUser} />

  const SectionLabel = ({ text, color }) => (
    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
      letterSpacing: 1, color, padding: '10px 2px 4px' }}>
      🔌 {text}
    </div>
  )

  const renderView = () => {
    switch (activeView) {

      case 'overview': return (
        <div className="overview-layout">
          <SystemStatus status={systemStatus} connected={connected} />

          <div className="overview-sides">
            <div className="overview-side">
              <SectionLabel text="Primary Side (HV)" color="#007566" />
              <div className="sensors-grid">
                <SensorCard title="Primary Voltage" value={sensorData.v_pri} unit="V" icon={<Zap />} />
                <SensorCard title="Primary Current" value={sensorData.i_pri} unit="A" icon={<Activity />} />
                <SensorCard title="Primary Power"   value={sensorData.p_pri} unit="W" icon={<Zap />} />
              </div>
            </div>
            <div className="overview-side">
              <SectionLabel text="Secondary Side (LV)" color="#D4600A" />
              <div className="sensors-grid">
                <SensorCard title="Secondary Voltage" value={sensorData.v_sec} unit="V" icon={<Zap />} />
                <SensorCard title="Secondary Current" value={sensorData.i_sec} unit="A" icon={<Activity />} />
                <SensorCard title="Secondary Power"   value={sensorData.p_sec} unit="W" icon={<Zap />} />
                <SensorCard title="Temperature" value={sensorData.temperature} unit="°C" icon={<Thermometer />} />
              </div>
            </div>
          </div>

          <div className="overview-bottom">
            <div className="overview-chart-wrap">
              <PowerChart data={aggregatedData} />
            </div>
            <div className="overview-thermal-wrap">
              <ThermalView image={thermalImage} annotatedImage={annotatedImage} />
            </div>
          </div>

          <AlertPanel alerts={alerts} />
        </div>
      )

      case 'control': return (
        <ControlPanel
          breakerStates={breakerStates}
          authToken={authUser.token}
          onBreakerControl={handleBreakerControl}
        />
      )

      case '3d': return (
        <ThreeDView sensorData={{
          voltage:     { value: sensorData.v_pri },
          current:     { value: sensorData.i_pri },
          temperature: { value: sensorData.temperature },
          power: { real: sensorData.p_pri, apparent: sensorData.p_pri, pf: 0.95 }
        }} />
      )

      case 'data': return <DataExport authToken={authUser.token} />

      default: return null
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="header-left">
            <Database size={30} color="white" />
            <div>
              <div className="header-title">Digital Twin Monitor</div>
              <div className="header-subtitle">Mini MV-LV Substation · Makerere University</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>
              👤 {authUser.username}
            </span>
            <button onClick={handleLogout} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 14px', background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.25)',
              borderRadius: 6, color: 'white', cursor: 'pointer', fontSize: 13
            }}>
              <LogOut size={14} /> Logout
            </button>
            <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
              <Signal size={16} />
              <span>{connected ? 'MQTT Connected' : 'Disconnected'}</span>
            </div>
          </div>
        </div>
      </header>

      <Navigation activeView={activeView} onViewChange={setActiveView} />

      <main className="dashboard">
        {renderView()}
      </main>
    </div>
  )
}

export default App
