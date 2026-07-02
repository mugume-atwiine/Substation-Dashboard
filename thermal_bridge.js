const mqtt       = require('mqtt')
const fs         = require('fs')
const path       = require('path')
const http       = require('http')
const { createCanvas } = require('canvas')
const { Pool }   = require('pg')
const bcrypt     = require('bcryptjs')
const jwt        = require('jsonwebtoken')
const nodemailer = require('nodemailer')

// ── Config ────────────────────────────────────────────────
// ── FIXED: updated broker IP to 172.20.10.2 ──────────────
const BROKER     = 'mqtt://172.20.10.2'
const THRESHOLD  = 50.0
const OUT_DIR    = 'D:\\Desktop\\Dashboard design\\thermalhotspot\\frames'
const ALERT_FILE = path.join(OUT_DIR, 'alert.json')
const LATEST_PNG = path.join(OUT_DIR, 'latest.png')
const LATEST_JSON= path.join(OUT_DIR, 'latest.json')
const ANNOTATED  = path.join(OUT_DIR, 'annotated', 'latest_annotated.png')
const FRAME_W = 80, FRAME_H = 62, SCALE = 6
const HTTP_PORT  = 3001
const JWT_SECRET = 'digital_twin_makerere_2024'

// ── PostgreSQL ────────────────────────────────────────────
const pool = new Pool({
  host:     'localhost',
  port:     5432,
  database: 'digital_twin',
  user:     'postgres',
  password: 'mugume06.Atwine'
})
pool.connect()
  .then(() => console.log('✅ PostgreSQL connected'))
  .catch(e => console.error('❌ PostgreSQL:', e.message))

// ── 30-second aggregation buffer ─────────────────────────
let sensorBuffer   = []
let lastSensorData = null

// ── Linear regression (p_pri → max_temp) ─────────────────
let model   = null
let regData = []

function trainModel() {
  if (regData.length < 5) return
  const n    = regData.length
  const sumX = regData.reduce((s, d) => s + d.x, 0)
  const sumY = regData.reduce((s, d) => s + d.y, 0)
  const sumXY= regData.reduce((s, d) => s + d.x * d.y, 0)
  const sumXX= regData.reduce((s, d) => s + d.x * d.x, 0)
  const den  = n * sumXX - sumX * sumX
  if (Math.abs(den) < 1e-9) return
  const a = (n * sumXY - sumX * sumY) / den
  const b = (sumY - a * sumX) / n
  model = { a, b, n }
  console.log(`[REGRESSION] y=${a.toFixed(3)}x+${b.toFixed(2)}  n=${n}`)
}

function predictTemp(power) {
  return model ? model.a * power + model.b : null
}

// Retrain every 5 minutes from DB
setInterval(async () => {
  try {
    const r = await pool.query(
      `SELECT p_pri AS x, temperature AS y FROM sensor_readings
       WHERE p_pri > 0 AND temperature > 0
         AND recorded_at > NOW() - INTERVAL '2 hours'
       ORDER BY recorded_at DESC LIMIT 300`
    )
    regData = r.rows.map(row => ({ x: row.x, y: row.y }))
    trainModel()
  } catch (e) { console.error('[REGRESSION]', e.message) }
}, 5 * 60 * 1000)

// ── Email ─────────────────────────────────────────────────
let mailer     = null
let powerLimit = 150
let warnPct    = 0.70

async function initEmail() {
  try {
    const r = await pool.query(
      "SELECT key, value FROM settings WHERE key IN ('email_user','email_password','power_limit_w','power_warn_pct')"
    )
    const c = {}
    r.rows.forEach(row => { c[row.key] = row.value })
    powerLimit = parseFloat(c.power_limit_w  || 150)
    warnPct    = parseFloat(c.power_warn_pct || 0.70)
    if (c.email_user && c.email_password) {
      mailer = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: c.email_user, pass: c.email_password }
      })
      console.log(`[EMAIL] Ready: ${c.email_user}`)
    } else {
      console.log('[EMAIL] Not configured — set email_user and email_password in settings table')
    }
  } catch (e) { console.error('[EMAIL] Init error:', e.message) }
}

