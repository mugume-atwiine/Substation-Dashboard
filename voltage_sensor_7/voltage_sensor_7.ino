/*
  Digital Twin — Substation Sensor Node
  Board: ESP32-S3-DevKitC-1

  CALIBRATION STATUS:
  ─────────────────────────────────────────────────────────────
  VPRI: calibrated at 199V mains,      ADC_pp=892  → scale=0.6309
  VSEC: calibrated at 198V inverter,   ADC_pp=1126 → scale=0.4973
  IPRI: correction factor 9.851 (temporary — replace 10kΩ with 1kΩ)
  ISEC: correction factor 4.909 (temporary — needs filter fix)

  WIRING:
    GPIO 1 → ZMPT101B (Primary Voltage)
    GPIO 2 → ACS712   (Primary Current)
    GPIO 3 → ZMPT101B (Secondary Voltage)
    GPIO 4 → ACS712   (Secondary Current)
    GPIO 5 → Relay IN1 (CB1)
    GPIO 6 → Relay IN2 (CB2)
    GPIO 7 → Relay IN3 (CB3)
    GPIO 8 → Relay IN4 (spare)

  RELAY WIRING:
    JD-VCC → 5V (external or ESP32 5V pin)
    VCC    → 3.3V
    GND    → Common GND
    IN1-4  → GPIO 5-8
    Bulbs wired to NO (Normally Open) contacts

  MQTT:
    Publish: substation/sensors   (sensor readings)
    Subscribe: substation/relay/cb1
               substation/relay/cb2
               substation/relay/cb3
    Commands: "CLOSE" = relay ON = bulb ON
              "OPEN"  = relay OFF = bulb OFF
              "TRIP"  = relay OFF = bulb OFF
              "RESET" = relay ON  = bulb ON
*/

#include <WiFi.h>
#include <PubSubClient.h>
#include <math.h>

// ── WiFi ──────────────────────────────────────────────────────
const char* WIFI_SSID = "Mugume";
const char* WIFI_PASS = "Atwiine123";

// ── MQTT ──────────────────────────────────────────────────────
const char* MQTT_HOST       = "172.20.10.2";
const int   MQTT_PORT       = 1883;
const char* TOPIC_SENSORS   = "substation/sensors";
const char* TOPIC_CB1       = "substation/relay/cb1";
const char* TOPIC_CB2       = "substation/relay/cb2";
const char* TOPIC_CB3       = "substation/relay/cb3";
const char* TOPIC_STATUS    = "substation/relay/status";

// ── Sensor Pins ───────────────────────────────────────────────
const int VPRI_PIN = 1;
const int IPRI_PIN = 2;
const int VSEC_PIN = 3;
const int ISEC_PIN = 4;

// ── Relay Pins ────────────────────────────────────────────────
const int RELAY1_PIN = 5;   // CB1
const int RELAY2_PIN = 6;   // CB2
const int RELAY3_PIN = 7;   // CB3
const int RELAY4_PIN = 8;   // spare

// ── Relay Logic ───────────────────────────────────────────────
// Your relay board is active LOW (common for optocoupler boards)
// meaning LOW = relay ON, HIGH = relay OFF
// If your relays behave backwards, change these:
const int RELAY_ON  = LOW;
const int RELAY_OFF = HIGH;

// ── Voltage Calibration ───────────────────────────────────────
//const float VPRI_1=-4219.03f;
//const float VPRI_2=3480.70;
//float VPRI_SCALE=VPRI_1 + VPRI_2;// 0.7693f;
const float VPRI_SCALE=0.7693f;
const float VSEC_SCALE = 0.4860f;   // was 0.4973
const float TWO_SQRT2  = 2.0f * 1.41421356f;

// ── Current Calibration ───────────────────────────────────────
const float ACS_SENSITIVITY = 66.0f;
const float IPRI_CORRECTION = 9.851f;
const float ISEC_CORRECTION = 4.909f;

// ── Sampling ──────────────────────────────────────────────────
const int   N_SAMPLES = 1000;
const float ADC_MAX   = 4095.0f;
const float ADC_VREF  = 3300.0f;

// ── Timing ────────────────────────────────────────────────────
const unsigned long PUBLISH_MS = 5000;

WiFiClient   net;
PubSubClient mqtt(net);
unsigned long lastPublish = 0;

// ── Relay state tracking ──────────────────────────────────────
String cb1State = "open";
String cb2State = "open";
String cb3State = "open";

