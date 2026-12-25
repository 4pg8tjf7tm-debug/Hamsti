// Medidor de ruido 100 % local: solo calcula volumen (RMS). No graba, no guarda y no envía audio.
import { clamp } from '../core/math.js';
export class Mic {
  constructor() { this.on = false; this.level = 0; this.base = 0.02; this.sudden = 0; this.state = 'off'; this.sens = 1; this.mute = 0; this.loudFor = 0; }
  static get supported() { return !!navigator.mediaDevices?.getUserMedia; }
  /** 'granted' | 'prompt' | 'denied' | 'unknown' sin mostrar ningún aviso */
  static async permission() { try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return 'unknown'; } }
  async start(ctx) {
    if (this.on) return true; if (!Mic.supported) { this.state = 'none'; return false; }
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { this.state = e?.name === 'NotFoundError' ? 'none' : 'denied'; return false; }
    this.ctx = ctx; this.src = ctx.createMediaStreamSource(this.stream); this.an = ctx.createAnalyser(); this.an.fftSize = 1024; this.src.connect(this.an); this.buf = new Float32Array(this.an.fftSize); this.on = true; this.state = 'on'; this.stream.getAudioTracks()[0].onended = () => this.stop(); return true;
  }
  /** con la app oculta el micrófono deja de captar, sin volver a pedir permiso */
  pause(v) { this.stream?.getTracks().forEach((t) => { t.enabled = !v; }); }
  /** solo modo desarrollador: nivel fingido */
  fake(v) { this.sim = v; this.on = v !== null; this.state = v !== null ? 'on' : 'off'; }
  stop() { this.sim = null; this.stream?.getTracks().forEach((t) => t.stop()); try { this.src?.disconnect(); } catch { /* */ } this.stream = null; this.on = false; this.state = 'off'; this.level = this.sudden = 0; }
  /** gameLoud: volumen propio del juego, para no asustarse de sus sonidos */
  update(dt, gameLoud = 0) {
    this.sudden = Math.max(0, this.sudden - dt * 1.2); if (!this.on) { this.level = 0; return; } let r; if (this.sim != null) r = this.sim; else { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; r = Math.sqrt(s / this.buf.length) * 3.2 * this.sens; }
    this.mute = Math.max(0, this.mute - dt); if (gameLoud > 0.05) this.mute = 0.35; if (this.mute > 0) r = Math.min(r, this.base * 1.4);
    const prev = this.level; this.level += (r - this.level) * (1 - Math.exp(-dt * (r > this.level ? 16 : 4))); // el ambiente normal deja de llamar la atención con el tiempo
    this.base += (this.level - this.base) * (1 - Math.exp(-dt * (this.level > this.base ? 0.05 : 0.4))); const over = this.level - this.base * 1.5 - 0.05; if (over > 0.1 && this.level - prev > 0.02) this.sudden = Math.max(this.sudden, clamp(over * 2.4)); this.loudFor = over > 0.12 ? this.loudFor + dt : Math.max(0, this.loudFor - dt * 2);
  }
  /** 0..1 molestia por encima del ambiente habitual */
  get excess() { return clamp((this.level - this.base * 1.5 - 0.05) * 2.2); }
}
