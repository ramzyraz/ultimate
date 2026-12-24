import { FilesetResolver, HandLandmarker, ImageSegmenter, FaceDetector } from '../vendor/vision_bundle.mjs';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Camera source. Detection runs on the exact frame that is then displayed, so effects cannot trail the hand.
export class CameraSource {
  async start(onStatus) {
    onStatus('Waiting for camera');
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 24 }, facingMode: 'user' }, audio: false,
    }).catch(e => {
      if (e.name !== 'OverconstrainedError') throw e;
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    });
    const v = this.image = document.createElement('video');
    v.muted = v.playsInline = true; v.srcObject = this.stream;
    await v.play();
    onStatus('Loading hand tracking');
    try {
      const files = await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', import.meta.url).href);
      const base = f => ({ modelAssetPath: new URL('../models/' + f, import.meta.url).href, delegate: 'GPU' });
      this.hl = await HandLandmarker.createFromOptions(files, { baseOptions: base('hand_landmarker.task'), runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: .5, minHandPresenceConfidence: .45, minTrackingConfidence: .45 });
      this.seg = await ImageSegmenter.createFromOptions(files, { baseOptions: base('selfie_segmenter.tflite'), runningMode: 'VIDEO',
        outputConfidenceMasks: true, outputCategoryMask: false });
      this.hs = await ImageSegmenter.createFromOptions(files, { baseOptions: base('hair_segmenter.tflite'), runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false })
        .catch(e => { console.warn('Hair detection is unavailable', e); return null; });
      this.fd = await FaceDetector.createFromOptions(files, { baseOptions: base('face.tflite'), runningMode: 'IMAGE' });
    } catch (e) { this.stop(); throw e; }
    this.small = new OffscreenCanvas(256, Math.round(256 * v.videoHeight / v.videoWidth));
    this.sctx = this.small.getContext('2d', { willReadFrequently: false });
    this.last = -1; this.hands = []; this.ts = 0; this.max = 2;
  }
  players(n) { this.max = n * 2; this.hands = []; return this.hl.setOptions({ numHands: n * 2 }); }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); }
  get width() { return this.image.videoWidth; }
  get height() { return this.image.videoHeight; }

  // Returns true when there is a new frame.
  update(now, wantMask) {
    const v = this.image;
    if (v.currentTime === this.last || v.readyState < 2) return false;
    this.last = v.currentTime;
    this.ts = Math.max(this.ts + 1, now);
    const r = this.hl.detectForVideo(v, this.ts);
    const seen = r.landmarks.map(l => readHand(l, this.width / this.height));
    // Keep identities by nearest previous hand, so left and right never swap.
    const used = new Set(), out = [];
    for (const h of seen) {
      let best = null, bd = .35;
      for (const p of this.hands) { const d = Math.hypot(p.x - h.x, p.y - h.y); if (!used.has(p) && d < bd) { bd = d; best = p; } }
      if (best) {
        used.add(best);
        const k = clamp(.55 + bd * 12); // steady when still, instant when moving
        for (const key of ['x', 'y', 'size']) h[key] = best[key] + (h[key] - best[key]) * k;
        h.open = best.open + (h.open - best.open) * .8;
        h.id = best.id;
      } else h.id = Math.random();
      h.lost = 0; out.push(h);
    }
    for (const p of this.hands) if (!used.has(p) && ++p.lost < 5) out.push(p); // ride out short dropouts
    this.hands = out.slice(0, this.max);

    if (wantMask) {
      this.sctx.drawImage(v, 0, 0, this.small.width, this.small.height);
      this.seg.segmentForVideo(this.small, this.ts, res => {
        const m = res.confidenceMasks[0], f = m.getAsFloat32Array();
        if (!this.mask || this.mask.data.length !== f.length) this.mask = { width: m.width, height: m.height, data: new Uint8Array(f.length) };
        const d = this.mask.data;
        for (let i = 0; i < d.length; i++) d[i] = d[i] * .3 + f[i] * 255 * .7;
      });
    }
    if (this.wantHair && this.hs && wantMask && (this.tick = !this.tick)) {
      this.hctx ??= new OffscreenCanvas(384, Math.round(384 * v.videoHeight / v.videoWidth)).getContext('2d'); const c = this.hctx.canvas;
      this.hctx.drawImage(v, 0, 0, c.width, c.height); // the mask comes back at the size of the input, so keep it small
      this.hs.segmentForVideo(c, this.ts, res => {
      const m = res.confidenceMasks.at(-1), f = m.getAsFloat32Array();
      if (!this.hair || this.hair.data.length !== f.length) this.hair = { width: m.width, height: m.height, data: new Uint8Array(f.length) };
      const d = this.hair.data; for (let i = 0; i < d.length; i++) d[i] = d[i] * .35 + f[i] * 255 * .65;
      });
    }
    return true;
  }
  face() { return this.faces()[0] ?? null; }
  faces() {
    return this.fd.detect(this.image).detections.map(d => d.boundingBox).map(b => ({ x: (b.originX + b.width / 2) / this.width, y: (b.originY + b.height * .38) / this.height, size: b.height / this.height }));
  }
}

