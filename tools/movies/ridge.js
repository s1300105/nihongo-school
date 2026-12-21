import * as T from "three";
const v = (...xyz) => new T.Vector3(...xyz);
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
const tau = 2 * Math.PI;

function path(group, kit, town, summer) {
  function ground(x, z) {
    const side = smooth(Math.abs(x), 1.45, 7);
    return (
      (z < 0
        ? -Math.pow(-z, 1.55) * 0.225
        : -0.093 * z + Math.max(0, z - 10) ** 1.35 * 0.17) +
      side *
        (0.3 * Math.abs(x) +
          0.64 * Math.sin(x * 0.8 + z * 0.27) +
          0.32 * Math.cos(z * 0.87))
    );
  }
  const geo = new T.PlaneGeometry(46, 48, 160, 190);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 7);
  const pos = geo.attributes.position,
    colors = [];
  const trail = new T.Color(0xd7af7a),
    moss = new T.Color(town === 8 ? 0x9aaa52 : 0x91bb50);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    pos.setY(i, ground(x, z));
    const c = trail
      .clone()
      .lerp(moss, smooth(Math.abs(x - 0.09 * Math.sin(z)), 1.22, 2.48))
      .multiplyScalar(
        0.97 + 0.018 * Math.sin(x * 2 + z) + 0.044 * Math.random(),
      );
    colors.push(...c.toArray());
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const hill = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  hill.receiveShadow = true;
  group.add(hill);
  const kinds = summer
    ? ["pine", "cedar", "pine", "pine"]
    : ["cedar", "pine", "maple", town === 6 ? "maple" : "cherry"];
  const sets = new Map();
  for (let i = 0; i < 540; i++) {
    const x = (Math.random() - 0.5) * 42,
      z = Math.random() * 35 - 6;
    if (
      Math.abs(x) < 3.35 ||
      Math.hypot(x, z) < 6.8 ||
      (z < 2 && Math.abs(x) < 9)
    )
      continue;
    const id = kinds[Math.floor(Math.random() ** 1.7 * 4)] + "__" + (i % 3);
    const tree =
      kit.getObjectByName(id) ||
      kit.getObjectByName("cedar__0") ||
      kit.getObjectByName("pine__0");
    const size = 0.72 + Math.random() * 0.83;
    tree.traverse((part) => {
      if (!part.isMesh) return;
      if (!sets.has(part)) sets.set(part, []);
      sets.get(part).push(
        new T.Matrix4()
          .makeRotationY(i * 2.4)
          .scale(v(size, size, size))
          .setPosition(x, ground(x, z) - 0.11, z)
          .multiply(part.matrixWorld),
      );
    });
  }
  for (const [part, matrices] of sets) {
    const trees = new T.InstancedMesh(
      part.geometry,
      part.material,
      matrices.length,
    );
    matrices.forEach((m, i) => trees.setMatrixAt(i, m));
    trees.castShadow = trees.receiveShadow = true;
    group.add(trees);
  }
  return ground;
}

function accents(group, town, summer) {
  const flecks = [];
  const springGate = town === 1 && !summer;
  const glow = summer ? town >= 6 : town === 5 || town === 7;
  const mat = new T.MeshStandardMaterial({
    color: glow ? 0xffd986 : summer || town === 4 ? 0xc2dc76 : 0xffc5dc,
    emissive: glow ? 0xffb342 : 0x100808,
    emissiveIntensity: glow ? 2 : 1,
    side: T.DoubleSide,
  });
  for (let i = 0; i < (springGate ? 240 : 75); i++) {
    const m = new T.Mesh(
      new T.SphereGeometry(springGate ? 0.052 : 0.019, 6, 4),
      mat,
    );
    m.scale.set(1, 0.31, 0.56);
    group.add(m);
    flecks.push([
      m,
      Math.random() * 18 - 9,
      Math.random() * 8,
      Math.random() * 20 - 10,
    ]);
  }
  const birds = [];
  for (let i = 0; i < 4; i++) {
    const pair = new T.Group();
    group.add(pair);
    for (const side of [-1, 1]) {
      const wing = new T.Mesh(
        new T.SphereGeometry(0.12, 8, 5),
        new T.MeshBasicMaterial({ color: 0x524744 }),
      );
      wing.geometry.scale(1, 0.12, 0.38).translate(side * 0.116, 0, 0);
      pair.add(wing);
    }
    birds.push(pair);
  }
  return (f) => {
    const t = f / 30;
    for (const [m, x, y, z] of flecks) {
      m.visible = summer || town !== 6;
      m.position.set(
        x + 0.65 * t - 3,
        y + 0.3 * Math.sin(t * 2 + x) - (glow ? 0 : 0.49 * t),
        z,
      );
      m.rotation.set(x + t, z, t * 3 + y);
    }
    birds.forEach((p, i) => {
      p.visible = f >= 240;
      p.position.set(
        -9 + (f - 240) * 0.34 - i * 1.1,
        1 + i * 0.38 + Math.sin(t * 5 + i) * 0.2,
        -17 - i * 2,
      );
      p.children.forEach(
        (m, j) => (m.rotation.z = (j ? 1 : -1) * 0.72 * Math.sin(t * 18 + i)),
      );
    });
  };
}

