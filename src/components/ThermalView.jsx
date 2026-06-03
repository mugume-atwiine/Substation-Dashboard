// ============================================================
//  ThermalView.jsx — Enhanced Thermal Heatmap Renderer
//
//  IMAGE ENHANCEMENT TECHNIQUES USED:
//
//  1. BILINEAR INTERPOLATION (browser-native)
//     Instead of drawing each pixel as a 10×10 block (blocky),
//     we draw at the ACTUAL tiny resolution (40×31) and let the
//     browser scale it up smoothly. This creates smooth gradients
//     between neighboring pixels automatically.
//
//  2. GAUSSIAN-LIKE SMOOTHING (optional, via CSS filter)
//     A subtle blur filter softens any remaining blockiness.
//     This is similar to a Gaussian kernel convolution but done
//     natively by the browser — zero performance cost.
//
//  3. HOTSPOT CROSSHAIR with temperature label
//     Marks the hottest pixel in the frame so operators can
//     quickly identify the location of maximum temperature.
//
//  WHY THESE WORK FOR THERMAL IMAGING:
//  Thermal images have low spatial frequency — temperature changes
//  gradually across surfaces. Interpolation and smoothing exploit
//  this property to produce a visually accurate representation
//  from low-resolution sensor data.
// ============================================================

import { useEffect, useRef } from 'react'
import { Camera } from 'lucide-react'

// ── Inferno colormap ─────────────────────────────────────────
// Scientific thermal imaging colormap.
// Dark purple = cold, orange = warm, yellow/white = hot.
const INFERNO = [
  [0,   0,   4],
  [20,  11,  52],
  [58,  9,   99],
  [96,  19,  110],
  [133, 33,  107],
  [169, 46,  94],
  [203, 65,  73],
  [230, 93,  47],
  [247, 131, 17],
  [252, 173, 19],
  [246, 215, 70],
  [252, 255, 164],
]

// Map 0.0→1.0 to RGB using inferno colormap with linear interpolation
function infernoColor(t) {
  t = Math.max(0, Math.min(1, t))
  const scaled = t * (INFERNO.length - 1)
  const low    = Math.floor(scaled)
  const high   = Math.min(low + 1, INFERNO.length - 1)
  const frac   = scaled - low

  const r = Math.round(INFERNO[low][0] + frac * (INFERNO[high][0] - INFERNO[low][0]))
  const g = Math.round(INFERNO[low][1] + frac * (INFERNO[high][1] - INFERNO[low][1]))
  const b = Math.round(INFERNO[low][2] + frac * (INFERNO[high][2] - INFERNO[low][2]))

  return [r, g, b]
}

