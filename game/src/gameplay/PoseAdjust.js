import { MathUtils, Quaternion, Vector3 } from 'three';

/**
 * A live adjustment layer on top of the character's clips. After the AnimationMixer poses the
 * skeleton each frame, this rotates bones by small, named amounts (shoulders down, chin up…)
 * and can scale how far the arms and legs swing in the walk. It never edits the clips, so
 * "Reset" always gets the original animation back; settled values get baked into the clips.
 *
 * Rotations are given in the character's own space (left = +X, up = +Y, forward = +Z) and
 * mirrored for the right side, so one slider moves both shoulders the same way.
 */

// Final values from the Animation panel (Dec 2026). 0 / ×1 everywhere = the clips exactly as authored.
export const POSE_DEFAULTS = Object.freeze({
  chestLift: 0, // ° upper spine back (+) / hunch (−)
  lean: 10, // ° whole torso forward (+) / back (−)
  chinUp: 0, // ° head tilt back (+) / down (−)
  headTurn: 0, // ° head turn left (+) / right (−)
  shoulderDown: -5, // ° clavicles down (+) / up (−)
  shoulderBack: 2, // ° clavicles back (+) / forward (−)
  armsIn: 5.5, // ° upper arms toward the body (+) / out (−)
  elbowBend: 11.5, // ° forearms forward (+)
  wristIn: 6.5, // ° hands toward the body (+) / out (−)
  stanceWidth: 3.25, // ° legs apart (+) / together (−)
  rightShoulderDown: 0.5, // ° right clavicle only: down (+) / up (−), to level the shoulders
  armSwing: 0.5, // × walk upper-arm swing
  forearmSwing: 1, // × walk forearm swing
  legSwing: 1, // × walk leg swing
  walkLean: -7.5, // ° extra torso lean while walking only (− = more upright); the clip leans ~8°
  walkRightShoulderDown: 6, // ° walk only: right clavicle down (+), the walk lifts it ~1.6 cm more
  walkArmBack: 2.5, // ° walk only: shift the arm swing back (+) so the hands don't reach far forward
  fingerCurl: 10, // ° per joint: relaxed, slightly curled fingers
  curlGradient: 10, // ° extra curl toward the pinky
  thumbCurl: 0, // °
  fingerSpread: -2.5, // ° fingers apart (+) / together (−)
  walkShoulderBack: 7, // ° extra shoulders-back while walking only (matches the idle line)
});

// [bone, axis, sign for the left side]; the right side mirrors (sign × −1) where `mirror`.
const RULES = {
  chestLift: [['Spine', 'x', -1, false]],
  lean: [['Spine02', 'x', 1, false]],
  chinUp: [['Head', 'x', -1, false]],
  headTurn: [['Head', 'y', 1, false]],
  shoulderDown: [['LeftShoulder', 'z', -1, true]],
  shoulderBack: [['LeftShoulder', 'y', 1, true]],
  armsIn: [['LeftArm', 'z', -1, true]],
  elbowBend: [['LeftForeArm', 'x', -1, false]],
  wristIn: [['LeftHand', 'z', -1, true]],
  rightShoulderDown: [['RightShoulder', 'z', 1, false]],
  stanceWidth: [['LeftUpLeg', 'z', 1, true]],
};
// Walk-only offsets: same bones, scaled by how much the walk is blended in.
const WALK_RULES = {
  walkLean: [['Spine02', 'x', 1, false]],
  walkShoulderBack: [['LeftShoulder', 'y', 1, true]],
  walkArmBack: [['LeftArm', 'x', 1, false]],
  walkRightShoulderDown: [['RightShoulder', 'z', 1, false]],
};
const SWING = {
  armSwing: ['LeftArm', 'RightArm'],
  forearmSwing: ['LeftForeArm', 'RightForeArm'],
  legSwing: ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'],
};
// Sitting at the desk, blended in by `sitWeight`: [bone, axis, degrees], both sides alike
// (character space: +x rotation tips a downward limb backward, so thighs forward are −x).
// The body is lowered by the thigh's length separately (Player), so the hips land on the seat.
const SIT = [
  ['Spine02', 'x', 9], // lean in toward the screen
  ['Head', 'x', 7], // eyes down a touch
  ['LeftArm', 'x', -34], // upper arms forward
  ['RightArm', 'x', -34],
  ['LeftArm', 'z', -6], // ...and in toward the body
  ['RightArm', 'z', 6],
  ['LeftForeArm', 'x', -58], // forearms out to the keyboard
  ['RightForeArm', 'x', -58],
  ['LeftUpLeg', 'x', -88], // thighs level with the seat
  ['RightUpLeg', 'x', -88],
  ['LeftLeg', 'x', 90], // shins back down to the floor
  ['RightLeg', 'x', 90],
];
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const mirrorName = (n) => n.replace(/^Left/, 'Right');