export function readHand(l, aspect) {
  const d = (a, b) => Math.hypot((l[a].x - l[b].x) * aspect, l[a].y - l[b].y, (l[a].z - l[b].z) * aspect);
  const f = [5, 9, 13, 17].map(m => clamp((d(m + 3, 0) / d(m, 0) - 1.15) / .55)), open = f[0] + f[1] + f[2] + f[3];
  const [i, mid, ring, pinky] = f; let sign = null;
  if (d(4, 8) < d(0, 9) * .3 && mid + ring + pinky > 1.9) sign = 'void';           // pinch
  else if (i > .7 && pinky > .7 && mid < .4 && ring < .4) sign = 'rasengan';           // horns
  else if (pinky > .7 && i < .4 && mid < .4 && ring < .4) sign = 'wish';              // pinky (and thumb) out
  else if (i > .7 && mid > .7 && ring > .7 && pinky < .35) sign = 'shrine';          // three fingers
  else if (i > .7 && ring < .35 && pinky < .35) sign = mid > .7 ? 'ice' : mid < .35 ? 'fire' : null; // two fingers, one finger
  const palm = [0, 5, 9, 13, 17];
  return {
    x: palm.reduce((s, i) => s + l[i].x, 0) / 5, y: palm.reduce((s, i) => s + l[i].y, 0) / 5,
    size: Math.max(d(0, 9), d(5, 17) * 1.2), open: open / 4, curled: Math.max(...f) < .55, sign, tips: [4, 8, 12, 16, 20].map(i => ({ x: l[i].x, y: l[i].y })),
  };
}

