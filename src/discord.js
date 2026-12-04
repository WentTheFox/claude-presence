const config = require('./config');

class DiscordPresence {
  constructor(clientId) {
    this.clientId = clientId || config.DISCORD_CLIENT_ID;
    this.client = null;
    this.connected = false;
    this.reconnecting = false;
    this.destroyed = false;
  }

  async connect() {
    if (this.destroyed) return;

    // A replaced client keeps its IPC socket open unless closed, piling up connections
    this._discard();

    try {
      // Try CJS require first, fall back to dynamic import for ESM
      let ClientClass;
      try {
        ({ Client: ClientClass } = require('@xhayper/discord-rpc'));
      } catch {
        ({ Client: ClientClass } = await import('@xhayper/discord-rpc'));
      }

      ClientClass = this.ClientClass || ClientClass;
      const client = new ClientClass({ clientId: this.clientId });
      this.client = client;
      // Events from a client that has since been replaced are ignored
      const current = () => this.client === client;

      client.on('ready', () => {
        if (!current()) return;
        this.connected = true;
        this.reconnecting = false;
        if (this.onReady) this.onReady(); // [patch]
      });
      client.on('error', (err) => { // [patch] unhandled 'error' events crashed the daemon
        if (!current()) return;
        this.connected = false;
        if (this.onError) this.onError(err);
        if (!this.destroyed) this._scheduleReconnect();
      });

      client.on('disconnected', () => {
        if (!current()) return;
        this.connected = false;
        if (!this.destroyed) this._scheduleReconnect();
      });

      await client.login();
      if (current()) this.connected = true;
    } catch (err) {
      // A timed-out handshake leaves the socket open
      this._discard();
      this.connected = false;
      if (this.onError) this.onError(err);
      if (!this.destroyed) this._scheduleReconnect();
    }
  }

  _discard() {
    const client = this.client;
    this.client = null;
    if (client) Promise.resolve().then(() => client.destroy()).catch(() => {});
  }

  _scheduleReconnect() {
    if (this.reconnecting || this.destroyed) return;
    this.reconnecting = true;

    setTimeout(async () => {
      this.reconnecting = false;
      if (!this.destroyed) {
        await this.connect();
      }
    }, config.RECONNECT_INTERVAL_MS);
  }

  async setActivity(activityData) {
    if (!this.connected || !this.client || !this.client.user) return;

    try {
      await this.client.user.setActivity(activityData);
    } catch (err) {
      this.connected = false;
      if (this.onError) this.onError(err);
      if (!this.destroyed) this._scheduleReconnect();
    }
  }

  async clearActivity() {
    if (!this.connected || !this.client || !this.client.user) return;

    try {
      await this.client.user.clearActivity();
    } catch {}
  }

  async destroy() {
    this.destroyed = true;
    this.connected = false;

    if (this.client) {
      try {
        await this.client.user?.clearActivity();
        await this.client.destroy();
      } catch {}
    }
  }
}

module.exports = DiscordPresence;