// ── Apply relay command ───────────────────────────────────────
void applyRelay(int pin, String& stateVar, String command, const char* name) {
  if (command == "CLOSE") {
    digitalWrite(pin, RELAY_ON);
    stateVar = "closed";
    Serial.printf("  %s → CLOSED (bulb ON)\n", name);
  } else if (command == "OPEN" || command == "TRIP") {
    digitalWrite(pin, RELAY_OFF);
    stateVar = (command == "TRIP") ? "tripped" : "open";
    Serial.printf("  %s → %s (bulb OFF)\n", name, command.c_str());
  } else if (command == "RESET") {
    digitalWrite(pin, RELAY_ON);
    stateVar = "closed";
    Serial.printf("  %s → RESET → CLOSED (bulb ON)\n", name);
  }

  // Publish status back to control panel
  char buf[128];
  snprintf(buf, sizeof(buf),
    "{\"cb1\":\"%s\",\"cb2\":\"%s\",\"cb3\":\"%s\"}",
    cb1State.c_str(), cb2State.c_str(), cb3State.c_str());
  mqtt.publish(TOPIC_STATUS, buf, true);  // retained so panel gets state on load
}

// ── MQTT message callback ─────────────────────────────────────
void onMessage(char* topic, byte* payload, unsigned int length) {
  String command = "";
  for (unsigned int i = 0; i < length; i++) {
    command += (char)payload[i];
  }
  command.trim();

  Serial.printf("\nMQTT ← [%s] %s\n", topic, command.c_str());

  if (String(topic) == TOPIC_CB1) {
    applyRelay(RELAY1_PIN, cb1State, command, "CB1");
  } else if (String(topic) == TOPIC_CB2) {
    applyRelay(RELAY2_PIN, cb2State, command, "CB2");
  } else if (String(topic) == TOPIC_CB3) {
    applyRelay(RELAY3_PIN, cb3State, command, "CB3");
  }
}

// ── WiFi ──────────────────────────────────────────────────────
void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("WiFi connecting");
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 40) {
    delay(500);
    Serial.print(".");
    tries++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println(" OK  IP: " + WiFi.localIP().toString());
  } else {
    Serial.println(" FAILED");
  }
}

// ── MQTT ──────────────────────────────────────────────────────
void connectMQTT() {
  int tries = 0;
  while (!mqtt.connected() && tries < 5) {
    Serial.print("MQTT...");
    if (mqtt.connect("ESP32S3-SubNode")) {
      Serial.println("OK");
      // Subscribe to all relay topics
      mqtt.subscribe(TOPIC_CB1);
      mqtt.subscribe(TOPIC_CB2);
      mqtt.subscribe(TOPIC_CB3);
      Serial.println("  Subscribed to relay topics");

      // Publish initial relay states
      char buf[128];
      snprintf(buf, sizeof(buf),
        "{\"cb1\":\"%s\",\"cb2\":\"%s\",\"cb3\":\"%s\"}",
        cb1State.c_str(), cb2State.c_str(), cb3State.c_str());
      mqtt.publish(TOPIC_STATUS, buf, true);
    } else {
      Serial.printf("FAIL rc=%d\n", mqtt.state());
      delay(3000);
      tries++;
    }
  }
}

// ── Read RMS Voltage ──────────────────────────────────────────
float readVoltage(int pin, float scale, const char* label) {
  int maxADC = 0;
  int minADC = 4095;
  for (int i = 0; i < N_SAMPLES; i++) {
    int val = analogRead(pin);
    if (val > maxADC) maxADC = val;
    if (val < minADC) minADC = val;
    delayMicroseconds(100);
  }
  int   ppADC = maxADC - minADC;
  float vrms  = (ppADC * scale) / TWO_SQRT2;
  Serial.printf("  %-6s minADC=%-5d maxADC=%-5d pp=%-5d → %.2f V\n",
                label, minADC, maxADC, ppADC, vrms);
  if (vrms < 1.0f) vrms = 0.0f;
  return vrms;
}

