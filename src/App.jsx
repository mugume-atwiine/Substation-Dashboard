// ============================================================
//  App.jsx — Digital Twin Dashboard
//  Fixes:
//  1. SLD view — now passes breakerStates correctly
//  2. 3D view  — now passes full sensorData in correct format
//  3. Sensor cards show primary and secondary sides
// ============================================================

import { useState, useEffect, useRef } from 'react'
import mqtt from 'mqtt'
import { Activity, Zap, Thermometer, Signal, Database } from 'lucide-react'

import Navigation   from './components/Navigation'
import SensorCard   from './components/SensorCard'
import ThermalView  from './components/ThermalView'
import AlertPanel   from './components/AlertPanel'
import SystemStatus from './components/SystemStatus'
import PowerChart   from './components/PowerChart'
import SLDView      from './components/SLDView'
import ControlPanel from './components/ControlPanel'
import ThreeDView   from './components/ThreeDView'
import DataExport   from './components/DataExport'

function App() {

  // 🔥 Change this to your laptop IP (run ipconfig to check)
  const MQTT_BROKER = 'ws://192.168.1.3:9001'

  const MQTT_TOPICS = {
    sensors:      'substation/sensors',
    thermal:      'substation/thermal',
    anomaly:      'substation/anomaly',
    status:       'substation/status',
    breakerStatus:'substation/breaker/status',
    tapStatus:    'substation/tap/status'
  }

  // ── State ──────────────────────────────────────────────────
  const [activeView, setActiveView] = useState('overview')
  const [connected,  setConnected]  = useState(false)

  const [sensorData, setSensorData] = useState({
    // Primary side
    v_pri: null,
    i_pri: null,
    p_pri: null,
    // Secondary side
    v_sec: null,
    i_sec: null,
    p_sec: null,
    // Legacy single fields (used by ThreeDView and PowerChart)
    voltage:     null,
    current:     null,
    temperature: null,
    power:       { real: null, apparent: null, pf: null }
  })

  const [thermalImage,  setThermalImage]  = useState(null)
  const [alerts,        setAlerts]        = useState([])
  const [systemStatus,  setSystemStatus]  = useState({
    uptime:      0,
    lastUpdate:  Date.now(),
    esp32Status: 'unknown',
    rpi4Status:  'unknown'
  })
  const [historicalData, setHistoricalData] = useState([])
  const [breakerStates,  setBreakerStates]  = useState({
    cb1: 'closed',
    cb2: 'closed',
    cb3: 'closed'
  })
  const [tapPosition, setTapPosition] = useState(3)

  const clientRef   = useRef(null)
  const MAX_HISTORY = 500

  // ── Helper: safe value parse ───────────────────────────────
  function parse(val, prev) {
    if (val === undefined || val === null) return prev
    const n = Number(val)
    if (isNaN(n)) return prev
    if (n < 0)    return null   // -1 sentinel → show "---"
    return n
  }

  // ── MQTT ───────────────────────────────────────────────────
  useEffect(() => {
    const client = mqtt.connect(MQTT_BROKER, {
      reconnectPeriod: 3000,
      connectTimeout:  10000
    })

    client.on('connect', () => {
      setConnected(true)
      Object.values(MQTT_TOPICS).forEach(t => client.subscribe(t))
      console.log('✅ MQTT connected')
    })

    client.on('message', (topic, message) => {
      const ts      = Date.now()
      const payload = message.toString()

      try {
        const d = JSON.parse(payload)

        if (topic === MQTT_TOPICS.sensors) {
          setSensorData(prev => {
            const v_pri = parse(d.v_pri, prev.v_pri)
            const i_pri = parse(d.i_pri, prev.i_pri)
            const v_sec = parse(d.v_sec, prev.v_sec)
            const i_sec = parse(d.i_sec, prev.i_sec)
            const temp  = parse(d.temperature, prev.temperature)

            // Calculate power where possible
            const p_pri = (v_pri !== null && i_pri !== null) ? v_pri * i_pri : null
            const p_sec = (v_sec !== null && i_sec !== null) ? v_sec * i_sec : null

            return {
              ...prev,
              v_pri, i_pri, p_pri,
              v_sec, i_sec, p_sec,
              temperature: temp,
              // Keep legacy single-field format for ThreeDView / PowerChart
              voltage: v_pri,
              current: i_pri,
              power: {
                real:     p_pri,
                apparent: p_pri,
                pf:       p_pri && p_pri > 0 ? 0.95 : null
              }
            }
          })

          setSystemStatus(prev => ({
            ...prev,
            lastUpdate:  ts,
            esp32Status: 'online'
          }))
        }

        else if (topic === MQTT_TOPICS.thermal) {
          setThermalImage(d)
        }

        else if (topic === MQTT_TOPICS.anomaly) {
          if (d.detected || d.alert) {
            setAlerts(prev => [{
              id:       ts,
              severity: d.severity || 'warning',
              message:  d.message  || 'Anomaly detected',
              timestamp: ts
            }, ...prev].slice(0, 100))
          }
        }

        else if (topic === MQTT_TOPICS.status) {
          setSystemStatus(prev => ({
            ...prev,
            uptime:      d.uptime || prev.uptime,
            lastUpdate:  ts,
            esp32Status: d.esp32  || prev.esp32Status,
            rpi4Status:  d.rpi4   || 'online'
          }))
        }

        else if (topic === MQTT_TOPICS.breakerStatus) {
          setBreakerStates(prev => ({ ...prev, ...d }))
        }

        else if (topic === MQTT_TOPICS.tapStatus) {
          if (d.position !== undefined) setTapPosition(d.position)
        }

      } catch (e) {
        console.error('MQTT parse error:', e)
      }
    })

    client.on('close', () => setConnected(false))
    client.on('error', () => setConnected(false))

    clientRef.current = client
    return () => client.end()
  }, [])

  // ── Historical Data ────────────────────────────────────────
  useEffect(() => {
    if (sensorData.v_pri === null && sensorData.v_sec === null) return

    setHistoricalData(prev => [...prev, {
      timestamp:   Date.now(),
      voltage:     sensorData.v_pri,
      current:     sensorData.i_pri,
      power:       sensorData.p_pri,
      v_sec:       sensorData.v_sec,
      i_sec:       sensorData.i_sec,
      p_sec:       sensorData.p_sec,
      temperature: sensorData.temperature,
    }].slice(-MAX_HISTORY))

  }, [sensorData.v_pri, sensorData.i_pri, sensorData.v_sec, sensorData.i_sec])

  // ── Section Label ──────────────────────────────────────────
  const SectionLabel = ({ text, color }) => (
    <div style={{
      fontSize:      '12px',
      fontWeight:    '700',
      textTransform: 'uppercase',
      letterSpacing: '1px',
      color,
      padding:       '12px 4px 4px'
    }}>
      🔌 {text}
    </div>
  )

  // ── Views ─────────────────────────────────────────────────
  const renderView = () => {
    switch (activeView) {

      case 'overview':
        return (
          <>
            <SystemStatus status={systemStatus} connected={connected} />

            <SectionLabel text="Primary Side (HV)" color="#007566" />
            <div className="sensors-grid">
              <SensorCard title="Primary Voltage" value={sensorData.v_pri} unit="V" icon={<Zap />} />
              <SensorCard title="Primary Current" value={sensorData.i_pri} unit="A" icon={<Activity />} />
              <SensorCard title="Primary Power"   value={sensorData.p_pri} unit="W" icon={<Zap />} />
            </div>

            <SectionLabel text="Secondary Side (LV)" color="#D4600A" />
            <div className="sensors-grid">
              <SensorCard title="Secondary Voltage" value={sensorData.v_sec} unit="V" icon={<Zap />} />
              <SensorCard title="Secondary Current" value={sensorData.i_sec} unit="A" icon={<Activity />} />
              <SensorCard title="Secondary Power"   value={sensorData.p_sec} unit="W" icon={<Zap />} />
              <SensorCard title="Temperature"       value={sensorData.temperature} unit="°C" icon={<Thermometer />} />
            </div>

            <PowerChart data={historicalData} />
            <AlertPanel alerts={alerts} />
            <ThermalView image={thermalImage} />
          </>
        )

      case 'sld':
        // FIX: pass breakerStates AND tapPosition
        return (
          <SLDView
            breakerStates={breakerStates}
            tapPosition={tapPosition}
            sensorData={{
              v_pri: sensorData.v_pri,
              i_pri: sensorData.i_pri,
              v_sec: sensorData.v_sec,
              i_sec: sensorData.i_sec,
            }}
          />
        )

      case 'control':
        return (
          <ControlPanel
            breakerStates={breakerStates}
            tapPosition={tapPosition}
          />
        )

      case '3d':
        // FIX: pass sensorData in the format ThreeDView expects
        // ThreeDView uses: sensorData.voltage, sensorData.current,
        // sensorData.temperature, sensorData.power.real
        return (
          <ThreeDView
            sensorData={{
              voltage:     { value: sensorData.v_pri },
              current:     { value: sensorData.i_pri },
              temperature: { value: sensorData.temperature },
              power: {
                real:     sensorData.p_pri,
                apparent: sensorData.p_pri,
                pf:       0.95
              }
            }}
          />
        )

      case 'data':
        return <DataExport data={historicalData} />

      default:
        return null
    }
  }

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="header-left">
            <Database size={32} />
            <div>
              <h1>Digital Twin Monitor</h1>
              <p>Mini MV-LV Substation</p>
            </div>
          </div>
          <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
            <Signal size={18} />
            <span>{connected ? 'MQTT Connected' : 'Disconnected'}</span>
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
