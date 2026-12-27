/**
 * 3D Exercise Form Player (compiled from talktofit-3d-exercises v2.0.0 web/src/player/)
 *
 * MIT License
 *
 * Copyright (c) 2026 Mustafa Cihat Aykaş
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * ---------------------------------------------------------------------------
 * 3D Gym Equipment Models (gym3d)
 *
 * MIT License
 *
 * Copyright (c) 2026 devteamdrew
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const DATA_BASE = 'https://cdn.jsdelivr.net/gh/cihataykas/talktofit-3d-exercises@v2.0.0/data';

export const CLIP_SHARES = {
  'dumbbell-incline-bench-press': [0.9, 0.8, 0.6],
  'incline-machine-chest-press': [0.9, 0.8, 0.6],
  'smith-machine-incline-bench-press': [0.9, 0.8, 0.6],
  'parallel-bar-dips': [1, 0.9, 0.6],
  'machine-dips': [1, 0.7, 0.5],
  'machine-chest-press': [1, 0.6, 0.6],
  'selectorized-overhead-press-machine': [1, 0.7, 0.7, 0.3],
  'dumbbell-seated-overhead-press': [1, 0.7, 0.7, 0.3],
  'dumbbell-lateral-raise': [1, 0.4, 0.4],
  'cable-low-single-arm-lateral-raise': [1, 0.4, 0.4],
  'machine-lateral-raise': [1, 0.3, 0.4],
  'cable-rope-overhead-tricep-extension': [1],
  'cable-rope-pushdown': [1, 0.25],
  'cable-overhead-straight-bar-extensions': [1],
  'machine-preacher-curl': [1, 0.5],
  'ez-bar-preacher-curl': [1, 0.5],
  'cable-bar-curl': [1, 0.5],
  'pull-ups': [1, 0.8, 0.7, 0.4, 0.5, 0.3],
  'lat-pulldown': [1, 0.7, 0.6, 0.4, 0.4, 0.3],
  'machine-assisted-pull-up': [1, 0.8, 0.7, 0.4, 0.5, 0.3],
  'machine-neutral-row': [1, 0.9, 0.6, 0.6, 0.5, 0.4],
  'machine-seated-cable-row': [1, 0.9, 0.6, 0.6, 0.5, 0.4],
  'chest-supported-t-bar-row': [1, 0.9, 0.6, 0.6, 0.5, 0.4],
  'reverse-pec-deck': [1, 0.7, 0.4],
  'cable-crossover-rear-delt-fly': [1, 0.7, 0.4, 0.4],
  'cable-rope-face-pulls': [1, 0.8, 0.7, 0.3],
  'reverse-crunch': [1, 0.4],
  'hanging-knee-raises': [1, 0.8, 0.3],
  'captains-chair-knee-raise': [1, 0.8],
  'dumbbell-incline-curl': [1, 0.5],
  'bayesian-curl': [1, 0.5],
  'seated-dumbbell-curl': [1, 0.5],
  'cable-single-arm-rope-pushdown': [1, 0.25],
  'cable-bar-pushdown': [1, 0.25],
  'machine-hack-squat': [1, 0.75, 0.35],
  'pendulum-squat-v-squat': [1, 0.75, 0.35],
  'machine-leg-press': [1, 0.8, 0.4, 0.35],
  'bodyweight-reverse-lunge': [1, 0.9, 0.45, 0.4, 0.3],
  'bulgarian-split-squat': [1, 0.9, 0.45, 0.4, 0.3],
  'seated-leg-curl': [1, 0.3],
  'lying-leg-curl': [1, 0.35, 0.3],
  'machine-leg-extension': [1],
  'sissy-squat': [1, 0.4, 0.35],
  'machine-seated-calf-raise': [1],
  'standing-calf-raise-machine': [1],
  'calf-press': [1],
  'dumbbell-hammer-curl': [0.9, 0.8],
  'cable-rope-hammer-curl': [0.9, 0.8],
  'cross-body-hammer-curl': [0.9, 0.8],
  'kneeling-cable-crunch': [1, 0.3],
  'machine-crunch': [1, 0.3],
  'chin-ups': [1, 0.9, 0.7, 0.5, 0.2],
  'neutral-grip-lat-pulldown': [1, 0.7, 0.8, 0.4],
  'narrow-pulldown': [1, 0.8, 0.7, 0.4],
  'chest-supported-dumbbell-row': [1, 0.9, 0.6, 0.6, 0.5, 0.4],
  'wide-grip-seated-cable-row': [1, 0.8, 0.8, 0.5, 0.5],
  'seal-row': [1, 0.8, 0.7, 0.5, 0.5],
  'barbell-romanian-deadlift': [1, 0.9, 0.65, 0.4, 0.35, 0.3],
  'dumbbell-stiff-leg-deadlift': [1, 0.9, 0.65, 0.4, 0.35, 0.3],
  'machine-45-degree-back-extension': [1, 0.9, 0.8],
  'machine-horizontal-leg-press': [1, 0.75, 0.4, 0.3],
  'machine-hip-thrust': [1, 0.7, 0.3, 0.3],
  'barbell-hip-thrust': [1, 0.7, 0.3, 0.3],
  'cable-pull-through': [1, 0.9, 0.5],
  'dumbbell-farmer-carry': [1, 0.8, 0.7, 0.4, 0.4],
  'trap-bar-carry': [1, 0.8, 0.7, 0.4, 0.4],
  'dead-hang': [1, 0.4, 0.3],
  'dumbbell-bench-press': [1, 0.6, 0.6],
  'smith-machine-bench-press': [1, 0.6, 0.6],
  'decline-machine-chest-press': [1, 0.7, 0.4],
  'machine-pec-fly': [1, 0.5],
  'cable-pec-fly': [1, 0.5],
  'dumbbell-incline-chest-fly': [1, 0.5, 0.25],
};

// ---------- asset.ts ----------

export class Asset {
  constructor(header, bytes, start = 0) {
    this.header = header;
    this.bytes = bytes;
    this.start = start;
  }

  has(key) {
    return key in this.header.layout;
  }

  array(key, Type) {
    const span = this.header.layout[key];
    if (!span) throw new Error(`Missing section "${key}"`);
    const [offset, size] = span;
    const from = this.start + offset;
    if (offset < 0 || from + size > this.bytes.byteLength || size % Type.BYTES_PER_ELEMENT) {
      throw new Error(`Damaged section "${key}"`);
    }
    return new Type(this.bytes, from, size / Type.BYTES_PER_ELEMENT);
  }

  floats(key) {
    return this.array(key, Float32Array);
  }
}

export function readClip(bytes) {
  const view = new DataView(bytes);
  if (bytes.byteLength < 16 || view.getUint32(0) !== 0x54544631) throw new Error('Not a TTF1 clip');
  const start = view.getUint32(4, true);
  if (start < 16 || start % 16 || start >= bytes.byteLength) throw new Error('Damaged TTF1 clip');
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, start - 8)));
  return new Asset(header, bytes, start);
}

async function get(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response;
}

export class Library {
  constructor(base) {
    this.base = base;
    this.shared = new Map();
  }

  async clip(id, sex, signal) {
    return readClip(await (await get(`${this.base}/clips/${id}-${sex}.bin`, signal)).arrayBuffer());
  }

  rig(name) {
    return this.pair('rigs', name);
  }

  equipment(name) {
    return this.pair('equipment', name);
  }

  skin(sex) {
    return `${this.base}/skins/${sex}.jpg`;
  }

  pair(folder, name) {
    const path = `${this.base}/${folder}/${name}`;
    let asset = this.shared.get(path);
    if (!asset) {
      asset = Promise.all([
        get(`${path}.json`).then((r) => r.json()),
        get(`${path}.bin`).then((r) => r.arrayBuffer()),
      ]).then(([header, bytes]) => new Asset(header, bytes));
      asset.catch(() => this.shared.delete(path));
      this.shared.set(path, asset);
    }
    return asset;
  }
}

// ---------- skin.ts ----------

const matrix = new THREE.Matrix4();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const scratch = new Float64Array(12);

function rotation(m, k, out) {
  matrix.set(
    m[k], m[k + 1], m[k + 2], 0,
    m[k + 4], m[k + 5], m[k + 6], 0,
    m[k + 8], m[k + 9], m[k + 10], 0,
    0, 0, 0, 1,
  );
  return out.setFromRotationMatrix(matrix).normalize();
}

function applyMat(m, k, p, out) {
  return out.set(
    m[k] * p.x + m[k + 1] * p.y + m[k + 2] * p.z + m[k + 3],
    m[k + 4] * p.x + m[k + 5] * p.y + m[k + 6] * p.z + m[k + 7],
    m[k + 8] * p.x + m[k + 9] * p.y + m[k + 10] * p.z + m[k + 11],
  );
}

function blend(a, i, b, j, t, pivot, out, k) {
  if (t <= 0 || t >= 1) {
    const [from, at] = t <= 0 ? [a, i] : [b, j];
    for (let c = 0; c < 12; c++) out[k + c] = from[at + c];
    return;
  }
  rotation(a, i, qa);
  rotation(b, j, qb);
  applyMat(a, i, pivot, va);
  applyMat(b, j, pivot, vb);
  qa.slerp(qb, t);
  va.lerp(vb, t).sub(vb.copy(pivot).applyQuaternion(qa));
  const e = matrix.makeRotationFromQuaternion(qa).elements;
  for (let r = 0; r < 3; r++) {
    out[k + 4 * r] = e[r];
    out[k + 4 * r + 1] = e[4 + r];
    out[k + 4 * r + 2] = e[8 + r];
    out[k + 4 * r + 3] = va.getComponent(r);
  }
}

function makeJoint(name, rig, torso) {
  const female = rig.endsWith('-female');
  const open = rig.includes('-palm-');
  const height = female ? 1.71 : 1.82;
  const s = name.endsWith('L') ? -1 : 1;
  const at = (x, y, z) => new THREE.Vector3(s * x, y, z).multiplyScalar(height);
  const joint = { name, pivot: null, rest: new THREE.Quaternion(), origin: new THREE.Vector3() };
  if (name.startsWith('upper')) joint.pivot = female ? at(0.081, 0.795, -0.039) : at(0.106, 0.782, -0.029);
  if (name.startsWith('fore')) joint.pivot = female ? at(0.132, 0.646, -0.035) : at(0.162, 0.641, -0.032);
  if (name.startsWith('grip')) {
    const along = new THREE.Vector3(s * (open ? 0.38 : female ? 0.43 : 0.35), -1, open ? 0.12 : 0.1).normalize();
    const side = new THREE.Vector3().crossVectors(along, new THREE.Vector3(0, 0, open ? -1 : 1)).normalize();
    joint.rest.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(side, along, new THREE.Vector3().crossVectors(side, along)),
    );
    joint.origin
      .copy(female ? at(0.184, 0.541, 0) : at(0.212, 0.52, -0.004))
      .add(new THREE.Vector3(0, 0.09, open ? 0 : 0.015).applyQuaternion(joint.rest));
    joint.pivot = new THREE.Vector3();
  }
  if (torso && (name === 'spine' || name === 'pelvis')) joint.origin.y = 0.6 * height;
  return joint;
}

export class Skin {
  constructor(clip, rig) {
    this.clip = clip;
    this.bar = new THREE.Vector3();
    this.timings = new Map();
    this.paths = new Map();
    this.ramps = new Map();

    const h = clip.header;
    const names = rig.header.joints;
    const n = names.length;
    this.joints = names.map((name) => makeJoint(name, h.rig, names.includes('spine')));
    this.propJoints = (h.propJoints ?? []).map((name) => {
      const index = names.indexOf(name);
      if (index < 0) throw new Error(`Unknown joint "${name}"`);
      this.joints[index].pivot ??= new THREE.Vector3();
      return index;
    });
    this.now = new Float64Array(n * 12);
    this.real = new Float64Array(n * 4);
    this.dual = new Float64Array(n * 4);

    this.depth = clip.floats('depth');
    this.frames = this.depth.length;
    for (const [mode, key] of Object.entries(h.timings ?? {})) this.timings.set(mode, clip.floats(key));
    const moving = (h.parts ?? []).filter((p) => p.length === 4).length;
    this.ends = new Float32Array(moving * 6);
    this.places = new Float32Array((h.rigid ?? []).length * 7);
    for (const [mode, key] of Object.entries(h.paths)) {
      const samples = clip.floats(key);
      const keys = samples.length / (12 * n);
      if (!Number.isInteger(keys) || keys < 2) throw new Error(`Damaged path "${key}"`);
      this.paths.set(mode, {
        samples,
        keys,
        bar: h.prop && !h.propJoints ? clip.floats(key + 'Bar') : null,
        parts: moving ? clip.floats(key + 'Parts') : null,
        rigid: h.rigid ? clip.floats(key + 'Rigid') : null,
      });
    }
    for (const mode of h.offsets ?? []) {
      const middle = clip.has(mode + 'Ramp') ? clip.floats(mode + 'Ramp') : new Float32Array();
      const end = clip.floats(mode);
      const ramp = new Float32Array(end.length + middle.length + end.length);
      ramp.set(middle, end.length);
      ramp.set(end, end.length + middle.length);
      this.ramps.set(mode, ramp);
    }

    this.spans = rig.array('spans', Uint8Array);
    this.bones = rig.array('bones', Uint8Array);
    this.bind = rig.floats('bind');
    this.weld = rig.array('weld', Uint16Array);
    this.points = new Float32Array(this.spans.length * 3);
    this.normals = new Float32Array(this.spans.length * 3);
    this.arm = new Uint8Array(this.spans.length);
    this.rest = new Float32Array(this.spans.length * 3);
    for (let i = 0, c = 0; i < this.spans.length; i++) {
      va.set(0, 0, 0);
      for (let j = 0; j < this.spans[i]; j++, c++) {
        const joint = this.joints[this.bones[c]];
        const w = this.bind[4 * c + 3];
        va.add(vb.fromArray(this.bind, 4 * c).applyQuaternion(joint.rest)).addScaledVector(joint.origin, w);
        if (this.spans[i] > 1 && w > 0 && /^(upper|fore)/.test(joint.name)) this.arm[i] = 1;
      }
      va.toArray(this.rest, 3 * i);
    }

    const source = rig.array('indices', Uint16Array);
    const faces = clip.array('faces', Uint16Array);
    const used = new Set(faces);
    const order = [];
    for (let f = 0; f < source.length / 3; f++) if (!used.has(f)) order.push(f);
    order.push(...faces);
    this.indices = new Uint16Array(source.length);
    order.forEach((f, i) => this.indices.set(source.subarray(3 * f, 3 * f + 3), 3 * i));
    this.triangles = this.indices.map((i) => this.weld[i]);
  }

  get modes() {
    const { paths, offsets, timings } = this.clip.header;
    return [...new Set([...Object.keys(paths), ...(offsets ?? []), ...Object.keys(timings ?? {})])].filter((m) => m !== 'good');
  }

  get rushes() {
    return this.paths.has('tempo') && !this.timings.has('tempo');
  }

  pose(frame, weights = { good: 1 }) {
    const { joints, now, ends, places } = this;
    const n = joints.length;
    now.fill(0);
    ends.fill(0);
    places.fill(0);
    this.bar.set(0, 0, 0);
    let total = 0;
    for (const [mode, weight] of Object.entries(weights)) {
      if (!(weight > 0)) continue;
      const path = this.paths.get(mode) ?? this.paths.get('good');
      const x = this.depthAt(mode, frame, weights) * (path.keys - 1);
      const key = Math.min(Math.floor(x), path.keys - 2);
      const t = x - key;
      for (let i = 0; i < n; i++) {
        const a = 12 * (n * key + i);
        const b = a + 12 * n;
        const k = 12 * i;
        const pivot = joints[i].pivot;
        if (pivot && total === 0) {
          blend(path.samples, a, path.samples, b, t, pivot, now, k);
        } else if (pivot) {
          blend(path.samples, a, path.samples, b, t, pivot, scratch, 0);
          blend(now, k, scratch, 0, weight / (total + weight), pivot, now, k);
        } else {
          for (let c = 0; c < 12; c++) {
            now[k + c] += weight * (path.samples[a + c] + t * (path.samples[b + c] - path.samples[a + c]));
          }
        }
      }
      total += weight;
      if (path.bar) {
        va.fromArray(path.bar, 3 * key).lerp(vb.fromArray(path.bar, 3 * key + 3), t);
        this.bar.addScaledVector(va, weight);
      }
      if (path.parts) {
        const start = ends.length * key;
        for (let c = 0; c < ends.length; c++) {
          const a = path.parts[start + c];
          ends[c] += weight * (a + t * (path.parts[start + ends.length + c] - a));
        }
      }
      if (path.rigid) {
        const start = places.length * key;
        for (let c = 0; c < places.length; c++) {
          const a = path.rigid[start + c];
          places[c] += weight * (a + t * (path.rigid[start + places.length + c] - a));
        }
      }
      const ramp = this.ramps.get(mode);
      if (ramp) {
        const size = 12 * n;
        const progress = weight * (ramp.length / size - 1);
        const step = Math.min(Math.floor(progress), ramp.length / size - 2);
        for (let c = 0; c < size; c++) {
          const a = ramp[step * size + c];
          now[c] += a + (progress - step) * (ramp[(step + 1) * size + c] - a);
        }
      }
    }
    this.bend();
    this.shade();
  }

  hold(joint, position, turn) {
    const k = 12 * joint;
    position.set(this.now[k + 3], this.now[k + 7], this.now[k + 11]);
    rotation(this.now, k, turn);
  }

  depthAt(mode, frame, weights) {
    const value = (this.timings.get(mode) ?? this.depth)[frame];
    const amount = weights[this.clip.header.overheadSwitch ?? ''] ?? 0;
    if (amount <= 0 || amount >= 1) return value;
    const t = Math.min(1, Math.min(amount, 1 - amount) / 0.29);
    return value * (1 - t * t * (3 - 2 * t));
  }

  bend() {
    const { joints, now, real, dual, spans, bones, bind, arm, rest, points } = this;
    for (let i = 0; i < joints.length; i++) {
      const k = 12 * i;
      rotation(now, k, qa).multiply(qb.copy(joints[i].rest).conjugate());
      va.set(now[k + 3], now[k + 7], now[k + 11]).sub(vb.copy(joints[i].origin).applyQuaternion(qa));
      qa.toArray(real, 4 * i);
      qb.set(va.x / 2, va.y / 2, va.z / 2, 0).multiply(qa).toArray(dual, 4 * i);
    }
    for (let i = 0, c = 0; i < spans.length; i++) {
      const end = c + spans[i];
      let x = 0, y = 0, z = 0;
      if (arm[i]) {
        let rx = 0, ry = 0, rz = 0, rw = 0, dx = 0, dy = 0, dz = 0, dw = 0;
        for (; c < end; c++) {
          const b = 4 * bones[c];
          let w = bind[4 * c + 3];
          if (rx * real[b] + ry * real[b + 1] + rz * real[b + 2] + rw * real[b + 3] < 0) w = -w;
          rx += w * real[b];
          ry += w * real[b + 1];
          rz += w * real[b + 2];
          rw += w * real[b + 3];
          dx += w * dual[b];
          dy += w * dual[b + 1];
          dz += w * dual[b + 2];
          dw += w * dual[b + 3];
        }
        const length = Math.hypot(rx, ry, rz, rw) || 1;
        qa.set(rx / length, ry / length, rz / length, rw / length);
        va.fromArray(rest, 3 * i).applyQuaternion(qa);
        qb.set(dx / length, dy / length, dz / length, dw / length).multiply(qa.conjugate());
        x = va.x + 2 * qb.x;
        y = va.y + 2 * qb.y;
        z = va.z + 2 * qb.z;
      } else {
        for (; c < end; c++) {
          const k = 12 * bones[c];
          const bx = bind[4 * c];
          const by = bind[4 * c + 1];
          const bz = bind[4 * c + 2];
          const w = bind[4 * c + 3];
          x += now[k] * bx + now[k + 1] * by + now[k + 2] * bz + now[k + 3] * w;
          y += now[k + 4] * bx + now[k + 5] * by + now[k + 6] * bz + now[k + 7] * w;
          z += now[k + 8] * bx + now[k + 9] * by + now[k + 10] * bz + now[k + 11] * w;
        }
      }
      points[3 * i] = x;
      points[3 * i + 1] = y;
      points[3 * i + 2] = z;
    }
  }

  shade() {
    const { points: p, normals: n, triangles } = this;
    n.fill(0);
    for (let i = 0; i < triangles.length; i += 3) {
      const a = 3 * triangles[i];
      const b = 3 * triangles[i + 1];
      const c = 3 * triangles[i + 2];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      for (const k of [a, b, c]) {
        n[k] += x;
        n[k + 1] += y;
        n[k + 2] += z;
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      const length = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
      n[i] /= length;
      n[i + 1] /= length;
      n[i + 2] /= length;
    }
  }
}

// ---------- paint.ts ----------

function paintMuscles(skin, opacity, selected = 0) {
  const { triangles } = skin;
  const count = skin.points.length / 3;
  const weights = new Float32Array(count);
  const share = new Float32Array(count);
  let start = 0;
  skin.clip.header.counts.forEach((size, group) => {
    const visible = group > 0 && (selected === 0 || selected === group);
    const t = Math.min(1, Math.max(0, (visible ? (opacity[group - 1] ?? 0) : 0) / 0.8));
    const level = t === 0 ? 0 : 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3);
    for (let i = start; i < start + size; i++) {
      weights[triangles[i]] += level;
      share[triangles[i]]++;
    }
    start += size;
  });
  for (let i = 0; i < count; i++) {
    share[i] = 1 / Math.max(1, share[i]);
    weights[i] *= share[i];
  }
  const next = new Float32Array(count);
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < triangles.length; i += 3) {
      const sum = (weights[triangles[i]] + weights[triangles[i + 1]] + weights[triangles[i + 2]]) / 3;
      for (let j = 0; j < 3; j++) next[triangles[i + j]] += sum;
    }
    for (let i = 0; i < count; i++) weights[i] = next[i] * share[i];
    next.fill(0);
  }
  return weights;
}

function paintSpot(skin, region, radius) {
  const { points: p, triangles, clip } = skin;
  const count = p.length / 3;
  const distance = new Float32Array(count).fill(Infinity);
  let frontier = [];
  for (const side of ['L', 'R']) {
    if (clip.has(region + side)) frontier.push(...clip.array(region + side, Uint16Array));
  }
  if (!frontier.length) return null;
  for (const i of frontier) distance[i] = 0;
  const edges = Array.from({ length: count }, () => []);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.subarray(i, i + 3);
    edges[a].push(b);
    edges[b].push(c);
    edges[c].push(a);
  }
  while (frontier.length) {
    const next = [];
    for (const a of frontier) {
      for (const b of edges[a]) {
        const d = distance[a] + Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]);
        if (d < radius && d < distance[b]) {
          distance[b] = d;
          next.push(b);
        }
      }
    }
    frontier = next;
  }
  return distance.map((d) => Math.max(0, 1 - d / radius));
}

// ---------- index.ts (ExercisePlayer) ----------

const FOV = 6;
const GOOD = 0x03d173;
const BAD = 0xff2417;
const STEEL = [0xd4dcde, 0xbac1c2];
const ease = (t) => t * t * (3 - 2 * t);
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const up = new THREE.Vector3(0, 1, 0);
const head = new THREE.Vector3();
const tail = new THREE.Vector3();

function equipment(asset) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(asset.floats('normals'), 3));
  geometry.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1));
  let start = 0;
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i);
    start += asset.header.counts[i];
    return new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
  });
  return new THREE.Mesh(geometry, materials);
}

function primitive([shape, width, depth, color]) {
  const geometry =
    shape === 0
      ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24)
      : shape === 1
        ? new THREE.BoxGeometry()
        : new THREE.SphereGeometry(0.5, 24, 16);
  const roughness = STEEL.includes(color) ? 0.35 : 0.72;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness }));
  mesh.scale.set(width, 1, depth);
  return mesh;
}

function stretch(mesh, ends, at) {
  tail.set(ends[at], ends[at + 1], ends[at + 2]);
  head.set(ends[at + 3], ends[at + 4], ends[at + 5]);
  const length = tail.distanceTo(head);
  mesh.visible = length > 0.0001;
  if (!mesh.visible) return;
  mesh.position.lerpVectors(tail, head, 0.5);
  mesh.scale.y = length;
  mesh.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(length));
}

function place(mesh, at, i) {
  mesh.position.set(at[i], at[i + 1], at[i + 2]);
  mesh.quaternion.set(at[i + 3], at[i + 4], at[i + 5], at[i + 6]).normalize();
}

function surface(height) {
  const water = new THREE.MeshStandardMaterial({
    color: 0x4aa3d8,
    roughness: 0.15,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.3), water);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = height;
  mesh.renderOrder = 5;
  return mesh;
}

function floor(spots) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8];
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity})`);
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 512, 512);
  }
  const map = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export class ExercisePlayer {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.options = options || {};
    this.library = new Library((options.data || DATA_BASE).replace(/\/$/, ''));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    this.paint = {
      tint: { value: new THREE.Color() },
      bias: { value: 0 },
      gain: { value: 0 },
      most: { value: 0 },
    };
    this.accent = new THREE.Color();
    this.skins = new Map();
    this.loaded = null;
    this.request = null;
    this.raf = 0;
    this.last = 0;
    this.clock = 0;
    this.running = !still();
    this.weights = { good: 1 };
    this.change = null;
    this.move = null;
    this.home = null;
    this.opacity = [];
    this.muscle = 0;
    this.mistake = null;
    this.wrong = false;
    this.speed = 1;
    this.disposed = false;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.setColors(options.accent ?? 0xff5a4e, options.background ?? null);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c3cf, 1.5));
    for (const [strength, x, y, z] of [[2.1, -2.5, 5, 3.5], [0.9, 2, 2, -3], [0.5, 1, 0, 2]]) {
      const light = new THREE.DirectionalLight(0xffffff, strength);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotateSpeed = 1;
    this.controls.addEventListener('start', () => {
      this.move = null;
      this.controls.autoRotate = false;
    });
    this.controls.addEventListener('change', () => this.wake());
    this.size = new ResizeObserver(() => this.resize());
    this.size.observe(canvas);
    this.resize();
  }

  get playing() {
    return this.running;
  }

  get frame() {
    return Math.floor(this.clock);
  }

  get frames() {
    return this.loaded?.skin.frames ?? 0;
  }

  get fps() {
    return this.loaded?.skin.clip.header.fps ?? 30;
  }

  async load(id, sex = 'male', opacity = CLIP_SHARES[id] || []) {
    if (this.disposed) return false;
    this.request?.abort();
    const request = (this.request = new AbortController());
    const clip = await this.library.clip(id, sex, request.signal);
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header;
    const [bones, moving, fixed, texture, ...machine] = await Promise.all([
      this.library.rig(rig),
      prop ? this.library.equipment(prop) : null,
      stationary ? this.library.equipment(stationary) : null,
      this.texture(sex),
      ...[...pieces.map(([name]) => name), ...rigid].map((name) => this.library.equipment(name)),
    ]);
    if (request.signal.aborted || this.disposed) return false;
    const skin = new Skin(clip, bones);
    this.clear();

    const group = new THREE.Group();
    const body = new THREE.BufferGeometry();
    const count = skin.weld.length;
    for (const [name, size] of [['position', 3], ['normal', 3], ['paint', 1]]) {
      body.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
    }
    body.setAttribute('uv', new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true));
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1));
    const figure = new THREE.Mesh(body, this.skinMaterial(texture));
    figure.frustumCulled = false;
    group.add(figure);

    if (fixed) group.add(equipment(fixed));
    const props = [];
    if (moving) {
      const mesh = equipment(moving);
      const joints = skin.propJoints.length ? skin.propJoints : [null];
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]));
      group.add(...props.map(([, object]) => object));
    }
    const parts = [];
    for (const part of clip.header.parts ?? []) {
      const mesh = primitive(part);
      group.add(mesh);
      if (part.length === 4) parts.push(mesh);
      else stretch(mesh, part, 4);
    }
    machine.forEach((asset, i) => {
      const mesh = equipment(asset);
      if (i < pieces.length) place(mesh, pieces[i].slice(1), 0);
      group.add(mesh);
    });
    const turning = rigid.length ? group.children.slice(-rigid.length) : [];
    if (clip.header.water) group.add(surface(clip.header.water));
    if (clip.header.shadows && !clip.header.water) group.add(floor(clip.header.shadows));
    this.scene.add(group);
    this.loaded = { skin, group, body, props, parts, rigid: turning };

    this.clock = 0;
    this.last = 0;
    this.weights = { good: 1 };
    this.change = this.move = this.mistake = null;
    this.wrong = false;
    this.muscle = 0;
    this.opacity = opacity.map((o) => 0.8 * o);
    this.resize();
    this.home = this.view(clip.header.camera);
    this.controls.autoRotate = !still();
    this.look(this.home);
    this.draw();
    this.repaint();
    this.renderer.render(this.scene, this.camera);
    this.wake();
    return true;
  }

  play() {
    if (this.disposed) return;
    this.running = true;
    this.wake();
  }

  pause() {
    this.running = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.last = 0;
  }

  resetView() {
    if (!this.home || this.disposed) return;
    this.controls.autoRotate = !still();
    this.go(this.home);
    this.wake();
  }

  setColors(accent, background) {
    this.accent.set(accent);
    this.scene.background = background === null ? null : new THREE.Color(background);
    this.repaint();
    this.wake();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.request?.abort();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.size.disconnect();
    this.controls.dispose();
    this.clear();
    for (const skin of this.skins.values()) void skin.then((t) => t.dispose()).catch(() => {});
    this.skins.clear();
    this.renderer.dispose();
    if (typeof this.renderer.forceContextLoss === 'function') {
      try { this.renderer.forceContextLoss(); } catch (_) {}
    }
  }

  clear() {
    if (!this.loaded) return;
    this.scene.remove(this.loaded.group);
    this.loaded.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose();
        material.dispose();
      }
    });
    this.loaded = null;
  }

  texture(sex) {
    let skin = this.skins.get(sex);
    if (!skin) {
      skin = new THREE.TextureLoader().loadAsync(this.library.skin(sex)).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.needsUpdate = true;
        texture.anisotropy = 4;
        return texture;
      });
      skin.catch(() => this.skins.delete(sex));
      this.skins.set(sex, skin);
    }
    return skin;
  }

  skinMaterial(map) {
    const material = new THREE.MeshStandardMaterial({ map, color: 0xcad5e1, roughness: 0.6, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      for (const [name, uniform] of Object.entries(this.paint)) shader.uniforms['paint_' + name] = uniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float paint;\nvarying float vPaint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vPaint;\nuniform vec3 paint_tint;\nuniform float paint_bias, paint_gain, paint_most;',
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float mark = smoothstep(0.0, 1.0, clamp(paint_bias + vPaint * paint_gain, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, paint_tint, paint_most * mark);`,
        );
    };
    return material;
  }

  repaint() {
    if (!this.loaded) return;
    const { skin, body } = this.loaded;
    const radius = this.mistake && skin.clip.header.guides?.[this.mistake.id]?.radius;
    const spot = this.mistake && radius ? paintSpot(skin, this.mistake.region, radius) : null;
    const weights = spot ?? paintMuscles(skin, this.opacity, this.muscle);
    const { tint, bias, gain, most } = this.paint;
    if (spot) {
      tint.value.set(this.wrong ? BAD : GOOD);
      most.value = 0.9;
      bias.value = 0;
      gain.value = 1.2;
    } else {
      tint.value.copy(this.accent);
      most.value = 0.8;
      bias.value = 0;
      gain.value = 1;
    }
    const paint = body.getAttribute('paint');
    skin.weld.forEach((id, i) => paint.setX(i, weights[id]));
    paint.needsUpdate = true;
  }

  draw() {
    if (!this.loaded) return;
    const { skin, body, props, parts, rigid } = this.loaded;
    skin.pose(this.frame, this.weights);
    const position = body.getAttribute('position').array;
    const normal = body.getAttribute('normal').array;
    for (let i = 0; i < skin.weld.length; i++) {
      const k = 3 * skin.weld[i];
      for (let c = 0; c < 3; c++) {
        position[3 * i + c] = skin.points[k + c];
        normal[3 * i + c] = skin.normals[k + c];
      }
    }
    body.getAttribute('position').needsUpdate = true;
    body.getAttribute('normal').needsUpdate = true;
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar);
      else skin.hold(joint, object.position, object.quaternion);
    }
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i));
    rigid.forEach((part, i) => place(part, skin.places, 7 * i));
    this.options.onFrame?.(this.frame);
  }

  wake() {
    if (this.disposed) return;
    this.raf ||= requestAnimationFrame((time) => this.tick(time));
  }

  tick(time) {
    this.raf = 0;
    if (this.disposed) return;
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0);
    this.last = time;
    let stale = false;
    if (this.loaded) {
      if (this.change) {
        const change = this.change;
        change.time += dt;
        const t = Math.min(1, change.time / 0.6);
        this.weights = Object.fromEntries(Object.entries(change.from).map(([k, w]) => [k, w * (1 - ease(t))]));
        this.weights[change.to] = (this.weights[change.to] ?? 0) + ease(t);
        if (t === 1) {
          this.weights = { [change.to]: 1 };
          this.change = null;
        }
        stale = true;
      }
      if (this.move) {
        const move = this.move;
        move.time += dt;
        const t = ease(Math.min(1, move.time / 0.44));
        this.look({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance: move.from.distance + (move.to.distance - move.from.distance) * t,
        });
        if (t === 1) this.move = null;
      }
      if (this.running) {
        const before = this.frame;
        const rush = this.loaded.skin.rushes ? (this.weights.tempo ?? 0) : 0;
        this.clock = (this.clock + dt * this.fps * this.speed * (1 + rush)) % this.frames;
        stale ||= before !== this.frame;
      }
      if (stale) this.draw();
      if (this.running && !this.mistake && !this.move) this.controls.update(dt);
    }
    this.renderer.render(this.scene, this.camera);
    if (this.loaded && (this.running || this.change || this.move)) this.wake();
    else this.last = 0;
  }

  view({ center, from, height, width }) {
    const tall = Math.max(height, width / this.camera.aspect);
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    };
  }

  look({ target, from, distance }) {
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(from, distance);
    this.camera.lookAt(target);
  }

  go(to) {
    if (still()) return this.look(to);
    const from = this.camera.position.clone().sub(this.controls.target);
    const distance = from.length();
    this.move = { from: { target: this.controls.target.clone(), from: from.normalize(), distance }, to, time: 0 };
  }

  resize() {
    if (this.disposed) return;
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    const header = this.loaded?.skin.clip.header;
    if (header) {
      this.home = this.view(header.camera);
      const guide = this.mistake && header.guides?.[this.mistake.id];
      this.move = null;
      this.look(guide ? this.view(guide) : this.home);
    }
    this.wake();
  }
}

export function createFormPlayer(canvas, opts = {}) {
  return new ExercisePlayer(canvas, {
    data: opts.data || DATA_BASE,
    accent: opts.accent ?? 0xff5a4e,
    background: opts.background ?? 0x0d121c,
    onFrame: opts.onFrame,
  });
}