// ── Read RMS Current ──────────────────────────────────────────
float readCurrent(int pin, float correction, const char* label) {
  long sum = 0;
  for (int i = 0; i < N_SAMPLES; i++) {
    sum += analogRead(pin);
    delayMicroseconds(100);
  }
  float midADC = (float)sum / N_SAMPLES;

  float sumsq = 0.0f;
  for (int i = 0; i < N_SAMPLES; i++) {
    float d = (float)analogRead(pin) - midADC;
    sumsq += d * d;
    delayMicroseconds(100);
  }
  float rmsADC = sqrt(sumsq / N_SAMPLES);
  float rmsMV  = rmsADC * (ADC_VREF / ADC_MAX);
  float amps   = (rmsMV / ACS_SENSITIVITY) * correction;
  Serial.printf("  %-6s midADC=%-6.1f rmsMV=%-6.2f corr=%-5.2f → %.3f A\n",
                label, midADC, rmsMV, correction, amps);
  if (amps < 0.05f) amps = 0.0f;
  return amps;
}

// ── Setup ─────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(2000);

  // Relay pins — default OFF
  pinMode(RELAY1_PIN, OUTPUT);
  pinMode(RELAY2_PIN, OUTPUT);
  pinMode(RELAY3_PIN, OUTPUT);
  pinMode(RELAY4_PIN, OUTPUT);
  digitalWrite(RELAY1_PIN, RELAY_OFF);
  digitalWrite(RELAY2_PIN, RELAY_OFF);
  digitalWrite(RELAY3_PIN, RELAY_OFF);
  digitalWrite(RELAY4_PIN, RELAY_OFF);

  Serial.println();
  Serial.println("╔══════════════════════════════════════════╗");
  Serial.println("║   Digital Twin — Substation Sensors     ║");
  Serial.println("╚══════════════════════════════════════════╝");
  Serial.printf ("  VPRI_SCALE=%.4f  VSEC_SCALE=%.4f\n", VPRI_SCALE, VSEC_SCALE);
  Serial.printf ("  IPRI_CORR=%.3f   ISEC_CORR=%.3f\n", IPRI_CORRECTION, ISEC_CORRECTION);
  Serial.println("  Relays: GPIO 5=CB1  6=CB2  7=CB3  8=spare");
  Serial.println("  ⚠ Current corrections temporary — fix filter resistors");

  analogReadResolution(12);
  analogSetPinAttenuation(VPRI_PIN, ADC_11db);
  analogSetPinAttenuation(IPRI_PIN, ADC_11db);
  analogSetPinAttenuation(VSEC_PIN, ADC_11db);
  analogSetPinAttenuation(ISEC_PIN, ADC_11db);

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);

  connectWiFi();
  connectMQTT();

  Serial.println("\nReady — publishing every 5 seconds");
}

// ── Loop ──────────────────────────────────────────────────────
void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (!mqtt.connected()) connectMQTT();
  mqtt.loop();  // ← this is what receives relay commands

  if (millis() - lastPublish < PUBLISH_MS) return;
  lastPublish = millis();

  Serial.println();
  Serial.println("┌─── Sensor Readings ──────────────────────────┐");
  float v_pri = readVoltage(VPRI_PIN, VPRI_SCALE, "V_PRI");
  float i_pri = readCurrent(IPRI_PIN, IPRI_CORRECTION, "I_PRI");
  float v_sec = readVoltage(VSEC_PIN, VSEC_SCALE, "V_SEC");
  float i_sec = readCurrent(ISEC_PIN, ISEC_CORRECTION, "I_SEC");
  float p_pri = v_pri * i_pri;
  float p_sec = v_sec * i_sec;

  Serial.println("├─── Results ──────────────────────────────────┤");
  Serial.printf ("│  Primary:   V=%-7.2f I=%-7.3f P=%-7.2f   │\n", v_pri, i_pri, p_pri);
  Serial.printf ("│  Secondary: V=%-7.2f I=%-7.3f P=%-7.2f   │\n", v_sec, i_sec, p_sec);
  Serial.printf ("│  Relays: CB1=%-8s CB2=%-8s CB3=%-6s│\n",
                  cb1State.c_str(), cb2State.c_str(), cb3State.c_str());
  Serial.println("└──────────────────────────────────────────────┘");

  char buf[300];
  snprintf(buf, sizeof(buf),
    "{\"v_pri\":%.2f,\"i_pri\":%.3f,\"v_sec\":%.2f,\"i_sec\":%.3f,"
    "\"p_pri\":%.2f,\"p_sec\":%.2f,\"current\":-1,\"temperature\":-1}",
    v_pri, i_pri, v_sec, i_sec, p_pri, p_sec);

  if (mqtt.publish(TOPIC_SENSORS, buf)) {
    Serial.println("Published: " + String(buf));
  } else {
    Serial.println("Publish FAILED");
  }
}