import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'

const INFERNO = [
  [0,0,4],[20,11,52],[58,9,99],[96,19,110],
  [133,33,107],[169,46,94],[203,65,73],[230,93,47],
  [247,131,17],[252,173,19],[246,215,70],[252,255,164],
]

function infernoColor(t) {
  t = Math.max(0, Math.min(1, t))
  const s  = t * (INFERNO.length - 1)
  const lo = Math.floor(s)
  const hi = Math.min(lo + 1, INFERNO.length - 1)
  const f  = s - lo
  return INFERNO[lo].map((v, i) => Math.round(v + f * (INFERNO[hi][i] - v)))
}

function ThermalView({ image, annotatedImage }) {
  const canvasRef  = useRef(null)   // off-screen small canvas
  const displayRef = useRef(null)   // scaled live canvas
  const [imgSrc,  setImgSrc]  = useState(null)
  const [hasSpot, setHasSpot] = useState(false)
  const [spotMeta, setSpotMeta] = useState(null)

  // ── Handle annotated image updates from MATLAB ────────────
  useEffect(() => {
    if (!annotatedImage) return
    if (annotatedImage.hasHotspot && annotatedImage.imageUrl) {
      // Cache-bust so browser always fetches the newest PNG
      const url = annotatedImage.imageUrl.split('?')[0]
      setImgSrc(`${url}?t=${Date.now()}`)
      setHasSpot(true)
      setSpotMeta({
        maxTemp:  annotatedImage.maxTemp,
        hotspots: annotatedImage.hotspots,
        time:     annotatedImage.timestamp,
      })
    } else {
      // Temperature dropped below threshold — return to live feed
      setImgSrc(null)
      setHasSpot(false)
      setSpotMeta(null)
    }
  }, [annotatedImage])

  // ── Draw live thermal canvas (runs always, hidden when annotated shown) ──
  useEffect(() => {
    if (!image?.pixels?.length) return
    const small   = canvasRef.current
    const display = displayRef.current
    if (!small || !display) return

    const { width, height, pixels, min: tMin, max: tMax } = image
    const range = Math.max(tMax - tMin, 0.1)

    small.width  = width
    small.height = height
    const sctx = small.getContext('2d')
    const idata = sctx.createImageData(width, height)

    for (let i = 0; i < pixels.length; i++) {
      const [r, g, b] = infernoColor((pixels[i] - tMin) / range)
      idata.data[i * 4]     = r
      idata.data[i * 4 + 1] = g
      idata.data[i * 4 + 2] = b
      idata.data[i * 4 + 3] = 255
    }
    sctx.putImageData(idata, 0, 0)

    const SCALE = 6
    display.width  = width  * SCALE
    display.height = height * SCALE
    const dctx = display.getContext('2d')
    dctx.imageSmoothingEnabled = true
    dctx.imageSmoothingQuality = 'high'
    dctx.drawImage(small, 0, 0, display.width, display.height)

    // White crosshair on hottest pixel
    let hotIdx = 0
    let hotT   = pixels[0]
    for (let i = 1; i < pixels.length; i++) {
      if (pixels[i] > hotT) { hotT = pixels[i]; hotIdx = i }
    }
    const cx = (hotIdx % width) * SCALE + SCALE / 2
    const cy = Math.floor(hotIdx / width) * SCALE + SCALE / 2

    dctx.strokeStyle = 'white'
    dctx.lineWidth   = 2
    dctx.shadowColor = 'rgba(0,0,0,0.6)'
    dctx.shadowBlur  = 3
    dctx.beginPath()
    dctx.moveTo(cx - 14, cy); dctx.lineTo(cx + 14, cy)
    dctx.moveTo(cx, cy - 14); dctx.lineTo(cx, cy + 14)
    dctx.stroke()
    dctx.shadowBlur = 0

    // Temperature label
    const lbl = `${hotT.toFixed(1)}°C`
    dctx.font = 'bold 13px monospace'
    const tw  = dctx.measureText(lbl).width
    const lx  = cx + 16 + tw + 8 > display.width ? cx - tw - 20 : cx + 16
    const ly  = cy - 4
    dctx.fillStyle = 'rgba(0,0,0,0.72)'
    dctx.fillRect(lx - 4, ly - 14, tw + 8, 20)
    dctx.fillStyle = 'white'
    dctx.fillText(lbl, lx, ly)

  }, [image])

  const noData = !image?.pixels

  return (
    <div className="thermal-view">

      {/* Header */}
      <div className="thermal-header">
        <Camera size={20} />
        <h3>Thermal Imaging</h3>
        <span className="thermal-label" style={{
          color:      hasSpot ? '#F41100' : undefined,
          fontWeight: hasSpot ? 700       : undefined,
          borderColor: hasSpot ? 'rgba(244,17,0,0.5)' : undefined,
          background:  hasSpot ? 'rgba(244,17,0,0.08)' : undefined,
        }}>
          {hasSpot ? '⚠ HOTSPOT DETECTED' : 'Live Feed'}
        </span>
      </div>

      {/* Single image area */}
      <div className="thermal-container" style={{ aspectRatio: 'auto', minHeight: 300 }}>

        {noData ? (
          <div className="thermal-placeholder">
            <Camera size={48} strokeWidth={1.5} />
            <p>Waiting for thermal data...</p>
          </div>
        ) : (
          <div style={{ position: 'relative', width: '100%' }}>

            {/* ── LIVE canvas — visible when NO hotspot ── */}
            <canvas
              ref={displayRef}
              style={{
                width:        '100%',
                borderRadius: 8,
                display:      hasSpot ? 'none' : 'block',
                filter:       'blur(0.3px)',
              }}
            />

            {/* ── ANNOTATED image from MATLAB — visible when hotspot ── */}
            {hasSpot && imgSrc && (
              <div style={{ position: 'relative' }}>
                <img
                  src={imgSrc}
                  alt="MATLAB hotspot annotation"
                  style={{
                    width:        '100%',
                    display:      'block',
                    borderRadius: 8,
                  }}
                  onError={() => {
                    // If image fails to load, fall back to live canvas
                    console.warn('[ThermalView] Annotated image load failed — reverting to live')
                    setImgSrc(null)
                    setHasSpot(false)
                  }}
                />

                {/* ⚠ top-left badge */}
                <div style={{
                  position:     'absolute',
                  top:          10,
                  left:         10,
                  background:   'rgba(244,17,0,0.90)',
                  color:        'white',
                  padding:      '4px 12px',
                  borderRadius: 4,
                  fontSize:     11,
                  fontFamily:   'monospace',
                  fontWeight:   700,
                  letterSpacing: 1,
                }}>
                  ⚠ HOTSPOT
                </div>

                {/* Bottom info bar */}
                {spotMeta && (
                  <div style={{
                    position:     'absolute',
                    bottom:       10,
                    left:         10,
                    right:        10,
                    background:   'rgba(0,0,0,0.78)',
                    color:        'white',
                    padding:      '5px 12px',
                    borderRadius: 4,
                    fontSize:     11,
                    fontFamily:   'monospace',
                    display:      'flex',
                    justifyContent: 'space-between',
                  }}>
                    <span>Max: <strong style={{ color:'#F97316' }}>{spotMeta.maxTemp?.toFixed(1)}°C</strong></span>
                    <span>{spotMeta.hotspots} region{spotMeta.hotspots !== 1 ? 's' : ''} detected</span>
                    <span style={{ color:'#aaa' }}>{spotMeta.time}</span>
                  </div>
                )}
              </div>
            )}

            {/* Temperature scale — always visible */}
            <div className="thermal-overlay">
              <div className="thermal-scale">
                <div className="scale-gradient" />
                <div className="scale-labels">
                  <span>HOT</span>
                  <span>{image?.max?.toFixed(1)}°C</span>
                  <span>{image?.min != null && image?.max != null
                    ? ((image.min + image.max) / 2).toFixed(1) + '°C'
                    : '--'}</span>
                  <span>{image?.min?.toFixed(1)}°C</span>
                  <span>COLD</span>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Footer stats */}
      <div className="thermal-footer">
        {[
          ['Resolution', image ? `${image.width}×${image.height}` : '—'],
          ['Min Temp',   image?.min != null ? `${image.min.toFixed(1)}°C` : '—'],
          ['Max Temp',   image?.max != null ? `${image.max.toFixed(1)}°C` : '—'],
          ['Accuracy',   '±1.0°C'],
        ].map(([lbl, val]) => (
          <div className="thermal-stat" key={lbl}>
            <span className="stat-label">{lbl}</span>
            <span className="stat-value" style={{
              color: lbl === 'Max Temp' && image?.max > 50 ? '#F41100' : undefined
            }}>
              {val}
            </span>
          </div>
        ))}
      </div>

      {/* Off-screen small canvas for pixel rendering */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  )
}

export default ThermalView