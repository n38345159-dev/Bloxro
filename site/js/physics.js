// Character physics: three stacked balls (feet, tummy, head) against every part.
import * as THREE from 'three';
const R = 0.95, BALLS = [R, 2.5, 4.05], inv = new THREE.Matrix4(), loc = new THREE.Vector3(), near = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4();
const tri = (y, z, h, d) => { // closest point on a wedge's side triangle
  const P = [[-h, d], [h, -d], [-h, -d]]; let best = null, inside = true;
  for (let i = 0; i < 3; i++) {
    const a = P[i], b = P[(i + 1) % 3], ey = b[0] - a[0], ez = b[1] - a[1];
    const t = Math.min(1, Math.max(0, ((y - a[0]) * ey + (z - a[1]) * ez) / (ey * ey + ez * ez))), cy = a[0] + ey * t, cz = a[1] + ez * t, q = Math.hypot(y - cy, z - cz);
    if (ey * (z - a[1]) - ez * (y - a[0]) > 0) inside = false;
    if (!best || q < best.q) best = { y: cy, z: cz, q };
  }
  return { ...best, inside };
};
// returns {n, depth} if a ball at c (radius r) overlaps the part
function hit(e, c, r) {
  const p = e.p, m = e.mesh, s = p.size, h = [s[0] / 2, s[1] / 2, s[2] / 2];
  if (m.position.distanceToSquared(c) > (r + Math.hypot(...h)) ** 2) return null;
  M.compose(m.position, m.quaternion, one); loc.copy(c).applyMatrix4(inv.copy(M).invert());
  const { x, y, z } = loc; let n = null, depth = 0;
  if (p.shape === 'ball') {
    const br = Math.min(...h), d = loc.length(); depth = r + br - d; if (depth <= 0) return null; n = d > 1e-6 ? loc.clone().divideScalar(d) : new THREE.Vector3(0, 1, 0);
  } else {
    let inside = false;
    if (p.shape === 'cylinder') {
      const cr = Math.min(h[0], h[2]), d = Math.hypot(x, z), k = d > cr ? cr / d : 1;
      near.set(x * k, Math.min(h[1], Math.max(-h[1], y)), z * k); inside = d <= cr && Math.abs(y) <= h[1];
      if (inside) { const up = h[1] - Math.abs(y), side = cr - d; if (up < side) { n = new THREE.Vector3(0, Math.sign(y) || 1, 0); depth = up + r; } else { n = new THREE.Vector3(x / (d || 1), 0, z / (d || 1)); depth = side + r; } }
    } else if (p.shape === 'wedge') {
      const t = tri(y, z, h[1], h[2]), cx = Math.min(h[0], Math.max(-h[0], x));
      if (t.inside) { near.set(cx, y, z); if (Math.abs(x) <= h[0]) { inside = true; const sx = h[0] - Math.abs(x); if (sx < t.q) { n = new THREE.Vector3(Math.sign(x) || 1, 0, 0); depth = sx + r; } else { n = new THREE.Vector3(0, t.y - y, t.z - z).normalize(); if (n.lengthSq() < .5) n.set(0, 1, 0); depth = t.q + r; } } }
      else near.set(cx, t.y, t.z);
    } else {
      near.set(Math.min(h[0], Math.max(-h[0], x)), Math.min(h[1], Math.max(-h[1], y)), Math.min(h[2], Math.max(-h[2], z)));
      if (near.distanceToSquared(loc) < 1e-12) { inside = true; const g = [h[0] - Math.abs(x), h[1] - Math.abs(y), h[2] - Math.abs(z)], i = g.indexOf(Math.min(...g)); n = new THREE.Vector3(); n.setComponent(i, Math.sign(loc.getComponent(i)) || 1); depth = g[i] + r; }
    }
    if (!inside) { n = loc.clone().sub(near); const d = n.length(); depth = r - d; if (depth <= 0) return null; n.divideScalar(d || 1); }
  }
  return { n: n.applyQuaternion(m.quaternion), depth };
}
export class Body {
  constructor(world) { this.world = world; this.pos = new THREE.Vector3(0, 5, 0); this.vel = new THREE.Vector3(); this.grounded = false; this.ground = null; this.touching = new Set(); this.gravity = 170; }
  // everything the character could bump into this frame
  nearby(reach) {
    const out = [], c = new THREE.Vector3(this.pos.x, this.pos.y + 2.5, this.pos.z);
    for (const e of this.world.parts.values()) { if (e.p.hidden) continue; const s = e.p.size; if (e.mesh.position.distanceTo(c) < reach + 3.6 + Math.hypot(...s) / 2) out.push(e); }
    return out;
  }
  blocked(at, list) { const c = new THREE.Vector3(); return list.some(e => e.p.solid && BALLS.some(b => { const q = hit(e, c.set(at.x, at.y + b, at.z), R - 0.05); return q && q.n.y < 0.6; })); }
  // wish = wanted horizontal speed (Vector3)
  step(dt, wish, jump) {
    const near0 = this.nearby(this.vel.length() * dt + 3), v = this.vel, touch = new Set();
    // ride moving platforms
    if (this.ground && this.world.parts.has(this.ground.e.p.id) && !this.ground.e.p.hidden) {
      const g = this.ground, m = g.e.mesh, d = m.position.clone().sub(g.pos); if (d.length() < 5) this.pos.add(d);
    }
    this.ground = null;
    this.knock = Math.max(0, (this.knock || 0) - dt); // just got bonked: slide, don't steer
    const ctl = this.knock ? 1 - Math.exp(-dt * 0.7) : this.grounded ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 7);
    v.x += (wish.x - v.x) * ctl; v.z += (wish.z - v.z) * ctl;
    let jumped = false; if (jump && this.grounded) { v.y = jump; this.grounded = false; jumped = true; }
    v.y = Math.max(-180, v.y - this.gravity * dt);
    const steps = Math.min(24, Math.max(1, Math.ceil(v.length() * dt / 0.4))), h = dt / steps, c = new THREE.Vector3(), was = this.grounded;
    let ground = null;
    for (let i = 0; i < steps; i++) {
      this.pos.addScaledVector(v, h);
      for (let pass = 0; pass < 3; pass++) {
        let any = false;
        for (const e of near0) for (const b of BALLS) {
          const q = hit(e, c.set(this.pos.x, this.pos.y + b, this.pos.z), R); if (!q) continue;
          touch.add(e.p.id); if (!e.p.solid) continue;
          any = true;
          if (q.n.y > 0.55) { // floor: only push up, so nobody slides off ledges
            this.pos.y += Math.min(q.depth / q.n.y, 1); if (v.y <= 0 || q.n.y < 0.99) { if (!jumped) v.y = Math.min(v.y, 0); if (!jumped || v.y <= 0) ground = e; }
          } else {
            if (was && Math.abs(q.n.y) < 0.55 && b === BALLS[0]) { // small step? climb it
              const up = this.pos.clone(); up.y += 1.25; up.x -= q.n.x * 0.2; up.z -= q.n.z * 0.2;
              if (!this.blocked(up, near0) && (wish.x * q.n.x + wish.z * q.n.z) < -0.5 && this.floorUnder(up, near0)) { this.pos.y += 0.35; v.y = Math.max(v.y, 0); ground = e; continue; }
            }
            this.pos.addScaledVector(q.n, q.depth); const d = v.dot(q.n); if (d < 0) v.addScaledVector(q.n, -d);
          }
        }
        if (!any) break;
      }
    }
    if (!ground && was && !jumped && v.y <= 0) { // stick to slopes going down
      for (const e of near0) { if (!e.p.solid) continue; const q = hit(e, c.set(this.pos.x, this.pos.y + R - 0.35, this.pos.z), R); if (q && q.n.y > 0.55) { this.pos.y -= Math.max(0, 0.35 - q.depth / q.n.y); v.y = 0; ground = e; break; } }
    }
    for (const e of near0) if (!touch.has(e.p.id)) for (const b of BALLS) if (hit(e, c.set(this.pos.x, this.pos.y + b, this.pos.z), R + 0.12)) { touch.add(e.p.id); break; }
    this.grounded = !!ground; if (ground) this.ground = { e: ground, pos: ground.mesh.position.clone() };
    this.touching = touch; return jumped;
  }
  floorUnder(at, list) { const c = new THREE.Vector3(); for (let d = 0; d <= 1.3; d += 0.3) if (list.some(e => { if (!e.p.solid) return false; const q = hit(e, c.set(at.x, at.y + R - d, at.z), R); return q && q.n.y > 0.55; })) return true; return false; }
}