async function sendAlert(maxTemp, pPri, predicted) {
  if (!mailer) return false
  try {
    const contacts = await pool.query(
      'SELECT name, email FROM contacts WHERE is_active = TRUE'
    )
    if (!contacts.rows.length) return false
    const to   = contacts.rows.map(c => c.email).join(', ')
    const util = (pPri / powerLimit * 100).toFixed(0)
    const delta= predicted
      ? `+${(maxTemp - predicted).toFixed(1)}°C above regression trend`
      : ''
    await mailer.sendMail({
      from:    mailer.options.auth.user,
      to,
      subject: `⚠ SUBSTATION HOTSPOT — ${maxTemp.toFixed(1)}°C @ ${pPri.toFixed(0)}W`,
      text: [
        'DIGITAL TWIN SUBSTATION ALERT',
        '==============================',
        `Time:            ${new Date().toLocaleString()}`,
        `Max Temperature: ${maxTemp.toFixed(1)}°C`,
        `Primary Power:   ${pPri.toFixed(1)} W  (${util}% of ${powerLimit}W limit)`,
        delta,
        '',
        'ACTION REQUIRED: Please inspect substation equipment.',
        '',
        '-- Digital Twin Monitor, Makerere University'
      ].filter(Boolean).join('\n')
    })
    console.log(`[EMAIL] ✅ Sent to: ${to}`)
    return true
  } catch (e) {
    console.error('[EMAIL] Send error:', e.message)
    return false
  }
}

// ── Inferno colormap ──────────────────────────────────────
const INFERNO = [
  [0,0,4],[20,11,52],[58,9,99],[96,19,110],
  [133,33,107],[169,46,94],[203,65,73],[230,93,47],
  [247,131,17],[252,173,19],[246,215,70],[252,255,164]
]

function infernoColor(t) {
  t = Math.max(0, Math.min(1, t))
  const s  = t * (INFERNO.length - 1)
  const lo = Math.floor(s)
  const hi = Math.min(lo + 1, INFERNO.length - 1)
  const f  = s - lo
  return INFERNO[lo].map((v, i) => Math.round(v + f * (INFERNO[hi][i] - v)))
}

function renderToPng(data, outPath) {
  const W  = FRAME_W * SCALE
  const H  = FRAME_H * SCALE
  const cv = createCanvas(W, H)
  const cx = cv.getContext('2d')
  const range = Math.max(data.max - data.min, 0.1)
  for (let r = 0; r < FRAME_H; r++) {
    for (let c = 0; c < FRAME_W; c++) {
      const [ri, g, b] = infernoColor(
        (data.pixels[r * FRAME_W + c] - data.min) / range
      )
      cx.fillStyle = `rgb(${ri},${g},${b})`
      cx.fillRect(c * SCALE, r * SCALE, SCALE, SCALE)
    }
  }
  fs.writeFileSync(outPath, cv.toBuffer('image/png'))
}

// ── Folders ───────────────────────────────────────────────
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true })
const annDir = path.join(OUT_DIR, 'annotated')
if (!fs.existsSync(annDir)) fs.mkdirSync(annDir, { recursive: true })

// ── HTTP helpers ──────────────────────────────────────────
function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = ''
    req.on('data', c => b += c)
    req.on('end', () => {
      try { resolve(JSON.parse(b)) } catch (e) { reject(e) }
    })
  })
}

function verifyToken(req) {
  const t = (req.headers['authorization'] || '').replace('Bearer ', '')
  if (!t) return null
  try { return jwt.verify(t, JWT_SECRET) } catch (e) { return null }
}