const _qp = new Quaternion();
const _qa = new Quaternion();
const _qm = new Quaternion();

export class PoseAdjust {
  /** @param model gltf.scene  @param walkClip the Walk AnimationClip (for swing means) */
  constructor(model, walkClip) {
    this.model = model;
    this.values = { ...POSE_DEFAULTS };
    this.bones = new Map();
    model.traverse((o) => o.isBone && this.bones.set(o.name, o));
    // Mean local rotation of each swinging bone over the walk cycle: swing is scaled about it.
    this.means = new Map();
    for (const names of Object.values(SWING)) {
      for (const n of names) {
        const track = walkClip.tracks.find((t) => t.name === `${n}.quaternion`);
        if (track) this.means.set(n, meanQuaternion(track.values));
      }
    }
    // Bones in parent-before-child order, so model-space parents are already adjusted.
    this.order = [];
    model.traverse((o) => o.isBone && this.order.push(o.name));
    // The mixer only rewrites a bone when its animated value changes, so on still frames a bone
    // still holds last frame's adjusted rotation. Track clean/adjusted pairs to undo that first.
    const touched = new Set([...Object.values(SWING).flat()]);
    for (const rules of Object.values(RULES)) for (const [n] of rules) touched.add(n).add(mirrorName(n));
    for (const [n] of SIT) touched.add(n);
    this.#setupFingers();
    this.track = [...touched].filter((n) => this.bones.has(n))
      .map((n) => ({ bone: this.bones.get(n), base: new Quaternion(), out: null }));
  }

