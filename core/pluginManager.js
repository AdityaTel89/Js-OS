/**
 * PluginManager — Extensible Plugin Architecture
 *
 * CONCEPTS COVERED:
 *  - Prototypes & Prototype Inheritance
 *  - OOP (base class + subclasses)
 *  - call / apply / bind
 *  - this keyword in class methods
 */

// ─── Base Plugin Class ────────────────────────────────────────────────
// All plugins must extend this
class Plugin {
  constructor(name, version = '1.0.0') {
    this.name    = name;
    this.version = version;
    this.enabled = false;
  }

  // Lifecycle hooks — plugins override these
  onInstall()   { /* called once when plugin is installed  */ }
  onEnable()    { /* called when plugin is enabled          */ }
  onDisable()   { /* called when plugin is disabled         */ }
  onUninstall() { /* called before plugin is removed        */ }

  // toString — prototype method available to all instances
  toString() {
    return `[Plugin: ${this.name} v${this.version}]`;
  }
}

// ─── Plugin Manager Singleton ──────────────────────────────────────────
class _PluginManagerClass {

  constructor() {
    this._plugins = {};   // name -> { plugin, meta }
  }

  /**
   * Install a plugin
   * Demonstrates: this binding, call(), prototype chain
   */
  install(plugin) {
    if (!(plugin instanceof Plugin)) {
      throw new TypeError('Plugin must extend the Plugin base class');
    }

    if (this._plugins[plugin.name]) {
      console.warn(`[PluginManager] "${plugin.name}" is already installed.`);
      return this;
    }

    // call() — invoke onInstall with workspace context as 'this'
    // So plugins can use 'this.workspace' if they want
    plugin.onInstall.call(plugin);

    this._plugins[plugin.name] = plugin;
    plugin.enabled = true;
    plugin.onEnable.call(plugin);

    NotificationCenter.success(
      `${plugin.name} v${plugin.version} installed`,
      'Plugin'
    );

    EventBus.emit('plugin:installed', { name: plugin.name });

    // Return this for chaining: workspace.install(a).install(b)
    return this;
  }

  /**
   * Uninstall a plugin
   */
  uninstall(name) {
    const plugin = this._plugins[name];
    if (!plugin) return false;

    plugin.onDisable.call(plugin);
    plugin.onUninstall.call(plugin);

    delete this._plugins[name];
    EventBus.emit('plugin:uninstalled', { name });

    return true;
  }

  /**
   * Enable / Disable a plugin
   */
  enable(name) {
    const plugin = this._plugins[name];
    if (!plugin) return;
    plugin.enabled = true;
    plugin.onEnable.call(plugin);
  }

  disable(name) {
    const plugin = this._plugins[name];
    if (!plugin) return;
    plugin.enabled = false;
    plugin.onDisable.call(plugin);
  }

  /**
   * Call a method on a plugin — demonstrates apply()
   * @param {string} name   - plugin name
   * @param {string} method - method name
   * @param {Array}  args   - arguments array
   */
  callPlugin(name, method, args = []) {
    const plugin = this._plugins[name];
    if (!plugin || !plugin[method]) return;

    // apply() lets us pass args as an array
    return plugin[method].apply(plugin, args);
  }

  list() {
    return Object.values(this._plugins);
  }

  get(name) {
    return this._plugins[name] || null;
  }
}

const PluginManager = new _PluginManagerClass();

// ─── Workspace API (what plugins interact with) ───────────────────────
// Exposed globally so plugins can call workspace.notify(), etc.
const workspace = {
  install:  (plugin) => PluginManager.install(plugin),
  notify:   (msg, type) => NotificationCenter.show(msg, type),
  openApp:  (name) => Apps[name]?.open(),
  on:       (event, fn) => EventBus.on(event, fn),
  emit:     (event, data) => EventBus.emit(event, data),
  addCommand: (cmd) => CommandPalette.register(cmd),
};
