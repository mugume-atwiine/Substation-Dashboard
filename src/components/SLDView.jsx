import { useState } from 'react'
import { Info } from 'lucide-react'

function SLDView({ sensorData, breakerStates }) {
  const [hoveredElement, setHoveredElement] = useState(null)

  const V = sensorData.voltage.value
  const I = sensorData.current.value
  const P = sensorData.power.real

  // Determine line energization status
  const isEnergized = V > 50
  const lineColor = isEnergized ? '#00ff88' : '#64748b'
  const lineGlow = isEnergized ? 'drop-shadow(0 0 4px #00ff88)' : 'none'

  // Breaker visual state
  const getBreakerFill = (state) => {
    if (state === 'tripped') return '#ff3366'
    if (state === 'open') return '#64748b'
    return '#00ff88'
  }

  const cb1State = breakerStates?.cb1 || 'closed'
  const cb2State = breakerStates?.cb2 || 'closed'
  const cb3State = breakerStates?.cb3 || 'closed'

  return (
    <div className="sld-view">
      <div className="sld-header">
        <div className="sld-title-section">
          <h2>Single-Line Diagram</h2>
          <p className="sld-subtitle">Live Simulation from ETAP</p>
        </div>
        <div className="sld-legend">
          <div className="legend-swatch">
            <div className="swatch-box" style={{ background: '#00ff88' }}></div>
            <span>Energized</span>
          </div>
          <div className="legend-swatch">
            <div className="swatch-box" style={{ background: '#64748b' }}></div>
            <span>De-energized</span>
          </div>
          <div className="legend-swatch">
            <div className="swatch-box" style={{ background: '#ff3366' }}></div>
            <span>Tripped</span>
          </div>
        </div>
      </div>

      <div className="sld-container">
        <svg viewBox="0 0 800 700" className="sld-svg" xmlns="http://www.w3.org/2000/svg">
          {/* Grid background */}
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(102, 178, 255, 0.05)" strokeWidth="1"/>
            </pattern>
            <marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
              <path d="M0,0 L0,6 L9,3 z" fill="#00d4ff"/>
            </marker>
          </defs>
          <rect width="800" height="700" fill="url(#grid)" />

          {/* ============ GRID SOURCE ============ */}
          <g onMouseEnter={() => setHoveredElement('source')} onMouseLeave={() => setHoveredElement(null)}>
            <circle cx="400" cy="50" r="25" fill="none" stroke="#00d4ff" strokeWidth="2.5" />
            <text x="400" y="56" textAnchor="middle" fill="#00d4ff" fontSize="14" fontWeight="700" fontFamily="JetBrains Mono">~</text>
            <text x="400" y="20" textAnchor="middle" fill="#e8edf4" fontSize="12" fontWeight="600" fontFamily="Outfit">GRID SOURCE</text>
            <text x="400" y="95" textAnchor="middle" fill="#a0aec0" fontSize="11" fontFamily="JetBrains Mono">220V / 50Hz</text>
          </g>

          {/* Line from source to main breaker */}
          <line x1="400" y1="75" x2="400" y2="130" stroke={lineColor} strokeWidth="2.5" style={{ filter: lineGlow }} />

          {/* ============ MAIN BREAKER CB1 ============ */}
          <g onMouseEnter={() => setHoveredElement('cb1')} onMouseLeave={() => setHoveredElement(null)} style={{ cursor: 'pointer' }}>
            <rect x="375" y="130" width="50" height="50" fill="rgba(10, 14, 20, 0.9)" stroke={getBreakerFill(cb1State)} strokeWidth="2.5" />
            {cb1State === 'closed' ? (
              <line x1="385" y1="155" x2="415" y2="155" stroke={getBreakerFill(cb1State)} strokeWidth="2.5" />
            ) : (
              <line x1="385" y1="165" x2="415" y2="145" stroke={getBreakerFill(cb1State)} strokeWidth="2.5" />
            )}
            <text x="440" y="150" fill="#e8edf4" fontSize="11" fontWeight="600" fontFamily="Outfit">CB1 - Main</text>
            <text x="440" y="165" fill="#a0aec0" fontSize="10" fontFamily="JetBrains Mono">32A · Type C</text>
            <text x="440" y="178" fill={getBreakerFill(cb1State)} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">{cb1State.toUpperCase()}</text>
          </g>

          {/* Line to transformer */}
          <line x1="400" y1="180" x2="400" y2="240" stroke={cb1State === 'closed' ? lineColor : '#64748b'} strokeWidth="2.5" style={{ filter: cb1State === 'closed' ? lineGlow : 'none' }} />

          {/* Voltage measurement annotation */}
          <g>
            <line x1="400" y1="210" x2="480" y2="210" stroke="#00d4ff" strokeWidth="1" strokeDasharray="3,3" />
            <rect x="480" y="200" width="90" height="22" fill="rgba(0, 212, 255, 0.1)" stroke="#00d4ff" strokeWidth="1" rx="3" />
            <text x="525" y="215" textAnchor="middle" fill="#00d4ff" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">{V.toFixed(1)}V</text>
          </g>

          {/* ============ TRANSFORMER T1 ============ */}
          <g onMouseEnter={() => setHoveredElement('transformer')} onMouseLeave={() => setHoveredElement(null)}>
            <circle cx="400" cy="260" r="20" fill="none" stroke="#ffaa00" strokeWidth="2.5" />
            <circle cx="400" cy="290" r="20" fill="none" stroke="#ffaa00" strokeWidth="2.5" />
            <text x="440" y="265" fill="#e8edf4" fontSize="11" fontWeight="600" fontFamily="Outfit">T1 Transformer</text>
            <text x="440" y="280" fill="#a0aec0" fontSize="10" fontFamily="JetBrains Mono">220/24V · 100VA</text>
            <text x="440" y="293" fill="#ffaa00" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">uk: 4%</text>
          </g>

          {/* Line from transformer to bus */}
          <line x1="400" y1="310" x2="400" y2="370" stroke={cb1State === 'closed' ? lineColor : '#64748b'} strokeWidth="2.5" style={{ filter: cb1State === 'closed' ? lineGlow : 'none' }} />

          {/* Secondary voltage annotation */}
          <g>
            <line x1="400" y1="340" x2="480" y2="340" stroke="#00d4ff" strokeWidth="1" strokeDasharray="3,3" />
            <rect x="480" y="330" width="90" height="22" fill="rgba(0, 212, 255, 0.1)" stroke="#00d4ff" strokeWidth="1" rx="3" />
            <text x="525" y="345" textAnchor="middle" fill="#00d4ff" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">{(V * 24 / 220).toFixed(1)}V</text>
          </g>

          {/* ============ BUSBAR ============ */}
          <rect x="200" y="370" width="400" height="5" fill="#00d4ff" style={{ filter: 'drop-shadow(0 0 6px #00d4ff)' }} />
          <text x="200" y="365" fill="#00d4ff" fontSize="11" fontWeight="600" fontFamily="Outfit">24V BUS</text>

          {/* ============ CB2 - BRANCH 1 ============ */}
          <line x1="280" y1="375" x2="280" y2="420" stroke={cb2State === 'closed' ? lineColor : '#64748b'} strokeWidth="2.5" style={{ filter: cb2State === 'closed' ? lineGlow : 'none' }} />
          <g onMouseEnter={() => setHoveredElement('cb2')} onMouseLeave={() => setHoveredElement(null)} style={{ cursor: 'pointer' }}>
            <rect x="255" y="420" width="50" height="50" fill="rgba(10, 14, 20, 0.9)" stroke={getBreakerFill(cb2State)} strokeWidth="2.5" />
            {cb2State === 'closed' ? (
              <line x1="265" y1="445" x2="295" y2="445" stroke={getBreakerFill(cb2State)} strokeWidth="2.5" />
            ) : (
              <line x1="265" y1="455" x2="295" y2="435" stroke={getBreakerFill(cb2State)} strokeWidth="2.5" />
            )}
            <text x="155" y="440" fill="#e8edf4" fontSize="11" fontWeight="600" fontFamily="Outfit">CB2</text>
            <text x="155" y="455" fill="#a0aec0" fontSize="10" fontFamily="JetBrains Mono">16A · Type B</text>
            <text x="155" y="468" fill={getBreakerFill(cb2State)} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">{cb2State.toUpperCase()}</text>
          </g>

          {/* ============ CB3 - BRANCH 2 ============ */}
          <line x1="520" y1="375" x2="520" y2="420" stroke={cb3State === 'closed' ? lineColor : '#64748b'} strokeWidth="2.5" style={{ filter: cb3State === 'closed' ? lineGlow : 'none' }} />
          <g onMouseEnter={() => setHoveredElement('cb3')} onMouseLeave={() => setHoveredElement(null)} style={{ cursor: 'pointer' }}>
            <rect x="495" y="420" width="50" height="50" fill="rgba(10, 14, 20, 0.9)" stroke={getBreakerFill(cb3State)} strokeWidth="2.5" />
            {cb3State === 'closed' ? (
              <line x1="505" y1="445" x2="535" y2="445" stroke={getBreakerFill(cb3State)} strokeWidth="2.5" />
            ) : (
              <line x1="505" y1="455" x2="535" y2="435" stroke={getBreakerFill(cb3State)} strokeWidth="2.5" />
            )}
            <text x="570" y="440" fill="#e8edf4" fontSize="11" fontWeight="600" fontFamily="Outfit">CB3</text>
            <text x="570" y="455" fill="#a0aec0" fontSize="10" fontFamily="JetBrains Mono">16A · Type B</text>
            <text x="570" y="468" fill={getBreakerFill(cb3State)} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">{cb3State.toUpperCase()}</text>
          </g>

          {/* Current measurement on main line */}
          <g>
            <line x1="520" y1="495" x2="620" y2="495" stroke="#ff00ff" strokeWidth="1" strokeDasharray="3,3" />
            <rect x="620" y="485" width="90" height="22" fill="rgba(255, 0, 255, 0.1)" stroke="#ff00ff" strokeWidth="1" rx="3" />
            <text x="665" y="500" textAnchor="middle" fill="#ff00ff" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">{I.toFixed(2)}A</text>
          </g>

          {/* Lines to loads */}
          <line x1="280" y1="470" x2="280" y2="530" stroke={cb2State === 'closed' ? lineColor : '#64748b'} strokeWidth="2.5" style={{ filter: cb2State === 'closed' ? lineGlow : 'none' }} />
          <line x1="520" y1="470" x2="520" y2="530" stroke={cb3State === 'closed' ? lineColor : '#64748b'} strokeWidth="2.5" style={{ filter: cb3State === 'closed' ? lineGlow : 'none' }} />

          {/* ============ LOAD 1 - RESISTIVE ============ */}
          <g onMouseEnter={() => setHoveredElement('load1')} onMouseLeave={() => setHoveredElement(null)}>
            <rect x="250" y="530" width="60" height="80" fill="rgba(10, 14, 20, 0.9)" stroke="#ffaa00" strokeWidth="2" />
            <path d="M 260 545 L 300 545 L 260 555 L 300 555 L 260 565 L 300 565 L 260 575 L 300 575 L 260 585 L 300 585 L 260 595 L 300 595"
                  fill="none" stroke="#ffaa00" strokeWidth="1.5" />
            <text x="280" y="630" textAnchor="middle" fill="#e8edf4" fontSize="11" fontWeight="600" fontFamily="Outfit">LOAD 1</text>
            <text x="280" y="645" textAnchor="middle" fill="#a0aec0" fontSize="10" fontFamily="JetBrains Mono">Resistive</text>
            <text x="280" y="658" textAnchor="middle" fill="#ffaa00" fontSize="10" fontFamily="JetBrains Mono">{(P/2).toFixed(1)}W</text>
          </g>

          {/* ============ LOAD 2 - INDUCTIVE ============ */}
          <g onMouseEnter={() => setHoveredElement('load2')} onMouseLeave={() => setHoveredElement(null)}>
            <rect x="490" y="530" width="60" height="80" fill="rgba(10, 14, 20, 0.9)" stroke="#ff00ff" strokeWidth="2" />
            <path d="M 500 550 Q 510 540 520 550 Q 530 560 540 550 M 500 570 Q 510 560 520 570 Q 530 580 540 570 M 500 590 Q 510 580 520 590 Q 530 600 540 590"
                  fill="none" stroke="#ff00ff" strokeWidth="1.5" />
            <text x="520" y="630" textAnchor="middle" fill="#e8edf4" fontSize="11" fontWeight="600" fontFamily="Outfit">LOAD 2</text>
            <text x="520" y="645" textAnchor="middle" fill="#a0aec0" fontSize="10" fontFamily="JetBrains Mono">Inductive</text>
            <text x="520" y="658" textAnchor="middle" fill="#ff00ff" fontSize="10" fontFamily="JetBrains Mono">{(P/2).toFixed(1)}W</text>
          </g>

          {/* Temperature indicator on transformer */}
          <g>
            <line x1="380" y1="275" x2="300" y2="275" stroke="#ffaa00" strokeWidth="1" strokeDasharray="3,3" />
            <rect x="210" y="265" width="90" height="22" fill="rgba(255, 170, 0, 0.1)" stroke="#ffaa00" strokeWidth="1" rx="3" />
            <text x="255" y="280" textAnchor="middle" fill="#ffaa00" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">{sensorData.temperature.value.toFixed(1)}°C</text>
          </g>
        </svg>
      </div>

      {/* Element Information Panel */}
      {hoveredElement && (
        <div className="sld-info-panel">
          <Info size={16} />
          <div>
            {hoveredElement === 'source' && (
              <>
                <strong>Grid Source</strong>
                <p>220V AC · 50Hz · Single-phase supply from utility</p>
              </>
            )}
            {hoveredElement === 'cb1' && (
              <>
                <strong>Main Circuit Breaker (CB1)</strong>
                <p>32A Type C · IEC 60898-1 · Icn 6kA · Protects primary circuit</p>
              </>
            )}
            {hoveredElement === 'transformer' && (
              <>
                <strong>Step-down Transformer T1</strong>
                <p>220V/24V · 100VA · IEC 60076 · uk=4% · Single-phase</p>
              </>
            )}
            {hoveredElement === 'cb2' && (
              <>
                <strong>Branch Breaker CB2</strong>
                <p>16A Type B · IEC 60898-1 · Icn 6kA · Resistive load protection</p>
              </>
            )}
            {hoveredElement === 'cb3' && (
              <>
                <strong>Branch Breaker CB3</strong>
                <p>16A Type B · IEC 60898-1 · Icn 6kA · Inductive load protection</p>
              </>
            )}
            {hoveredElement === 'load1' && (
              <>
                <strong>Load 1 - Resistive</strong>
                <p>Heating element · Unity power factor · Ground-truth temperature reference</p>
              </>
            )}
            {hoveredElement === 'load2' && (
              <>
                <strong>Load 2 - Inductive</strong>
                <p>Motor/coil · PF ≈ 0.85 · Thermal signature for anomaly detection</p>
              </>
            )}
          </div>
        </div>
      )}

      <div className="sld-footer">
        <div className="sld-metric">
          <span className="metric-label">Primary</span>
          <span className="metric-value">{V.toFixed(1)} V</span>
        </div>
        <div className="sld-metric">
          <span className="metric-label">Current</span>
          <span className="metric-value">{I.toFixed(2)} A</span>
        </div>
        <div className="sld-metric">
          <span className="metric-label">Power</span>
          <span className="metric-value">{P.toFixed(1)} W</span>
        </div>
        <div className="sld-metric">
          <span className="metric-label">Temp</span>
          <span className="metric-value">{sensorData.temperature.value.toFixed(1)}°C</span>
        </div>
      </div>
    </div>
  )
}

export default SLDView
