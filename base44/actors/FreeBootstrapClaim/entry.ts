import { Actor, ActorError } from 'base44:runtime/actors';

// One durable admission per authenticated identity (room selected server-side).
// No entity writes, public access, timers, expiry or automatic retries.
export default class FreeBootstrapClaim extends Actor {
  static callable = ['claim'];
  inFlight = false;

  handleConnect(conn) { conn.reject(4003, 'Private service'); }

  async claim(_args, { identity }) {
    if (identity?.type !== 'service') throw new ActorError(403, 'Service only');
    if (this.inFlight) return { granted: false };
    this.inFlight = true;
    try {
      const previous = await this.storage.get('claimed-v1');
      if (previous !== undefined && previous !== null) return { granted: false };
      // Persist before acknowledging. Never reopen on expiry or lost response:
      // provisioning involves multiple independent entity writes.
      await this.storage.put('claimed-v1', { state: 'STARTED' });
      return { granted: true };
    } finally {
      this.inFlight = false;
    }
  }
}