// ── HTTP Server ───────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin',  '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Cache-Control', 'no-cache')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  // ── URL parsing (robust, no new URL()) ───────────────────
  const parts = req.url.split('?')
  const p     = parts[0]
  const qp    = new URLSearchParams(parts[1] || '')
  const GET   = req.method === 'GET'
  const POST  = req.method === 'POST'

  console.log(`[HTTP] ${req.method} ${p}`)

  const j = (data, code = 200) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }

  try {

    // ── POST /login ───────────────────────────────────────
    if (POST && p === '/login') {
      const { username, password } = await readBody(req)
      const r = await pool.query(
        'SELECT * FROM users WHERE username = $1', [username]
      )
      if (!r.rows.length) {
        return j({ success: false, message: 'Invalid credentials' })
      }
      const u2 = r.rows[0]
      if (!await bcrypt.compare(password, u2.password_hash)) {
        return j({ success: false, message: 'Invalid credentials' })
      }
      await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [u2.id])
      const token = jwt.sign(
        { id: u2.id, username: u2.username, role: u2.role },
        JWT_SECRET,
        { expiresIn: '8h' }
      )
      console.log(`[LOGIN] ${username}`)
      return j({ success: true, token, username: u2.username, role: u2.role })
    }

    // ── POST /auth ────────────────────────────────────────
    if (POST && p === '/auth') {
      const dec = verifyToken(req)
      if (!dec) return j({ valid: false, message: 'Not logged in' }, 401)
      const { password } = await readBody(req)
      const r = await pool.query(
        "SELECT value FROM settings WHERE key = 'operator_password'"
      )
      if (!r.rows.length) {
        return j({ valid: false, message: 'Operator password not configured' })
      }
      const valid = await bcrypt.compare(password, r.rows[0].value)
      console.log(`[AUTH] ${dec.username}: ${valid ? 'SUCCESS' : 'FAILED'}`)
      return j({ valid })
    }

    // ── POST /change-password ─────────────────────────────
    if (POST && p === '/change-password') {
      const dec = verifyToken(req)
      if (!dec) return j({ success: false, message: 'Not logged in' }, 401)
      const { currentPassword, newPassword, confirmPassword } = await readBody(req)
      if (newPassword !== confirmPassword) {
        return j({ success: false, message: 'Passwords do not match' })
      }
      if (newPassword.length < 6) {
        return j({ success: false, message: 'Min 6 characters' })
      }
      const r = await pool.query(
        'SELECT password_hash FROM users WHERE id = $1', [dec.id]
      )
      if (!await bcrypt.compare(currentPassword, r.rows[0].password_hash)) {
        return j({ success: false, message: 'Current password incorrect' })
      }
      await pool.query(
        'UPDATE users SET password_hash = $1 WHERE id = $2',
        [await bcrypt.hash(newPassword, 10), dec.id]
      )
      return j({ success: true, message: 'Password changed' })
    }

    // ── POST /change-operator-password ────────────────────
    if (POST && p === '/change-operator-password') {
      const dec = verifyToken(req)
      if (!dec) return j({ success: false, message: 'Not logged in' }, 401)
      const { currentPassword, newPassword, confirmPassword } = await readBody(req)
      if (newPassword !== confirmPassword) {
        return j({ success: false, message: 'Passwords do not match' })
      }
      if (newPassword.length < 6) {
        return j({ success: false, message: 'Min 6 characters' })
      }
      const r = await pool.query(
        "SELECT value FROM settings WHERE key = 'operator_password'"
      )
      if (!await bcrypt.compare(currentPassword, r.rows[0].value)) {
        return j({ success: false, message: 'Current operator password incorrect' })
      }
      await pool.query(
        "UPDATE settings SET value = $1 WHERE key = 'operator_password'",
        [await bcrypt.hash(newPassword, 10)]
      )
      return j({ success: true, message: 'Operator password changed' })
    }

    // ── GET /api/readings ─────────────────────────────────
    if (GET && p === '/api/readings') {
      const hours = parseInt(qp.get('hours') || '24')
      const limit = parseInt(qp.get('limit') || '1000')
      const r = await pool.query(
        `SELECT * FROM sensor_readings
         WHERE recorded_at > NOW() - INTERVAL '${hours} hours'
         ORDER BY recorded_at DESC LIMIT $1`,
        [limit]
      )
      return j({ readings: r.rows, total: r.rows.length })
    }

    // ── GET /api/aggregated ───────────────────────────────
    if (GET && p === '/api/aggregated') {
      const hours = parseInt(qp.get('hours') || '24')
      const limit = parseInt(qp.get('limit') || '500')
      const r = await pool.query(
        `SELECT * FROM aggregated_readings
         WHERE recorded_at > NOW() - INTERVAL '${hours} hours'
         ORDER BY recorded_at ASC LIMIT $1`,
        [limit]
      )
      return j({ data: r.rows, total: r.rows.length })
    }

    // ── GET /api/alerts ───────────────────────────────────
    if (GET && p === '/api/alerts') {
      const hours = parseInt(qp.get('hours') || '24')
      const limit = parseInt(qp.get('limit') || '200')
      const r = await pool.query(
        `SELECT * FROM thermal_alerts
         WHERE recorded_at > NOW() - INTERVAL '${hours} hours'
         ORDER BY recorded_at DESC LIMIT $1`,
        [limit]
      )
      return j({ alerts: r.rows, total: r.rows.length })
    }

    // ── GET /api/summary ──────────────────────────────────
    if (GET && p === '/api/summary') {
      const hours = parseInt(qp.get('hours') || '24')
      const r = await pool.query(`
        SELECT
          COUNT(*)::int                        AS total_readings,
          ROUND(AVG(temperature)::numeric, 1)  AS avg_temperature,
          ROUND(MAX(temperature)::numeric, 1)  AS max_temperature,
          ROUND(AVG(v_pri)::numeric, 1)        AS avg_v_pri,
          ROUND(AVG(v_sec)::numeric, 1)        AS avg_v_sec,
          ROUND(AVG(p_pri)::numeric, 1)        AS avg_p_pri,
          ROUND(AVG(p_sec)::numeric, 1)        AS avg_p_sec,
          ROUND(MAX(p_pri)::numeric, 1)        AS peak_p_pri,
          (SELECT COUNT(*)::int FROM thermal_alerts
           WHERE recorded_at > NOW() - INTERVAL '${hours} hours') AS total_alerts
        FROM sensor_readings
        WHERE recorded_at > NOW() - INTERVAL '${hours} hours'
      `)
      return j(r.rows[0])
    }

    // ── GET /api/commands ─────────────────────────────────
    if (GET && p === '/api/commands') {
      const limit = parseInt(qp.get('limit') || '50')
      const r = await pool.query(
        'SELECT * FROM command_logs ORDER BY recorded_at DESC LIMIT $1',
        [limit]
      )
      return j({ commands: r.rows })
    }

    // ── POST /api/commands ────────────────────────────────
    if (POST && p === '/api/commands') {
      const dec = verifyToken(req)
      if (!dec) return j({ success: false, message: 'Not logged in' }, 401)
      const { breakerId, action, result: res2 } = await readBody(req)
      await pool.query(
        'INSERT INTO command_logs (breaker_id, action, username, result) VALUES ($1,$2,$3,$4)',
        [breakerId, action, dec.username, res2 || 'SUCCESS']
      )
      return j({ success: true })
    }

    // ── GET /api/contacts ─────────────────────────────────
    if (GET && p === '/api/contacts') {
      const dec = verifyToken(req)
      if (!dec) return j({ success: false, message: 'Not logged in' }, 401)
      const r = await pool.query('SELECT * FROM contacts ORDER BY id')
      return j({ contacts: r.rows })
    }

    // ── POST /api/contacts ────────────────────────────────
    if (POST && p === '/api/contacts') {
      const dec = verifyToken(req)
      if (!dec) return j({ success: false, message: 'Not logged in' }, 401)
      const { name, email, role, phone } = await readBody(req)
      if (!name || !email) {
        return j({ success: false, message: 'Name and email required' })
      }
      await pool.query(
        'INSERT INTO contacts (name, email, role, phone) VALUES ($1,$2,$3,$4)',
        [name, email, role || '', phone || '']
      )
      return j({ success: true, message: 'Contact added' })
    }

    // ── GET /annotated.png ────────────────────────────────
    if (GET && p === '/annotated.png') {
      if (fs.existsSync(ANNOTATED)) {
        res.writeHead(200, { 'Content-Type': 'image/png' })
        fs.createReadStream(ANNOTATED).pipe(res)
      } else {
        res.writeHead(404)
        res.end('No annotated image yet')
      }
      return
    }

    // ── GET /alert.json ───────────────────────────────────
    if (GET && p === '/alert.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        fs.existsSync(ALERT_FILE)
          ? fs.readFileSync(ALERT_FILE, 'utf8')
          : '{}'
      )
      return
    }

    // ── 404 ───────────────────────────────────────────────
    console.log(`[HTTP] 404 — no route matched: ${p}`)
    res.writeHead(404)
    res.end('Not found')

  } catch (e) {
    console.error('[HTTP ERROR]', e.message)
    j({ success: false, message: 'Server error: ' + e.message }, 500)
  }
})

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${HTTP_PORT} already in use.`)
    console.error(`   Run: netstat -ano | findstr :${HTTP_PORT}`)
    console.error(`   Then: taskkill /PID <number> /F\n`)
    process.exit(1)
  }
})

server.listen(HTTP_PORT, () => {
  console.log(`HTTP server: http://localhost:${HTTP_PORT}`)
  initEmail()
})

