import { useRef, useState, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Grid, Text, Html } from '@react-three/drei'
import { Thermometer, Maximize2, RotateCw, Eye } from 'lucide-react'

// Color interpolation for thermal mapping
function getThermalColor(temp) {
  // 25°C = blue, 45°C = green, 70°C = yellow, 85°C = red
  if (temp < 30) return '#0066ff'
  if (temp < 45) return '#00d4ff'
  if (temp < 55) return '#00ff88'
  if (temp < 65) return '#ffff00'
  if (temp < 75) return '#ffaa00'
  if (temp < 85) return '#ff6600'
  return '#ff0033'
}

// Transformer component with thermal glow
function Transformer({ temperature, position }) {
  const meshRef = useRef()
  const color = getThermalColor(temperature)
  const glowIntensity = Math.max(0.2, (temperature - 25) / 60)

  useFrame((state) => {
    if (meshRef.current && temperature > 70) {
      meshRef.current.material.emissiveIntensity = 0.5 + Math.sin(state.clock.elapsedTime * 3) * 0.2
    }
  })

  return (
    <group position={position}>
      {/* Transformer body */}
      <mesh ref={meshRef} castShadow receiveShadow>
        <boxGeometry args={[1.5, 1.8, 1.2]} />
        <meshStandardMaterial 
          color={color} 
          emissive={color}
          emissiveIntensity={glowIntensity}
          metalness={0.7}
          roughness={0.3}
        />
      </mesh>
      {/* Cooling fins */}
      {[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => (
        <mesh key={i} position={[x, 0, 0.65]}>
          <boxGeometry args={[0.15, 1.6, 0.1]} />
          <meshStandardMaterial color="#666" metalness={0.8} roughness={0.2} />
        </mesh>
      ))}
      {/* HV bushings */}
      <mesh position={[-0.4, 1.1, 0]}>
        <cylinderGeometry args={[0.12, 0.18, 0.4, 16]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      <mesh position={[0.4, 1.1, 0]}>
        <cylinderGeometry args={[0.12, 0.18, 0.4, 16]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      {/* LV bushings */}
      <mesh position={[-0.4, -1.1, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.3, 16]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      <mesh position={[0.4, -1.1, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.3, 16]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      {/* Label */}
      <Html position={[0, 1.5, 0]} center distanceFactor={8}>
        <div className="three-label">
          <strong>T1 Transformer</strong>
          <div className="three-label-temp" style={{ color }}>{temperature.toFixed(1)}°C</div>
        </div>
      </Html>
    </group>
  )
}

// Circuit breaker component
function CircuitBreaker({ position, label, state, temperature }) {
  const color = state === 'tripped' ? '#ff3366' : state === 'open' ? '#64748b' : '#00ff88'
  const thermalColor = getThermalColor(temperature)

  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.8, 0.4]} />
        <meshStandardMaterial 
          color={thermalColor}
          emissive={thermalColor}
          emissiveIntensity={Math.max(0.15, (temperature - 25) / 80)}
          metalness={0.5}
          roughness={0.4}
        />
      </mesh>
      {/* Status indicator LED */}
      <mesh position={[0, 0.3, 0.21]}>
        <sphereGeometry args={[0.05, 16, 16]} />
        <meshStandardMaterial 
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
        />
      </mesh>
      {/* Toggle switch */}
      <mesh position={[0, 0, 0.21]} rotation={[0, 0, state === 'open' || state === 'tripped' ? Math.PI / 4 : 0]}>
        <boxGeometry args={[0.08, 0.25, 0.05]} />
        <meshStandardMaterial color="#ccc" metalness={0.9} roughness={0.1} />
      </mesh>
      <Html position={[0, 0.6, 0]} center distanceFactor={8}>
        <div className="three-label">
          <strong>{label}</strong>
          <div style={{ color }}>{state.toUpperCase()}</div>
          <div className="three-label-temp" style={{ color: thermalColor }}>{temperature.toFixed(1)}°C</div>
        </div>
      </Html>
    </group>
  )
}

// Busbar component
function Busbar({ position, length }) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[length, 0.1, 0.1]} />
        <meshStandardMaterial 
          color="#00d4ff"
          emissive="#00d4ff"
          emissiveIntensity={0.4}
          metalness={0.9}
          roughness={0.1}
        />
      </mesh>
    </group>
  )
}

// Load component
function Load({ position, label, temperature, type }) {
  const color = getThermalColor(temperature)
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.8, 16]} />
        <meshStandardMaterial 
          color={color}
          emissive={color}
          emissiveIntensity={Math.max(0.1, (temperature - 25) / 70)}
          metalness={0.4}
          roughness={0.6}
        />
      </mesh>
      <Html position={[0, 0.7, 0]} center distanceFactor={8}>
        <div className="three-label">
          <strong>{label}</strong>
          <div>{type}</div>
          <div className="three-label-temp" style={{ color }}>{temperature.toFixed(1)}°C</div>
        </div>
      </Html>
    </group>
  )
}

// Enclosure/cabinet
function Enclosure() {
  return (
    <group position={[0, 0, 0]}>
      {/* Floor */}
      <mesh position={[0, -1.5, 0]} receiveShadow>
        <boxGeometry args={[6, 0.1, 4]} />
        <meshStandardMaterial color="#1a2030" metalness={0.3} roughness={0.7} />
      </mesh>
      {/* Back wall */}
      <mesh position={[0, 0.5, -2]} receiveShadow>
        <boxGeometry args={[6, 4, 0.1]} />
        <meshStandardMaterial color="#12171f" metalness={0.2} roughness={0.8} transparent opacity={0.4} />
      </mesh>
    </group>
  )
}