  // Fingers aren't animated by the clips, so each frame sets them from their rest rotation.
  // Axes are worked out once from the rest pose: curl = finger direction × palm normal (bends
  // toward the palm), spread = palm normal (signed away from the middle finger).
  #setupFingers() {
    const F = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
    this.fingers = [];
    this.model.updateMatrixWorld(true);
    const pos = (b) => b.getWorldPosition(new Vector3());
    for (const side of ['Left', 'Right']) {
      const get = (f, i) => this.bones.get(`${side}Hand${f}${i}`);
      if (!get('Middle', 1)) continue;
      const knuckle = (f) => pos(get(f, 1));
      const across = knuckle('Index').sub(knuckle('Pinky'));
      const mid = pos(get('Middle', 2)).sub(knuckle('Middle')).normalize();
      const n = new Vector3().crossVectors(across, mid).normalize();
      if (n.y > 0) n.negate(); // palms face down in the rest T-pose
      F.forEach((f, fi) => {
        const bs = [1, 2, 3].map((i) => get(f, i));
        const ps = bs.map(pos);
        ps.push(ps[2].clone().add(ps[2].clone().sub(ps[1])));
        const toMid = knuckle(f).sub(knuckle('Middle'));
        bs.forEach((b, j) => {
          const d = ps[j + 1].clone().sub(ps[j]).normalize();
          const qw = b.getWorldQuaternion(new Quaternion()).invert();
          const curl = new Vector3().crossVectors(d, n).normalize().applyQuaternion(qw);
          const spreadSign = Math.sign(new Vector3().crossVectors(n, d).dot(toMid)) || 0;
          this.fingers.push({
            bone: b, rest: b.quaternion.clone(), finger: f, fi, joint: j,
            curl, spread: n.clone().applyQuaternion(qw), spreadSign,
          });
        });
      });
    }
  }

  #poseFingers() {
    const v = this.values;
    const CURL = [1, 1.15, 0.8]; // proximal, middle, tip
    const THUMB = [0.5, 1, 1];
    const SPREAD = { Index: 1, Middle: 0, Ring: 0.6, Pinky: 1.2, Thumb: 0 };
    for (const f of this.fingers) {
      const deg = f.finger === 'Thumb'
        ? v.thumbCurl * THUMB[f.joint]
        : (v.fingerCurl + v.curlGradient * ((f.fi - 1) / 3)) * CURL[f.joint];
      f.bone.quaternion.copy(f.rest);
      if (f.joint === 0 && v.fingerSpread) {
        _qa.setFromAxisAngle(f.spread, MathUtils.degToRad(v.fingerSpread * SPREAD[f.finger] * f.spreadSign));
        f.bone.quaternion.multiply(_qa);
      }
      _qa.setFromAxisAngle(f.curl, MathUtils.degToRad(deg));
      f.bone.quaternion.multiply(_qa);
    }
  }

  /** Rotation of `node`'s parent relative to the model root (product of local rotations). */
  #parentModelQ(node, out) {
    out.identity();
    for (let p = node.parent; p && p !== this.model; p = p.parent) out.premultiply(p.quaternion);
    return out;
  }

  #rotate(bone, axis, deg) {
    if (!deg) return;
    this.#parentModelQ(bone, _qp);
    _qa.setFromAxisAngle(AXES[axis], MathUtils.degToRad(deg));
    // local' = parentQ⁻¹ · axisQ · parentQ · local
    _qm.copy(_qp).invert().multiply(_qa).multiply(_qp);
    bone.quaternion.premultiply(_qm);
  }

  /**
   * Call right after mixer.update(). `walkWeight` 0..1 scales the swing controls;
   * `sitWeight` 0..1 blends in the seated pose.
   */
  apply(walkWeight, sitWeight = 0) {
    for (const t of this.track) {
      if (t.out && t.bone.quaternion.equals(t.out)) t.bone.quaternion.copy(t.base); // mixer skipped it
      t.base.copy(t.bone.quaternion);
    }
    this.#adjust(walkWeight);
    if (sitWeight > 0.001) {
      const jobs = SIT.filter(([n]) => this.bones.has(n)).sort((a, b) => this.order.indexOf(a[0]) - this.order.indexOf(b[0]));
      for (const [name, axis, deg] of jobs) this.#rotate(this.bones.get(name), axis, deg * sitWeight);
    }
    this.#poseFingers();
    for (const t of this.track) (t.out ??= new Quaternion()).copy(t.bone.quaternion);
  }

  #adjust(walkWeight) {
    const v = this.values;
    for (const [key, names] of Object.entries(SWING)) {
      const k = 1 + (v[key] - 1) * walkWeight;
      if (Math.abs(k - 1) < 1e-4) continue;
      for (const n of names) {
        const b = this.bones.get(n);
        const m = this.means.get(n);
        if (b && m) b.quaternion.slerpQuaternions(m, b.quaternion.clone(), k);
      }
    }
    // Offsets, applied in skeleton order (parents first).
    const jobs = [];
    for (const [key, rules] of [...Object.entries(RULES), ...Object.entries(WALK_RULES)]) {
      const deg = (v[key] ?? 0) * (key in WALK_RULES ? walkWeight : 1);
      if (!deg) continue;
      for (const [name, axis, sign, mirror] of rules) {
        jobs.push([name, axis, sign * deg]);
        if (mirror) jobs.push([mirrorName(name), axis, -sign * deg]);
        else if (name.startsWith('Left')) jobs.push([mirrorName(name), axis, sign * deg]);
      }
    }
    jobs.sort((a, b) => this.order.indexOf(a[0]) - this.order.indexOf(b[0]));
    for (const [name, axis, deg] of jobs) {
      const b = this.bones.get(name);
      if (b) this.#rotate(b, axis, deg);
    }
  }
}

function meanQuaternion(values) {
  const sum = new Quaternion(0, 0, 0, 0);
  const first = new Quaternion().fromArray(values, 0);
  const q = new Quaternion();
  for (let i = 0; i < values.length; i += 4) {
    q.fromArray(values, i);
    const s = q.dot(first) < 0 ? -1 : 1; // keep every sample in the same hemisphere
    sum.set(sum.x + q.x * s, sum.y + q.y * s, sum.z + q.z * s, sum.w + q.w * s);
  }
  return sum.normalize();
}
