/**
 * A direct connection between the two players' browsers (a WebRTC data channel), so that touches
 * and updates don't travel to the server and back: on the same Wi-Fi that takes a few milliseconds
 * instead of a few hundred. The two find each other through the room's relay. No outside service
 * is asked for help, so it only opens between devices that can reach each other (the same
 * network); until it does, and whenever it drops, everything goes through the server as before.
 */

/** What the two sides tell each other through the relay to set it up. */
type Signal = { rtc: 'offer' | 'answer'; sdp: string } | { rtc: 'over' } | { rtc: 'drop' };

/** Before trying again after it dropped (ms), and how many times. */
const RETRY_MS = 15_000;
const TRIES = 4;
/** How long to look for this device's own addresses (ms). */
const GATHER_MS = 1500;

export function isSignal(d: unknown): d is Signal {
  const s = d as { rtc?: unknown; sdp?: unknown } | null;
  if (typeof s !== 'object' || s === null) return false;
  return s.rtc === 'over' || s.rtc === 'drop' || ((s.rtc === 'offer' || s.rtc === 'answer') && typeof s.sdp === 'string');
}

export class Direct {
  /** A message from the other side. */
  onMessage?: (d: unknown) => void;
  private readonly relay: (d: Signal) => void;
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  /** The other side's last relayed message has arrived, so what comes directly is next in line. */
  private inOrder = false;
  private waiting: unknown[] = [];
  private tries = 0;
  private timer = 0;

  /** `relay` sends through the server. */
  constructor(relay: (d: Signal) => void) {
    this.relay = relay;
  }

  get isOpen(): boolean {
    return this.channel?.readyState === 'open';
  }

  /** The hero's side starts (the familiar only answers). */
  offer(): void {
    this.tries = 0;
    void this.start();
  }

  /** Sends directly; false if it can't (then send it through the server). */
  send(d: unknown): boolean {
    if (!this.isOpen) return false;
    try {
      this.channel!.send(JSON.stringify(d));
      return true;
    } catch {
      return false;
    }
  }

  /** A signal that came through the relay. */
  async signal(s: Signal): Promise<void> {
    try {
      if (s.rtc === 'over') {
        this.inOrder = true;
        this.tries = 0;
        for (const d of this.waiting.splice(0)) this.onMessage?.(d);
      } else if (s.rtc === 'drop') {
        this.lost();
      } else if (s.rtc === 'offer') {
        this.close();
        const pc = this.open();
        if (!pc) return;
        pc.ondatachannel = (e) => this.use(pc, e.channel);
        await pc.setRemoteDescription({ type: 'offer', sdp: s.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        await gathered(pc);
        if (this.pc === pc) this.relay({ rtc: 'answer', sdp: pc.localDescription!.sdp });
      } else if (this.pc?.signalingState === 'have-local-offer') {
        await this.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp });
      }
    } catch {
      this.close(); // (the server still carries everything)
    }
  }

  /** It went quiet: gives it up here, and tells the other side to go back to the server too. */
  drop(): void {
    this.close();
    this.relay({ rtc: 'drop' });
  }

  close(): void {
    clearTimeout(this.timer);
    const { pc, channel } = this;
    this.pc = this.channel = null;
    this.inOrder = false;
    this.waiting = [];
    if (channel) channel.onopen = channel.onclose = channel.onmessage = null;
    if (pc) {
      pc.onconnectionstatechange = pc.ondatachannel = null;
      pc.close();
    }
  }

  private async start(): Promise<void> {
    this.close();
    this.tries++;
    const pc = this.open();
    if (!pc) return;
    this.offered = true;
    try {
      this.use(pc, pc.createDataChannel('game'));
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      if (this.pc === pc) this.relay({ rtc: 'offer', sdp: pc.localDescription!.sdp });
    } catch {
      this.close();
    }
  }

  /** This side makes the offers. */
  private offered = false;

  private open(): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') return null;
    try {
      const pc = new RTCPeerConnection();
      this.pc = pc;
      pc.onconnectionstatechange = () => {
        if (this.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'disconnected')) this.lost();
      };
      return pc;
    } catch {
      return null; // (turned off in this browser)
    }
  }

  private use(pc: RTCPeerConnection, channel: RTCDataChannel): void {
    if (this.pc !== pc) return;
    this.channel = channel;
    channel.onmessage = (e) => {
      let d: unknown;
      try {
        d = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (this.inOrder) this.onMessage?.(d);
      else this.waiting.push(d); // (older ones are still on their way through the server)
    };
    const opened = () => {
      if (this.channel === channel) this.relay({ rtc: 'over' });
    };
    if (channel.readyState === 'open') opened();
    else channel.onopen = opened;
    channel.onclose = () => {
      if (this.channel === channel) this.lost();
    };
  }

  /** Back to the server; the hero's side tries again after a while. */
  private lost(): void {
    this.close();
    if (this.offered && this.tries < TRIES) this.timer = window.setTimeout(() => void this.start(), RETRY_MS);
  }
}

/** Resolves once `pc` knows its own addresses (or has looked long enough). */
function gathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((done) => {
    const t = setTimeout(done, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState !== 'complete') return;
      clearTimeout(t);
      done();
    });
  });
}