export function stage(
  scene,
  camera,
  actor,
  kit,
  peak,
  aim,
  town,
  gesture,
  farewell,
  summer,
) {
  const group = new T.Group();
  scene.add(group);
  group.position.set(...peak);
  const target = v(...aim).sub(group.position);
  group.rotation.y = Math.atan2(-target.x, -target.z);
  group.updateMatrixWorld();
  const far = group.worldToLocal(v(...aim));
  kit.updateMatrixWorld(true);
  // At the rank boundary the actor walks on the actual summit and pier.
  const crossing = town === 1;
  const height = crossing
      ? (_, z) => (summer ? 0 : z * (0.14 - 0.009 * z))
      : path(group, kit, town, summer),
    wind = accents(group, town, summer);
  const hero = actor.scene;
  const pivot = new T.Group();
  group.add(pivot);
  pivot.add(hero);
  hero.rotation.y = Math.PI;
  const faces = [];
  hero.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    m.frustumCulled = false;
    if (m.morphTargetDictionary) faces.push(m);
  });
  const mixer = new T.AnimationMixer(hero);
  const actions = Object.fromEntries(
    actor.animations.map((clip) => [clip.name, mixer.clipAction(clip).play()]),
  );
  const head = hero.getObjectByName("head");
  const paws = [];
  hero.traverse((o) => {
    if (o.isBone && o.name.startsWith("arm")) paws.push(o);
  });
  if (paws.length !== 2) throw Error("Missing arm bones");
  // The mixer skips writes for unchanged tracks. Restore the unmodified
  // pose before sampling so procedural offsets never compound during a hold.
  const baseHead = head.quaternion.clone();
  const basePaws = paws.map((paw) => paw.position.clone());
  // Different glances on the approach: shrine, breeze, lights, rain, steam, summit.
  const [yaw, pitch, tilt] = {
    1: [-0.18, 0.17, 0.04],
    2: [0.21, 0.16, -0.11],
    3: [-0.32, 0.13, 0.04],
    4: [0.27, -0.17, -0.13],
    5: [-0.19, -0.23, 0.12],
    6: [0.12, -0.29, -0.09],
    7: [0.32, 0.1, 0.15],
    8: [-0.28, -0.21, -0.08],
  }[town];
  const fill = new T.PointLight(0xffedcf, 3, 5);
  group.add(fill);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.05, 0.72),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;void main(){gl_FragColor=vec4(.09,.05,.02,.34*pow(max(0.,1.-dot(p,p)),2.));}",
    }),
  );
  group.add(shadow);
  shadow.rotation.x = -Math.PI / 2 - 0.092;
  if (crossing) shadow.rotation.x = -Math.PI / 2 + (summer ? 0 : 0.14);
  function animate(f) {
    const walk = 1 - smooth(f, 108, 122),
      surprise = smooth(f, 170, 174) * (1 - smooth(f, 187, 198));
    const reaction = smooth(f, 187, 198) * (1 - smooth(f, 236, 244)),
      end = smooth(f, 242, 248);
    for (const action of Object.values(actions)) action.setEffectiveWeight(0);
    function play(name, weight, time) {
      const a = actions[name];
      a.time = Math.min(time, a.getClip().duration - 0.0001);
      a.setEffectiveWeight(weight);
    }
    play(
      "idle",
      Math.max(0, 1 - walk - surprise - reaction - end),
      (f % 90) / 30,
    );
    play("walk", walk, (f % 24) / 24);
    play("surprise", surprise, Math.max(0, f - 172) / 30);
    play(
      gesture,
      reaction,
      actions[gesture].getClip().duration * smooth(f, 187, 243),
    );
    play(
      farewell,
      end,
      (actions[farewell].getClip().duration * Math.max(0, f - 244)) / 56,
    );
    head.quaternion.copy(baseHead);
    paws.forEach((paw, i) => paw.position.copy(basePaws[i]));
    mixer.update(0);
    baseHead.copy(head.quaternion);
    paws.forEach((paw, i) => basePaws[i].copy(paw.position));
    // Keep the rounded hands touching the silhouette, including the raised pointing hand.
    for (const paw of paws) {
      const high = smooth(paw.position.y, 0.39, 0.79);
      paw.position.x *= 1 - high * 0.19;
      paw.position.y -= high * 0.09;
    }
    const glance = smooth(f, 18, 43) * (1 - smooth(f, 55, 86));
    head.rotation.x += pitch * glance;
    head.rotation.y += yaw * glance;
    head.rotation.z += tilt * glance;
    head.rotation.y +=
      0.14 * Math.sin(town + f * 0.066) * walk +
      0.19 * Math.sin(f * 0.079 + town) * reaction;
    head.rotation.z += 0.07 * Math.sin(f * 0.075 + town) * reaction;
    const o = smooth(f, 171, 176) * (1 - smooth(f, 190, 199));
    for (const m of faces) {
      const d = m.morphTargetDictionary;
      m.morphTargetInfluences[d.mouth_o] = o;
      m.morphTargetInfluences[d.mouth_a] =
        (gesture === "bow" ? 0 : 0.59) * reaction + 0.56 * end;
    }
  }

  // Average orientations symmetrically to soften fast nods without delaying
  // the gesture or changing the timing of the score.
  const poses = Array.from({ length: 301 }, (_, f) => {
    animate(f);
    return head.quaternion.clone();
  });
  const turns = poses.map((pose, f) => {
    if (f < 187) return pose;
    const q = pose.clone();
    const radius = gesture === "nod" && f < 240 ? 5 : 3;
    let total = radius + 1;
    for (let i = 1; i <= radius; i++) {
      const weight = radius + 1 - i;
      const mid = poses[f - i].clone().slerp(poses[Math.min(300, f + i)], 0.5);
      total += 2 * weight;
      q.slerp(mid, (2 * weight) / total);
    }
    return q;
  });

  // Stop a render if a pose snaps between consecutive frames.
  let maxTurn = 0,
    fullMax = 0;
  for (let f = 1; f < turns.length; f++) {
    const degrees = T.MathUtils.radToDeg(turns[f - 1].angleTo(turns[f]));
    fullMax = Math.max(fullMax, degrees);
    if (f >= 187) maxTurn = Math.max(maxTurn, degrees);
    if (!Number.isFinite(degrees) || degrees > 5)
      throw Error(`Head turn at town ${town}, frame ${f}: ${degrees} degrees`);
  }

  console.info(`Town ${town} head turn (all): ${fullMax.toFixed(3)} deg`);
  console.info(`Town ${town} head turn (187-300): ${maxTurn.toFixed(2)} deg`);
  return (f) => {
    const tall = camera.aspect < 1;
    const z =
      crossing && !summer
        ? (52 - f) * 0.025
        : f < 106
          ? 0.12 + (106 - f) * 0.02
          : 0.12 * (1 - smooth(f, 106, 118));
    const y = height(0, z);
    pivot.position.set(0, y, z);
    shadow.position.set(0, y + 0.012, z);
    animate(f);
    head.quaternion.copy(turns[f]);
    wind(f);
    let eye, look, fov;
    const close = f < 90 || (f >= 165 && f < 240);
    if (crossing && f < 39) {
      eye = v(-1.25, 3.15, 10.45);
      look = v(0, 3.07, 0);
      fov = tall ? 72 : 46;
    } else if (crossing && f < 90) {
      // Hold the gateposts in frame while the kappa walks under the lintel.
      eye = v(tall ? -0.45 : -0.7, 1.06, 3.56);
      look = v(0, 0.56, -0.15);
      fov = tall ? 54 : 39;
    } else if (crossing && f < 165) {
      const t = smooth(f, 84, 172);
      eye = v(-8.1, 8.1 - 1.25 * t, 12.5);
      look = v(1.4, 0.48, 0.15);
      fov = tall ? 61 : 42;
    } else if (crossing && f >= 240) {
      eye = v(-0.78, 1.32, 3.55);
      look = v(0, 0.62, -3);
      fov = tall ? 61 : 38;
    } else if (f < 90) {
      const t = f / 90;
      eye = v(1.84 - 0.29 * t, y + 0.47, z - 3.3 + 0.32 * t);
      look = v(0, y + 0.53, z);
      fov = tall ? 45 : 30;
    } else if (f < 165) {
      const t = smooth(f, 90, 165);
      eye = v(-0.57 + 0.21 * t, 0.84 + 2.8 * t, 2.68 - 0.83 * t);
      look = v(0, 0.88, -3)
        .lerp(v(0, -1.4, -10), smooth(f, 90, 125))
        .lerp(far, smooth(f, 125, 165));
      fov = (tall ? 55 : 36) - t * (tall ? 9 : 9);
    } else if (f < 240) {
      eye = crossing
        ? v(0.53, 0.61, -2.49)
        : v(-0.34, 0.61, -2.57 + (0.14 * (f - 165)) / 75);
      look = v(0, 0.56, 0);
      fov = tall ? 56 : 30;
    } else {
      const t = smooth(f, 240, 300);
      eye = v(-1.17, 4.4 + t, 7 + t * 2);
      look = v(0, -7 - t, -29 - t * 4);
      fov = tall ? 59 : 43;
    }
    fill.position.set(1.18, y + 1.65, z - 1.85);
    fill.intensity = close ? (town === 4 ? 2.5 : 4.2) : 1.5;
    camera.position.copy(group.localToWorld(eye));
    camera.lookAt(group.localToWorld(look));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    return close
      ? camera.position.distanceTo(group.localToWorld(v(0, y + 0.52, z)))
      : 0;
  };
}