// ── Main Component ───────────────────────────────────────────
function ThermalView({ image }) {
  const canvasRef   = useRef(null)   // small canvas — actual sensor resolution
  const displayRef  = useRef(null)   // large canvas — scaled up with interpolation

  useEffect(() => {
    if (!image || !image.pixels || image.pixels.length === 0) return

    const smallCanvas  = canvasRef.current
    const displayCanvas = displayRef.current
    if (!smallCanvas || !displayCanvas) return

    const width  = image.width    // e.g. 40 or 80
    const height = image.height   // e.g. 31 or 62
    const pixels = image.pixels
    const tMin   = image.min
    const tMax   = image.max
    const tRange = tMax - tMin

    // ── Step 1: Draw at ACTUAL sensor resolution (tiny) ─────
    // This creates a small image where each pixel = one sensor reading
    smallCanvas.width  = width
    smallCanvas.height = height

    const smallCtx = smallCanvas.getContext('2d')
    const imageData = smallCtx.createImageData(width, height)

    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const temp = pixels[row * width + col]
        const normalized = tRange > 0 ? (temp - tMin) / tRange : 0
        const [r, g, b] = infernoColor(normalized)

        const idx = (row * width + col) * 4
        imageData.data[idx]     = r    // Red
        imageData.data[idx + 1] = g    // Green
        imageData.data[idx + 2] = b    // Blue
        imageData.data[idx + 3] = 255  // Alpha (fully opaque)
      }
    }

    smallCtx.putImageData(imageData, 0, 0)

    // ── Step 2: Scale up with BILINEAR INTERPOLATION ────────
    // The browser's drawImage with imageSmoothingEnabled = true
    // applies bilinear interpolation automatically.
    // This turns blocky 40×31 pixels into smooth temperature
    // gradients — much more natural for thermal imaging.
    //
    // Display canvas is 10× the sensor resolution
    const SCALE = 10
    displayCanvas.width  = width  * SCALE
    displayCanvas.height = height * SCALE

    const displayCtx = displayCanvas.getContext('2d')

    // Enable bilinear interpolation (this is the key line!)
    displayCtx.imageSmoothingEnabled = true
    displayCtx.imageSmoothingQuality = 'high'  // best quality

    // Draw the tiny canvas onto the large canvas — browser interpolates
    displayCtx.drawImage(smallCanvas, 0, 0,
                          displayCanvas.width, displayCanvas.height)

    // ── Step 3: Draw HOTSPOT CROSSHAIR on scaled canvas ─────
    // Find the hottest pixel
    let hotIndex = 0
    let hotTemp  = pixels[0]
    for (let i = 1; i < pixels.length; i++) {
      if (pixels[i] > hotTemp) {
        hotTemp  = pixels[i]
        hotIndex = i
      }
    }

    const hotRow = Math.floor(hotIndex / width)
    const hotCol = hotIndex % width
    const cx     = hotCol * SCALE + SCALE / 2
    const cy     = hotRow * SCALE + SCALE / 2

    // White crosshair
    displayCtx.strokeStyle = 'white'
    displayCtx.lineWidth   = 2
    displayCtx.shadowColor = 'rgba(0,0,0,0.5)'
    displayCtx.shadowBlur  = 3
    displayCtx.beginPath()
    displayCtx.moveTo(cx - 12, cy)
    displayCtx.lineTo(cx + 12, cy)
    displayCtx.moveTo(cx, cy - 12)
    displayCtx.lineTo(cx, cy + 12)
    displayCtx.stroke()
    displayCtx.shadowBlur = 0

    // Temperature label with background
    const label = `${hotTemp.toFixed(1)}°C`
    displayCtx.font = 'bold 14px monospace'
    const textWidth = displayCtx.measureText(label).width

    // Position label to the right of crosshair, flip left if near edge
    let labelX = cx + 14
    let labelY = cy - 6
    if (labelX + textWidth + 8 > displayCanvas.width) {
      labelX = cx - textWidth - 22
    }

    // Dark background behind text for readability
    displayCtx.fillStyle = 'rgba(0, 0, 0, 0.7)'
    displayCtx.fillRect(labelX - 4, labelY - 14, textWidth + 8, 20)
    displayCtx.roundRect

    // White text
    displayCtx.fillStyle = 'white'
    displayCtx.fillText(label, labelX, labelY)

  }, [image])

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="thermal-view">

      {/* Header */}
      <div className="thermal-header">
        <Camera size={20} />
        <h3>Thermal Imaging</h3>
        <span className="thermal-label">Hotspot Detection</span>
      </div>

      {/* Main content */}
      <div className="thermal-container">
        {image && image.pixels ? (

          <div className="thermal-image-wrapper">

            {/* Hidden tiny canvas — actual sensor resolution */}
            <canvas
              ref={canvasRef}
              style={{ display: 'none' }}
            />

            {/* Visible scaled-up canvas with smooth interpolation */}
            <canvas
              ref={displayRef}
              style={{
                width:        '100%',
                borderRadius: '8px',
                display:      'block',
                // ── CSS Gaussian blur for extra smoothing ─────────
                // This applies a subtle blur on top of the bilinear
                // interpolation. Remove or reduce if you want sharper
                // pixels. Increase for smoother look.
                // 1px = subtle smoothing, 2px = moderate, 3px = very smooth
                filter:       'blur(1px)',
              }}
            />

            {/* Temperature scale legend */}
            <div className="thermal-overlay">
              <div className="thermal-scale">
                <div className="scale-gradient"></div>
                <div className="scale-labels">
                  <span>HOT</span>
                  <span>{image.max != null ? image.max.toFixed(1) + '°C' : '--'}</span>
                  <span>{image.min != null && image.max != null
                    ? ((image.min + image.max) / 2).toFixed(1) + '°C'
                    : '--'}</span>
                  <span>{image.min != null ? image.min.toFixed(1) + '°C' : '--'}</span>
                  <span>COLD</span>
                </div>
              </div>
            </div>
          </div>

        ) : (

          <div className="thermal-placeholder">
            <Camera size={48} strokeWidth={1.5} />
            <p>Waiting for thermal data...</p>
            <p className="thermal-hint">Camera feed will appear here</p>
          </div>

        )}
      </div>

      {/* Footer stats */}
      <div className="thermal-footer">
        <div className="thermal-stat">
          <span className="stat-label">Resolution</span>
          <span className="stat-value">
            {image ? `${image.width}×${image.height}` : '—'}
          </span>
        </div>
        <div className="thermal-stat">
          <span className="stat-label">Min Temp</span>
          <span className="stat-value">
            {image && image.min != null ? `${image.min.toFixed(1)}°C` : '—'}
          </span>
        </div>
        <div className="thermal-stat">
          <span className="stat-label">Max Temp</span>
          <span className="stat-value" style={{
            color: image && image.max > 50 ? '#F41100' : 'inherit',
            fontWeight: image && image.max > 50 ? '700' : 'inherit'
          }}>
            {image && image.max != null ? `${image.max.toFixed(1)}°C` : '—'}
          </span>
        </div>
        <div className="thermal-stat">
          <span className="stat-label">Accuracy</span>
          <span className="stat-value">±1.0°C</span>
        </div>
      </div>

    </div>
  )
}

export default ThermalView