// Connecting wires
function Wire({ start, end, energized }) {
  const points = [
    [start[0], start[1], start[2]],
    [end[0], end[1], end[2]]
  ]
  const color = energized ? '#00ff88' : '#64748b'

  return (
    <line>
      <bufferGeometry attach="geometry">
        <bufferAttribute
          attach="attributes-position"
          array={new Float32Array(points.flat())}
          count={points.length}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial attach="material" color={color} linewidth={2} />
    </line>
  )
}

// Main 3D Scene
function Scene({ sensorData, breakerStates }) {
  const T = sensorData.temperature.value
  const energized = sensorData.voltage.value > 50

  // Simulate different temperatures for different components
  const transformerTemp = T + 2
  const cb1Temp = T - 5
  const cb2Temp = T - 3
  const cb3Temp = T - 1
  const load1Temp = T + 3
  const load2Temp = T + 8

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 10, 5]} intensity={1} castShadow />
      <pointLight position={[-5, 5, 5]} intensity={0.5} color="#00d4ff" />
      <pointLight position={[5, 5, -5]} intensity={0.3} color="#ff00ff" />

      <Enclosure />

      {/* Transformer - center back */}
      <Transformer temperature={transformerTemp} position={[0, 0.3, -1]} />

      {/* Main breaker CB1 - left side */}
      <CircuitBreaker 
        position={[-2, 0.2, -1]} 
        label="CB1 (32A)" 
        state={breakerStates?.cb1 || 'closed'}
        temperature={cb1Temp}
      />

      {/* Busbar */}
      <Busbar position={[0, 0.3, 0.5]} length={4} />

      {/* Branch breakers */}
      <CircuitBreaker 
        position={[-1.5, 0.2, 0.5]} 
        label="CB2 (16A)" 
        state={breakerStates?.cb2 || 'closed'}
        temperature={cb2Temp}
      />
      <CircuitBreaker 
        position={[1.5, 0.2, 0.5]} 
        label="CB3 (16A)" 
        state={breakerStates?.cb3 || 'closed'}
        temperature={cb3Temp}
      />

      {/* Loads */}
      <Load position={[-1.5, 0, 1.5]} label="Load 1" type="Resistive" temperature={load1Temp} />
      <Load position={[1.5, 0, 1.5]} label="Load 2" type="Inductive" temperature={load2Temp} />

      {/* Grid floor */}
      <Grid
        position={[0, -1.44, 0]}
        args={[20, 20]}
        cellColor="#1a2030"
        sectionColor="#00d4ff"
        sectionThickness={1}
        fadeDistance={15}
        fadeStrength={1}
      />

      <OrbitControls 
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={3}
        maxDistance={15}
        target={[0, 0, 0]}
      />
    </>
  )
}

function ThreeDView({ sensorData, breakerStates }) {
  const [viewMode, setViewMode] = useState('thermal')
  const [fullscreen, setFullscreen] = useState(false)

  return (
    <div className={`three-d-view ${fullscreen ? 'fullscreen' : ''}`}>
      <div className="three-d-header">
        <div>
          <h2>3D Digital Twin</h2>
          <p className="three-d-subtitle">Real-time thermal mapping · Drag to rotate · Scroll to zoom</p>
        </div>
        <div className="three-d-controls">
          <button 
            className={`three-ctrl-btn ${viewMode === 'thermal' ? 'active' : ''}`}
            onClick={() => setViewMode('thermal')}
          >
            <Thermometer size={16} /> Thermal
          </button>
          <button 
            className={`three-ctrl-btn ${viewMode === 'normal' ? 'active' : ''}`}
            onClick={() => setViewMode('normal')}
          >
            <Eye size={16} /> Normal
          </button>
          <button 
            className="three-ctrl-btn"
            onClick={() => setFullscreen(!fullscreen)}
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </div>

      <div className="three-d-canvas-container">
        <Canvas
          shadows
          camera={{ position: [6, 4, 6], fov: 50 }}
          style={{ background: 'linear-gradient(180deg, #0a0e14 0%, #12171f 100%)' }}
        >
          <Suspense fallback={null}>
            <Scene sensorData={sensorData} breakerStates={breakerStates} />
          </Suspense>
        </Canvas>

        {/* Thermal scale overlay */}
        <div className="three-thermal-scale">
          <div className="scale-title">Temperature</div>
          <div className="scale-bar">
            <div className="scale-gradient-3d"></div>
            <div className="scale-labels-3d">
              <span>85°C+</span>
              <span>70°C</span>
              <span>55°C</span>
              <span>45°C</span>
              <span>30°C</span>
              <span>25°C</span>
            </div>
          </div>
        </div>

        {/* Component info overlay */}
        <div className="three-info-overlay">
          <div className="info-title">Component Temperatures</div>
          <div className="info-grid">
            <div className="info-row">
              <span>Transformer T1</span>
              <span style={{ color: getThermalColor(sensorData.temperature.value + 2) }}>
                {(sensorData.temperature.value + 2).toFixed(1)}°C
              </span>
            </div>
            <div className="info-row">
              <span>Breaker CB1</span>
              <span style={{ color: getThermalColor(sensorData.temperature.value - 5) }}>
                {(sensorData.temperature.value - 5).toFixed(1)}°C
              </span>
            </div>
            <div className="info-row">
              <span>Load 2 (Inductive)</span>
              <span style={{ color: getThermalColor(sensorData.temperature.value + 8) }}>
                {(sensorData.temperature.value + 8).toFixed(1)}°C
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="three-d-footer">
        <p>Thermal digital twin synchronized with physical substation · Update rate: 2Hz</p>
      </div>
    </div>
  )
}

export default ThreeDView