// Mouse source: draws a figure whose raised hand follows the pointer.
export class PuppetSource {
  constructor() {
    this.width = 1280; this.height = 720;
    const mk = () => Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
    this.image = mk(); this.shape = mk(); this.tiny = Object.assign(document.createElement('canvas'), { width: 256, height: 144 });
    this.g = this.image.getContext('2d'); this.s = this.shape.getContext('2d'); this.t = this.tiny.getContext('2d', { willReadFrequently: true });
    this.mask = { width: 256, height: 144, data: new Uint8Array(256 * 144) };
    this.hands = []; this.pointer = { x: .3, y: .36, down: false, on: true }; this.cx = 640; this.pos = null; this.grip = 1;
  }
  stop() {}
  players() {}
  faces() { return [this.face()]; }
  face() { return { x: 1 - this.cx / 1280, y: 262 / 720, size: .26 }; }
  update(now) {
    const p = this.pointer, W = 1280, H = 720, s = this.s, cx = this.cx;
    this.pos ??= { x: p.x, y: p.y };
    this.pos.x += (p.x - this.pos.x) * .35; this.pos.y += (p.y - this.pos.y) * .35;
    this.grip += ((p.down ? 0 : 1) - this.grip) * .4;
    const hx = this.pos.x * W, hy = this.pos.y * H, side = hx < cx ? -1 : 1, breathe = Math.sin(now / 900) * 4;
    const sx = cx + side * 118, sy = 455 + breathe, ex = (sx + hx) / 2 + side * 55, ey = Math.max(sy, hy) + 70 - Math.abs(hx - sx) * .12;
    const ang = Math.atan2(hy - ey, hx - ex);
    s.clearRect(0, 0, W, H); s.fillStyle = s.strokeStyle = '#4b4468'; s.lineCap = s.lineJoin = 'round';
    // torso, neck, head
    s.beginPath(); s.moveTo(cx - 215, 760); s.bezierCurveTo(cx - 205, 520 + breathe, cx - 165, 440 + breathe, cx - 60, 405 + breathe);
    s.lineTo(cx - 40, 340); s.lineTo(cx + 40, 340); s.lineTo(cx + 60, 405 + breathe);
    s.bezierCurveTo(cx + 165, 440 + breathe, cx + 205, 520 + breathe, cx + 215, 760); s.fill();
    s.fillStyle = '#7d7596'; s.beginPath(); s.ellipse(cx, 272 + breathe * .5, 68, 88, 0, 0, 7); s.fill();
    // hair, swept by the charge
    const G = this.gold ?? 0; s.fillStyle = `rgb(${27 + 228 * G},${22 + 178 * G},${51 - 5 * G})`; s.beginPath(); s.moveTo(cx - 76, 300);
    const spikes = [[-104, 212], [-72, 222], [-82, 142], [-34, 180], [-12, 116], [22, 174], [74, 128], [68, 206], [106, 200], [78, 300]];
    spikes.forEach(([x, y], i) => s.lineTo(cx + x + Math.sin(now / 500 + i) * 3, y + breathe * .5)); 
    s.lineTo(cx + 56, 246); s.lineTo(cx + 18, 226); s.lineTo(cx - 8, 254); s.lineTo(cx - 34, 226); s.lineTo(cx - 60, 252); s.fill();
    // eyes
    s.fillStyle = '#f3efff';
    for (const e of [-1, 1]) { s.beginPath(); s.moveTo(cx + e * 12, 279); s.lineTo(cx + e * 46, 264); s.lineTo(cx + e * 40, 282); s.lineTo(cx + e * 20, 286); s.fill(); }
    // coat lapels
    s.strokeStyle = '#2a2347'; s.lineWidth = 9; s.beginPath(); s.moveTo(cx - 58, 408); s.lineTo(cx, 560); s.lineTo(cx + 58, 408); s.moveTo(cx, 560); s.lineTo(cx, 760); s.stroke();
    // raised arm and hand
    s.strokeStyle = '#4b4468'; s.lineWidth = 84; s.beginPath(); s.moveTo(sx, sy + 24); s.lineTo(ex, ey); s.stroke();
    s.lineWidth = 58; s.beginPath(); s.moveTo(ex, ey); s.lineTo(hx - Math.cos(ang) * 46, hy - Math.sin(ang) * 46); s.stroke();
    s.fillStyle = s.strokeStyle = '#7d7596'; s.beginPath(); s.arc(hx, hy, 34, 0, 7); s.fill();
    const tips = [];
    [-1.15, -.42, -.13, .16, .45].forEach((a, i) => {
      const th = ang + a * -side, len = (i ? 82 - Math.abs(i - 2.3) * 7 : 62) * (.42 + .58 * this.grip);
      const tx = hx + Math.cos(th) * len, ty = hy + Math.sin(th) * len;
      s.lineWidth = 16; s.beginPath(); s.moveTo(hx + Math.cos(th) * 20, hy + Math.sin(th) * 20); s.lineTo(tx, ty); s.stroke();
      tips.push({ x: 1 - tx / W, y: ty / H });
    });
    // room
    const g = this.g, bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2a2350'); bg.addColorStop(.72, '#1a1438'); bg.addColorStop(.721, '#120c2a'); bg.addColorStop(1, '#0b0720');
    g.setTransform(-1, 0, 0, 1, W, 0); // stored unmirrored, like a camera
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#3a3168'; for (const x of [90, 300, 910, 1120]) g.fillRect(x, 0, 34, 518);
    g.drawImage(this.shape, 0, 0);
    const t = this.t; t.setTransform(-1, 0, 0, 1, 256, 0); t.clearRect(0, 0, 256, 144); t.drawImage(this.shape, 0, 0, 256, 144);
    const px = t.getImageData(0, 0, 256, 144).data; for (let i = 0; i < this.mask.data.length; i++) this.mask.data[i] = px[i * 4 + 3];
    if (G > .1) { this.hair ??= { width: 256, height: 144, data: new Uint8Array(256 * 144) }; for (let i = 0; i < this.hair.data.length; i++) this.hair.data[i] = px[i * 4] > px[i * 4 + 2] ? px[i * 4 + 3] : 0; }
    this.hands = p.on ? [{ id: 1, x: 1 - hx / W, y: hy / H, size: .12, open: this.grip, curled: this.grip < .4, sign: null, tips }] : [];
    return true;
  }
}