// ── 30-second DB aggregation ──────────────────────────────
setInterval(async () => {
  if (!sensorBuffer.length) return
  const buf = [...sensorBuffer]
  sensorBuffer = []
  const avg  = k => buf.reduce((s, x) => s + (Number(x[k]) || 0), 0) / buf.length
  const peak = k => Math.max(...buf.map(x => Number(x[k]) || 0))
  const now  = new Date()
  const start= new Date(now - 30000)
  try {
    await pool.query(
      `INSERT INTO aggregated_readings
       (avg_v_pri, avg_i_pri, avg_p_pri, avg_v_sec, avg_i_sec, avg_p_sec,
        avg_temperature, peak_p_pri, peak_p_sec, reading_count,
        interval_start, interval_end)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        avg('v_pri'), avg('i_pri'), avg('p_pri'),
        avg('v_sec'), avg('i_sec'), avg('p_sec'),
        avg('temperature'),
        peak('p_pri'), peak('p_sec'),
        buf.length, start, now
      ]
    )
    console.log(
      `[AGG] 30s stored — ${buf.length} readings, ` +
      `avg p_pri=${avg('p_pri').toFixed(1)}W`
    )
  } catch (e) {
    console.error('[AGG]', e.message)
  }
}, 30000)

// ── MQTT ──────────────────────────────────────────────────
const client = mqtt.connect(BROKER)

client.on('connect', () => {
  console.log('================================================')
  console.log('  Thermal Bridge v2 — Digital Twin')
  console.log(`  Broker:    ${BROKER}`)
  console.log(`  Threshold: ${THRESHOLD}°C`)
  console.log(`  Output:    ${OUT_DIR}`)
  console.log('================================================\n')

  client.subscribe('substation/thermal')
  client.subscribe('substation/sensors')

  // Poll MATLAB alert.json every 200ms
  let lastAlertMtime = 0
  setInterval(() => {
    try {
      if (!fs.existsSync(ALERT_FILE)) return
      const mtime = fs.statSync(ALERT_FILE).mtimeMs
      if (mtime <= lastAlertMtime) return
      lastAlertMtime = mtime

      const data = JSON.parse(fs.readFileSync(ALERT_FILE, 'utf8'))
      const meta = {
        timestamp:  data.timestamp,
        frame:      data.frame,
        maxTemp:    data.maxTemp,
        minTemp:    data.minTemp,
        hotspots:   data.hotspots,
        hasHotspot: data.hasHotspot,
        imageUrl:   `http://localhost:${HTTP_PORT}/annotated.png`
      }
      client.publish(
        'substation/thermal/annotated',
        JSON.stringify(meta),
        { retain: true }
      )
      console.log(
        `[→ DASH] Frame ${data.frame} | ` +
        `Max=${data.maxTemp?.toFixed(1)}°C | ` +
        `Regions=${data.hotspots}`
      )

      // Check alert conditions
      if (data.hasHotspot && lastSensorData) {
        const pPri      = lastSensorData.p_pri || 0
        const predicted = predictTemp(pPri)
        const nearLimit = pPri > powerLimit * warnPct
        const aboveTrend= predicted !== null && (data.maxTemp > predicted + 10)

        pool.query(
          `INSERT INTO thermal_alerts
           (max_temp, min_temp, hotspot_count, has_hotspot,
            p_pri_at_alert, regression_predicted_temp)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [data.maxTemp, data.minTemp, data.hotspots, true, pPri, predicted]
        ).catch(e => console.error('[DB] thermal_alert:', e.message))

        if (nearLimit || aboveTrend) {
          const util = (pPri / powerLimit * 100).toFixed(0)
          let msg = `Hotspot ${data.maxTemp?.toFixed(1)}°C detected.`
          if (nearLimit)  msg += ` Power at ${util}% of ${powerLimit}W limit.`
          if (aboveTrend) msg += ` Temp ${(data.maxTemp - predicted).toFixed(1)}°C above expected.`
          msg += ' Inspection recommended.'

          client.publish(
            'substation/anomaly',
            JSON.stringify({ detected: true, severity: 'critical', message: msg })
          )
          console.log(`[⚠ ALERT] ${msg}`)

          sendAlert(data.maxTemp, pPri, predicted).then(sent => {
            if (sent) {
              pool.query(
                'UPDATE thermal_alerts SET email_sent = TRUE WHERE id = (SELECT MAX(id) FROM thermal_alerts)'
              ).catch(() => {})
            }
          })
        }
      }

    } catch (e) {
      console.error('[ALERT POLL]', e.message)
    }
  }, 200)
})

client.on('message', (topic, payload) => {
  try {
    const data = JSON.parse(payload.toString())

    // ── Thermal frame ─────────────────────────────────────
    if (topic === 'substation/thermal') {
      if (data.max <= THRESHOLD) {
        client.publish(
          'substation/thermal/annotated',
          JSON.stringify({
            hasHotspot: false,
            maxTemp:    data.max,
            minTemp:    data.min,
            hotspots:   0,
            timestamp:  new Date().toISOString()
          }),
          { retain: true }
        )
        process.stdout.write(
          `\r  Max: ${data.max.toFixed(1)}°C — below ${THRESHOLD}°C   `
        )
        return
      }
      // Above threshold — save PNG for MATLAB
      fs.writeFileSync(LATEST_JSON, JSON.stringify(data))
      renderToPng(data, LATEST_PNG)
      console.log(`\n[FRAME] Max=${data.max.toFixed(1)}°C → PNG saved for MATLAB`)
    }

    // ── Sensor data ───────────────────────────────────────
    if (topic === 'substation/sensors') {
      const reading = {
        v_pri:       parseFloat(data.v_pri)       || 0,
        i_pri:       parseFloat(data.i_pri)       || 0,
        p_pri:       parseFloat(data.p_pri)       || 0,
        v_sec:       parseFloat(data.v_sec)       || 0,
        i_sec:       parseFloat(data.i_sec)       || 0,
        p_sec:       parseFloat(data.p_sec)       || 0,
        temperature: (parseFloat(data.temperature) > 0) ? parseFloat(data.temperature) : null,
      }
      lastSensorData = reading
      sensorBuffer.push(reading)

      pool.query(
        `INSERT INTO sensor_readings
         (v_pri, i_pri, p_pri, v_sec, i_sec, p_sec, temperature)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          reading.v_pri, reading.i_pri, reading.p_pri,
          reading.v_sec, reading.i_sec, reading.p_sec,
          reading.temperature
        ]
      ).then(() => {
        process.stdout.write('\r[DB] sensor reading stored   ')
      }).catch(e => console.error('[DB] sensor_reading:', e.message))
    }

  } catch (e) {
    console.error('[MQTT msg]', e.message)
  }
})

client.on('error',  e => console.error('[MQTT]', e.message))
client.on('close',  () => console.log('\n[MQTT] Disconnected'))