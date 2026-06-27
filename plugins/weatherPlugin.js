/**
 * Weather Plugin — Sample Plugin for JS-OS
 *
 * CONCEPTS COVERED:
 *  - Plugin base class extension (Prototype Inheritance)
 *  - Lifecycle hooks: onInstall, onEnable, onDisable
 *  - Async/Await (fetch API)
 *  - EventBus integration
 *  - CommandPalette registration
 *
 * HOW IT WORKS:
 *  This plugin demonstrates how the PluginManager system works.
 *  It registers a "Weather" command in the CommandPalette and
 *  shows a notification toast with weather data when triggered.
 *
 *  To activate, call: workspace.install(new WeatherPlugin())
 *  from the browser console, or add it to boot.js.
 */

class WeatherPlugin extends Plugin {

  constructor() {
    super('Weather', '1.0.0');
    this._city       = 'London';
    this._unsubscribe = null; // store EventBus unsubscribe fn
  }

  // ─── Lifecycle Hooks ─────────────────────────────────────────────────

  onInstall() {
    console.log('[WeatherPlugin] Installed.');
  }

  onEnable() {
    // Register command in CommandPalette so user can invoke it with Ctrl+P
    CommandPalette.register({
      name:     'Show Weather',
      icon:     '🌤️',
      desc:     `Fetch current weather for ${this._city}`,
      keywords: ['weather', 'forecast', 'temperature', 'climate'],
      action:   () => this.fetchAndShow()
    });

    // Listen for custom 'weather:check' events from other modules
    this._unsubscribe = EventBus.on('weather:check', (city) => {
      if (city) this._city = city;
      this.fetchAndShow();
    });

    console.log('[WeatherPlugin] Enabled — "Show Weather" command registered.');
  }

  onDisable() {
    // Clean up EventBus listener (closure-returned unsubscribe fn)
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
    console.log('[WeatherPlugin] Disabled.');
  }

  onUninstall() {
    console.log('[WeatherPlugin] Uninstalled.');
  }

  // ─── Core Feature ─────────────────────────────────────────────────────

  /**
   * Fetch weather from Open-Meteo (free, no API key needed)
   * and show it as a notification toast.
   *
   * Demonstrates: async/await + fetch API + error handling
   */
  async fetchAndShow() {
    NotificationCenter.info(`Fetching weather for ${this._city}…`, 'Weather');

    try {
      // Step 1: Geocode city name → coordinates (Open-Meteo geocoding API)
      const geoRes  = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(this._city)}&count=1&language=en&format=json`
      );
      const geoData = await geoRes.json();

      if (!geoData.results || geoData.results.length === 0) {
        NotificationCenter.error(`City not found: "${this._city}"`, 'Weather');
        return;
      }

      const { latitude, longitude, name, country } = geoData.results[0];

      // Step 2: Fetch current weather using coordinates
      const wxRes  = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
        `&current_weather=true&hourly=relativehumidity_2m&timezone=auto`
      );
      const wxData = await wxRes.json();
      const wx     = wxData.current_weather;

      const description = _wmoDescription(wx.weathercode);
      const wind        = wx.windspeed;
      const temp        = wx.temperature;

      NotificationCenter.success(
        `${description} · ${temp}°C · 💨 ${wind} km/h`,
        `🌤️ ${name}, ${country}`
      );

      // Also broadcast for any module that wants the data
      EventBus.emit('weather:data', { name, country, temp, wind, description });

    } catch (err) {
      NotificationCenter.error(`Weather fetch failed: ${err.message}`, 'Weather');
    }
  }

  /**
   * Change the city and immediately fetch
   * @param {string} city
   */
  setCity(city) {
    this._city = city;
    this.fetchAndShow();
  }
}

/**
 * WMO Weather Code → human-readable description
 * Reference: https://open-meteo.com/en/docs#weathervariables
 * @param {number} code
 * @returns {string}
 */
function _wmoDescription(code) {
  const map = {
    0:  '☀️ Clear sky',
    1:  '🌤️ Mainly clear', 2: '⛅ Partly cloudy', 3: '☁️ Overcast',
    45: '🌫️ Fog',          48: '🌫️ Icy fog',
    51: '🌦️ Light drizzle', 53: '🌦️ Drizzle',      55: '🌧️ Heavy drizzle',
    61: '🌧️ Slight rain',   63: '🌧️ Rain',          65: '🌧️ Heavy rain',
    71: '🌨️ Slight snow',   73: '🌨️ Snow',          75: '❄️ Heavy snow',
    77: '🌨️ Snow grains',
    80: '🌦️ Rain showers',  81: '🌧️ Rain showers',  82: '⛈️ Violent showers',
    85: '🌨️ Snow showers',  86: '❄️ Heavy snow showers',
    95: '⛈️ Thunderstorm',  96: '⛈️ Thunderstorm + hail', 99: '⛈️ Heavy thunderstorm'
  };
  return map[code] || `🌡️ Code ${code}`;
}

// ─── Auto-install when script loads ──────────────────────────────────────
// Remove or comment this line if you want manual control via console.
// workspace.install(new WeatherPlugin());
