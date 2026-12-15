/* 16b-estate.js - a hypothetical, fully landscaped plot drawn around the finished house. Phone flow, 3D step only.
   PURELY VISUAL. It never reads or writes S.plot, S.land, setbacks or the feasibility gate, so it cannot restrict the floor plan:
   the plot is laid out AROUND the house that the plan produced (house footprint in, plot out), not the other way round.
   Loaded as a classic script; 16-three-view.js calls window.IdrawEstate.build(...) and removes the group again for every PDF/PNG render.

   Layout logic (all in a frame whose +z points from the house to the street, so it works whatever way the house faces):
   - the plot is the footprint plus a front setback for drive and walk, a rear strip, and side strips wide enough for the drive;
   - the drive runs down the side AWAY from the entrance so the front door keeps a clear approach, the walk runs door -> street;
   - big shade trees go on the sunny side (the editor's sun is fixed), never in front of the door or on the drive;
   - a privacy row of slim evergreens closes the rear, flowering trees mark the street corners, a fruit tree takes a rear corner,
     a small kitchen garden sits on the shady rear side, planting beds flank the walk.
   Trees are rejection-sampled against keep-out zones (house, drive, walk, beds) so nothing collides; a fixed seed keeps the layout stable. */
(function () {
  /* ---- the car: public/idraw/models/accord.glb, parsed by hand (three r128 ships no GLTFLoader). Loaded once, then shared by every build(). ---- */
  let CAR = null, carState = 0;
  const CAR_LEN = 4.9, CAR_PAINT = "#27466f";
  function loadCar() {
    if (carState || !window.THREE) return;
    carState = 1;
    fetch("/idraw/models/accord.glb").then((r) => r.arrayBuffer()).then((buf) => {
      const T = window.THREE, dv = new DataView(buf), jl = dv.getUint32(12, true),
        J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 20 + jl + 8,
        SZ = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3 },
        read = (ai) => {
          const a = J.accessors[ai], v = J.bufferViews[a.bufferView], n = NC[a.type], sz = SZ[a.componentType],
            st = v.byteStride || n * sz, o = bin + (v.byteOffset || 0) + (a.byteOffset || 0),
            out = a.componentType === 5126 ? new Float32Array(a.count * n) : a.componentType === 5125 ? new Uint32Array(a.count * n) : new Uint16Array(a.count * n);
          for (let i = 0; i < a.count; i++)
            for (let k = 0; k < n; k++) {
              const q = o + i * st + k * sz;
              out[i * n + k] = a.componentType === 5126 ? dv.getFloat32(q, true) : a.componentType === 5125 ? dv.getUint32(q, true) : dv.getUint16(q, true);
            }
          return out;
        },
        mats = J.materials.map((m, i) => {
          const pb = m.pbrMetallicRoughness || {}, c = pb.baseColorFactor, nm = m.name;
          const col = nm === "paint" ? CAR_PAINT : nm === "vehicle_generic_tyrewallblack" ? "#141414" : c ? new T.Color(c[0], c[1], c[2]).getStyle() : "#888888";
          const o = { color: col, roughness: pb.roughnessFactor == null ? 0.6 : pb.roughnessFactor, metalness: pb.metallicFactor == null ? 0 : pb.metallicFactor };
          if (nm === "glass") { o.transparent = true; o.opacity = 0.78; o.roughness = 0.1; }
          return new T.MeshStandardMaterial(o);
        }),
        geos = {}, grp = new T.Group();
      J.nodes.forEach((nd) => {
        const pr = J.meshes[nd.mesh].primitives[0], key = pr.attributes.POSITION + "/" + pr.indices;
        if (!geos[key]) {
          const ge = new T.BufferGeometry();
          ge.setAttribute("position", new T.BufferAttribute(read(pr.attributes.POSITION), 3));
          if (pr.attributes.NORMAL != null) ge.setAttribute("normal", new T.BufferAttribute(read(pr.attributes.NORMAL), 3));
          ge.setIndex(new T.BufferAttribute(read(pr.indices), 1));
          if (pr.attributes.NORMAL == null) ge.computeVertexNormals();
          ge.dispose = function () {};   /* shared by every build: never freed */
          geos[key] = ge;
        }
        const m = new T.Mesh(geos[key], mats[pr.material]);
        if (nd.translation) m.position.fromArray(nd.translation);
        if (nd.rotation) m.quaternion.fromArray(nd.rotation);
        if (nd.scale) m.scale.fromArray(nd.scale);
        m.castShadow = true; m.receiveShadow = true;
        grp.add(m);
      });
      CAR = grp; carState = 2;
      planKey = "";
      try { if (typeof draw === "function") draw(); } catch (e) {}
    }).catch((e) => { carState = 3; /* car model failed to load */ });
  }
  function build(T, o) {
    const { sc, M, b, cx, cz, ent, sun } = o;
    let seed = 7;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    /* ---- local frame: +z = towards the street (the entrance's outward normal), origin = house centre ---- */
    const th = Math.atan2(ent.nx, ent.ny),
      co = Math.cos(th),
      si = Math.sin(th),
      toL = (x, z) => [(x - cx) * co - (z - cz) * si, (x - cx) * si + (z - cz) * co],
      cs = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map((p) => toL(p[0], p[1])),
      hx0 = Math.min(...cs.map((c) => c[0])),
      hx1 = Math.max(...cs.map((c) => c[0])),
      hz0 = Math.min(...cs.map((c) => c[1])),
      hz1 = Math.max(...cs.map((c) => c[1])),
      hcx = (hx0 + hx1) / 2;

    let X0 = hx0 - 5.8,
      X1 = hx1 + 5.8;
    if (X1 - X0 < 17) {
      X0 = hcx - 8.5;
      X1 = hcx + 8.5;
    }
    const Z0 = hz0 - 7,
      Z1 = hz1 + 9.5,
      PW = X1 - X0,
      PD = Z1 - Z0,
      PX = (X0 + X1) / 2,
      PZ = (Z0 + Z1) / 2;

    const [exl, ezl0] = toL(ent.ex, ent.ey),
      ez = Math.min(ezl0, Z1 - 1),
      driveSide = exl <= hcx ? 1 : -1,
      DW = 3,
      driveX = driveSide > 0 ? hx1 + 2.6 : hx0 - 2.6,
      zEnd = Math.max(hz0 + 1, hz1 - 7),
      sunL = sun ? [sun[0] * co - sun[1] * si, sun[0] * si + sun[1] * co] : [1, 1],
      sunSide = sunL[0] >= 0 ? 1 : -1;

    const g = new T.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = th;
    sc.add(g);
    const put = (m, cast, recv) => {
      m.castShadow = !!cast;
      m.receiveShadow = recv !== false;
      g.add(m);
      return m;
    };
    const flat = (w, d, x, z, y, mat) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      return put(m, false, true);
    };
    const box = (w, h, d, x, y, z, mat, cast) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y + h / 2, z);
      return put(m, cast, true);
    };
    const tex = (w, h, draw, rx, ry) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d"));
      const t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 4;
      return t;
    };

    /* ---- lawn with mowing stripes, pavement, road ---- */
    const grass = tex(
      64,
      128,
      (x) => {
        x.fillStyle = "#7fae5a";
        x.fillRect(0, 0, 64, 64);
        x.fillStyle = "#74a552";
        x.fillRect(0, 64, 64, 64);
        for (let i = 0; i < 420; i++) {
          x.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,40,0,.08)";
          x.fillRect(rnd() * 64, rnd() * 128, 1.6, 1.6);
        }
      },
      PW / 2,
      PD / 2.4,
    );
    flat(PW, PD, PX, PZ, 0.006, M("#ffffff", { map: grass, roughness: 1 }));

    const RW = PW + 60,
      road = tex(
        128,
        64,
        (x) => {
          x.fillStyle = "#6d7074";
          x.fillRect(0, 0, 128, 64);
          x.fillStyle = "#e9e4d2";
          x.fillRect(0, 30, 64, 4);
        },
        RW / 4,
        1,
      );
    flat(RW, 6, PX, Z1 + 5.1, 0.006, M("#ffffff", { map: road, roughness: 0.95 }));
    flat(RW, 1.6, PX, Z1 + 1.1, 0.012, M("#d3cdbf"));
    box(RW, 0.14, 0.18, PX, 0, Z1 + 2.0, M("#bdb8ab"));

    /* ---- drive and walk (block paving) ---- */
    const pave = (w, l) =>
      M("#ffffff", {
        roughness: 0.9,
        map: tex(
          64,
          64,
          (x) => {
            x.fillStyle = "#d6d0c1";
            x.fillRect(0, 0, 64, 64);
            x.strokeStyle = "#b9b2a0";
            x.lineWidth = 3;
            x.strokeRect(0, 0, 64, 64);
          },
          w / 0.5,
          l / 0.5,
        ),
      });
    const dL = Z1 + 2.0 - zEnd;
    flat(DW, dL, driveX, (zEnd + Z1 + 2.0) / 2, 0.018, pave(DW, dL));
    const wL = Z1 + 1.9 - ez;
    flat(1.5, wL, exl, (ez + Z1 + 1.9) / 2, 0.018, pave(1.5, wL));

    /* ---- hedge round the plot, with gaps for the walk and the drive ---- */
    const hedgeMat = M("#44763a", { roughness: 1 }),
      postMat = M("#e6e0d2");
    const hedgeX = (xa, xb, z) => box(xb - xa, 1.05, 0.55, (xa + xb) / 2, 0, z, hedgeMat, true);
    const hedgeZ = (za, zb, x) => box(0.55, 1.05, zb - za, x, 0, (za + zb) / 2, hedgeMat, true);
    hedgeX(X0 - 0.27, X1 + 0.27, Z0);
    hedgeZ(Z0, Z1, X0);
    hedgeZ(Z0, Z1, X1);
    const gaps = [[exl - 0.95, exl + 0.95], [driveX - 1.7, driveX + 1.7]].sort((a, c) => a[0] - c[0]);
    let cur = X0 - 0.27;
    gaps.forEach(([a, c]) => {
      if (a > cur) hedgeX(cur, a, Z1);
      cur = Math.max(cur, c);
      box(0.3, 1.3, 0.3, a, 0, Z1, postMat, true);
      box(0.3, 1.3, 0.3, c, 0, Z1, postMat, true);
    });
    if (cur < X1 + 0.27) hedgeX(cur, X1 + 0.27, Z1);

    /* ---- keep-out zones (local rects: x0,x1,z0,z1) that trees, tufts and beds must respect ---- */
    const zones = {
      house: [hx0 - 0.5, hx1 + 0.5, hz0 - 0.5, hz1 + 0.5],
      drive: [driveX - DW / 2, driveX + DW / 2, zEnd, Z1 + 2.1],
      walk: [exl - 0.75, exl + 0.75, ez, Z1 + 2.0],
      beds: [],
    };
    const inR = (x, z, r, m) => x > r[0] - m && x < r[1] + m && z > r[2] - m && z < r[3] + m;
    const hit = (x, z, mHouse, mOther) =>
      inR(x, z, zones.house, mHouse) ||
      inR(x, z, zones.drive, mOther) ||
      inR(x, z, zones.walk, mOther) ||
      zones.beds.some((r) => inR(x, z, r, mOther));

    /* ---- planting beds flanking the walk (soil + shrubs + flowers) ---- */
    const soil = M("#5b4632", { roughness: 1 }),
      shrub = M("#5a9447", { roughness: 1, flatShading: true }),
      flowers = [];
    [-1, 1].forEach((s) => {
      const bx = exl + s * 1.55,
        za = ez + 1.2,
        zb = Math.min(ez + 6.2, Z1 - 1.2);
      if (zb - za < 1.5 || Math.abs(bx - driveX) < DW / 2 + 0.6) return;
      zones.beds.push([bx - 0.45, bx + 0.45, za, zb]);
      /* (beds removed: no soil, shrubs or flowers drawn; keep-out zone and random draws stay so the rest of the garden is unchanged) */
      for (let z = za + 0.5; z < zb - 0.2; z += 1.0) rnd();
      for (let i = 0; i < (zb - za) * 6; i++) { rnd(); rnd(); rnd(); }
    });

    /* ---- kitchen garden on the shady rear side ---- */
    const crop = M("#6fae4f", { roughness: 1, flatShading: true });
    for (let i = 0; i < 3; i++) {
      const bxc = sunSide > 0 ? X0 + 2.6 + i * 3.2 : X1 - 2.6 - i * 3.2,
        bzc = hz0 - 3.0;
      zones.beds.push([bxc - 1.3, bxc + 1.3, bzc - 0.55, bzc + 0.55]);
      /* (kitchen-garden beds removed; the keep-out zone stays so the other trees do not move) */
    }

    /* ---- trees ---- */
    const trees = [],
      okTree = (x, z, r) =>
        x > X0 + 0.9 &&
        x < X1 - 0.9 &&
        z > Z0 + 0.9 &&
        z < Z1 - 1.0 &&
        !hit(x, z, r * 0.9 + 0.5, 0.6 + r * 0.5) &&
        trees.every((t) => Math.hypot(t.x - x, t.z - z) > (t.r + r) * 0.9);
    const placeIn = (kind, r, [xa, xb, za, zb], tries) => {
      for (let i = 0; i < (tries || 60); i++) {
        const x = xa + rnd() * (xb - xa),
          z = za + rnd() * (zb - za);
        if (okTree(x, z, r)) return trees.push({ kind, r, x, z });
      }
    };
    const placeAt = (kind, r, x, z) => okTree(x, z, r) && trees.push({ kind, r, x, z });

    // shade trees on the sunny side: lateral strip, or the rear if the drive already occupies that side
    const shadeRegion =
      driveSide !== sunSide
        ? sunSide > 0
          ? [hx1 + 2.6, X1 - 1.0, hz0 + 1, hz1 - 3.5]
          : [X0 + 1.0, hx0 - 2.6, hz0 + 1, hz1 - 3.5]
        : sunSide > 0
          ? [hcx + 1, X1 - 4, Z0 + 2, hz0 - 2.2]
          : [X0 + 4, hcx - 1, Z0 + 2, hz0 - 2.2];
    // fruit tree in the sunny rear corner (first, so the shade trees work around it)
    placeIn("fruit", 1.6, sunSide > 0 ? [X1 - 4.2, X1 - 2.4, Z0 + 2, Z0 + 4.2] : [X0 + 2.4, X0 + 4.2, Z0 + 2, Z0 + 4.2], 40);
    placeIn("shade", 2.0, shadeRegion);
    placeIn("shade", 1.7, shadeRegion);
    // flowering trees at the street corners, clear of the drive
    placeAt("bloom", 0.95, X0 + 2.3, Z1 - 2.4) || placeIn("bloom", 0.95, [X0 + 1.8, X0 + 3.2, Z1 - 4, Z1 - 1.6], 20);
    placeAt("bloom", 0.95, X1 - 2.3, Z1 - 2.4) || placeIn("bloom", 0.95, [X1 - 3.2, X1 - 1.8, Z1 - 4, Z1 - 1.6], 20);
    // privacy row of slim evergreens along the rear hedge: removed
    /* (row removed) rnd() is still drawn once per slot so every other random choice in the garden stays exactly as it was */
    for (let x = X0 + 1.9; x <= X1 - 1.5; x += 3.0) rnd();

    /* one large tree where the kitchen garden was */
    trees.push({ kind: "shade", r: 2.5, x: sunSide > 0 ? X0 + 2.6 + 3.2 : X1 - 2.6 - 3.2, z: hz0 - 3.0 });

    const trunk = M("#6b4a2b"),
      greens = ["#4f8a3c", "#58964a", "#468238", "#62a04c"].map((c) => M(c, { flatShading: true })),
      bloomM = ["#e4829a", "#f2a65a"].map((c) => M(c, { flatShading: true })),
      fruitM = M("#e8a33d");
    trees.forEach((t) => {
      if (t.kind === "bloom") { rnd(); return; } /* front-of-yard trees removed; same rnd draw kept */
      const near = Math.hypot(t.x, t.z) < 24,
        cone = t.kind === "cone",
        th0 = cone ? 0.8 : 1.3 + t.r * 0.9,
        tr = new T.Mesh(new T.CylinderGeometry(0.09 + t.r * 0.05, 0.14 + t.r * 0.07, th0, 7), trunk);
      tr.position.set(t.x, th0 / 2, t.z);
      put(tr, near, true);
      const base = (t.kind === "bloom" ? bloomM : greens)[Math.floor(rnd() * (t.kind === "bloom" ? 2 : 4))],
        cy = th0 + t.r * (cone ? 1.7 : 1.0),
        blobs = cone
          ? [[0, 0, 0, 1]]
          : [[0, 0, 0, 1], [t.r * 0.55, -0.1, t.r * 0.3, 0.72], [-t.r * 0.5, -0.05, -t.r * 0.35, 0.7], [0.1, t.r * 0.5, 0, 0.62]];
      blobs.forEach(([dx, dy, dz, k]) => {
        const m = new T.Mesh(new T.IcosahedronGeometry(t.r * 1.1 * k, 1), base);
        m.scale.y = cone ? 1.9 : 1.15;
        m.position.set(t.x + dx, cy + dy, t.z + dz);
        put(m, near, true);
      });
      if (t.kind === "fruit")
        for (let i = 0; i < 7; i++) {
          const a = rnd() * 6.28,
            m = new T.Mesh(new T.SphereGeometry(0.1, 6, 5), fruitM);
          m.position.set(t.x + Math.cos(a) * t.r * 0.95, cy - 0.1 + (rnd() - 0.5) * 0.8, t.z + Math.sin(a) * t.r * 0.95);
          put(m, false, false);
        }
    });

    /* ---- grass tufts (denser along the boundary) and flowers, as instanced meshes ---- */
    const N = 650,
      tuft = new T.InstancedMesh(new T.ConeGeometry(0.07, 0.34, 5), M("#ffffff", { roughness: 1 }), N),
      d = new T.Object3D(),
      col = new T.Color(),
      shades = ["#6b9e49", "#5e9140", "#7cb356", "#8bbb5f"],
      fl = [];
    let n = 0;
    for (let i = 0; i < N * 4 && n < N; i++) {
      let x = X0 + 0.7 + rnd() * (PW - 1.4),
        z = Z0 + 0.7 + rnd() * (PD - 1.4);
      const edge = rnd() < 0.4;
      if (edge) {
        const s = Math.floor(rnd() * 3),
          k = rnd() * 1.6;
        if (s === 0) x = X0 + 0.7 + k;
        else if (s === 1) x = X1 - 0.7 - k;
        else z = Z0 + 0.7 + k;
      }
      if (hit(x, z, 0.5, 0.35) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.35)) continue;
      const sy = 0.8 + rnd();
      d.position.set(x, 0.17 * sy, z);
      d.rotation.set((rnd() - 0.5) * 0.4, rnd() * 6.28, (rnd() - 0.5) * 0.4);
      const s = 0.7 + rnd() * 0.9;
      d.scale.set(s, sy, s);
      d.updateMatrix();
      tuft.setMatrixAt(n, d.matrix);
      tuft.setColorAt(n, col.set(shades[i % 4]));
      if (edge && rnd() < 0.09) fl.push([x, 0.3, z]);
      n++;
    }
    tuft.count = n;
    tuft.frustumCulled = false;
    tuft.instanceMatrix.needsUpdate = true;
    if (tuft.instanceColor) tuft.instanceColor.needsUpdate = true;
    /* (grass-tuft cones not added to the scene: the lawn is plain; the random draws above stay so nothing else moves) */

    const all = []; /* flowers removed */
    if (all.length) {
      const pal = ["#e4572e", "#f2c14e", "#d1495b", "#f4f1ea", "#9b5de5"],
        fm = new T.InstancedMesh(new T.SphereGeometry(0.09, 6, 5), M("#ffffff", { roughness: 0.8 }), all.length);
      all.forEach((p, i) => {
        d.position.set(p[0], p[1], p[2]);
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        fm.setMatrixAt(i, d.matrix);
        fm.setColorAt(i, col.set(pal[i % pal.length]));
      });
      fm.frustumCulled = false;
      fm.instanceMatrix.needsUpdate = true;
      if (fm.instanceColor) fm.instanceColor.needsUpdate = true;
      put(fm, false, false);
    }

    /* ---- the car, parked on the drive nose-in towards the house (model: front = +z, so it is turned half a turn) ---- */
    const car = { x: driveX, z: zEnd + 3.0 };
    loadCar();
    if (CAR && !o.noCar) {
      const cg = new T.Group();
      CAR.children.forEach((c) => { const m = new T.Mesh(c.geometry, c.material); m.position.copy(c.position); m.quaternion.copy(c.quaternion); m.scale.copy(c.scale); m.castShadow = true; m.receiveShadow = true; cg.add(m); });
      cg.position.set(car.x, 0.02, car.z);
      cg.rotation.y = Math.PI;
      g.add(cg);
    }

    g.userData.info = { plot: { X0, X1, Z0, Z1 }, house: [hx0, hx1, hz0, hz1], zones, trees, car, drive: [driveX, DW, zEnd], walk: [exl, ez], driveSide, sunSide, tufts: n };
    return g;
  }
  /* ---- Plan view of the same garden: the layout is read from build() (same seed, so identical positions), nothing is added to the 3D scene.
     Foliage only (hedge, planting beds, trees), all in teal. Phone flow only, like the 3D estate. Returns { svg, box:[x0,y0,x1,y1] } or null. */
  const MOBILE_PLAN = /[?&]embed=mobile/.test(location.search);
  let planKey = "", planOut = null;
  function entrance(b, cx) {
    let ex = null, ey = null, nx = 0, ny = 1;
    try {
      const pp = porchPoly();
      if (pp) {
        const m = pp.m([pp.wp / 2, pp.dp]);
        ex = m[0]; ey = m[1]; nx = pp.n[0]; ny = pp.n[1];
      } else {
        const d = entranceDoor();
        if (d) {
          const g = geo(d);
          ex = g.x + (g.tx * g.w) / 2; ey = g.y + (g.ty * g.w) / 2; nx = -g.nx; ny = -g.ny;
        }
      }
    } catch (e) { ex = null; }
    if (ex == null) { ex = cx; ey = b.y1; nx = 0; ny = 1; }
    if (Math.abs(nx) >= Math.abs(ny)) { nx = nx > 0 ? 1 : -1; ny = 0; } else { ny = ny > 0 ? 1 : -1; nx = 0; }
    return { ex, ey, nx, ny };
  }
  function plan() {
    if (!MOBILE_PLAN || !window.THREE || typeof bb !== "function" || !S || !S.rooms || !S.rooms.length) return null;
    const b = bb(), cx = (b.x0 + b.x1) / 2, cz = (b.y0 + b.y1) / 2, ent = entrance(b, cx);
    const key = [b.x0, b.y0, b.x1, b.y1, ent.ex, ent.ey, ent.nx, ent.ny].map((v) => +v.toFixed(3)).join(",");
    if (key === planKey) return planOut;
    planKey = key;
    planOut = null;
    try {
      const T = window.THREE,
        g = build(T, { sc: { add() {} }, M: (c) => new T.MeshBasicMaterial({ color: c }), b, cx, cz, ent, sun: [14, 9], noCar: true }),
        I = g.userData.info;
      g.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        if (m.material && m.material.map) m.material.map.dispose();
      });
      const th = Math.atan2(ent.nx, ent.ny), co = Math.round(Math.cos(th)), si = Math.round(Math.sin(th)),
        W = (x, z) => [cx + x * co + z * si, cz - x * si + z * co],
        f = (v) => +v.toFixed(3),
        poly = (pts, fill, extra) => `<polygon points="${pts.map((p) => W(p[0], p[1])).map((p) => f(p[0]) + "," + f(p[1])).join(" ")}" fill="${fill}" ${extra || ""}/>`,
        rect = (x0, x1, z0, z1, fill, extra) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], fill, extra),
        dot = (x, z, r, fill, extra) => { const q = W(x, z); return `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="${f(r)}" fill="${fill}" ${extra || ""}/>`; },
        { X0, X1, Z0, Z1 } = I.plot, [driveX] = I.drive, [exl] = I.walk,
        TEAL = "#2f8f8a", DARK = "#1f6b67", LIGHT = "#d3e8e5",
        hs = `stroke="${DARK}" stroke-width=".04"`;
      let h = "";
      /* Trees only, as teal outlines (no fill): a crown circle with a + at the trunk, the way a planting plan draws a tree.
         Positions are the 3D trees' own (same build, same seed); the circle is the crown's footprint. */
      const OUT = "#0e9a94";
      let tx0 = 1e9, ty0 = 1e9, tx1 = -1e9, ty1 = -1e9;
      const trees = I.trees.filter((t) => t.kind !== "cone" && t.kind !== "bloom");
      trees.forEach((t) => {
        const R = t.r * 1.15, q = W(t.x, t.z);
        h += `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="${f(R)}" fill="none" stroke="${OUT}" stroke-width=".07"/>`
          + `<path d="M${f(q[0] - 0.22)} ${f(q[1])}H${f(q[0] + 0.22)}M${f(q[0])} ${f(q[1] - 0.22)}V${f(q[1] + 0.22)}" fill="none" stroke="${OUT}" stroke-width=".07" stroke-linecap="round"/>`;
        tx0 = Math.min(tx0, q[0] - R); ty0 = Math.min(ty0, q[1] - R); tx1 = Math.max(tx1, q[0] + R); ty1 = Math.max(ty1, q[1] + R);
      });
      /* the car, top-down: body, glass, roof and wheels. Car coords (mx across, mz forward); parked nose towards the house, so local = (car.x - mx, car.z - mz). */
      {
        const C = I.car, CS = "#334155", P = (mx, mz) => W(C.x - mx, C.z - mz), pt = (a) => { const q = P(a[0], a[1]); return f(q[0]) + "," + f(q[1]); },
          poly = (pts, sw, extra) => `<polygon points="${pts.map(pt).join(" ")}" fill="none" stroke="${CS}" stroke-width="${sw}" stroke-linejoin="round" ${extra || ""}/>`,
          line = (a, b2, sw) => `<line x1="${f(P(a[0], a[1])[0])}" y1="${f(P(a[0], a[1])[1])}" x2="${f(P(b2[0], b2[1])[0])}" y2="${f(P(b2[0], b2[1])[1])}" stroke="${CS}" stroke-width="${sw}" stroke-linecap="round"/>`;
        h += poly([[-0.78, 2.45], [0.78, 2.45], [1.0, 2.1], [1.0, -2.1], [0.78, -2.45], [-0.78, -2.45], [-1.0, -2.1], [-1.0, 2.1]], 0.07);
        h += poly([[-0.84, 0.95], [0.84, 0.95], [0.74, -1.35], [-0.74, -1.35]], 0.05);
        h += poly([[-0.7, 0.35], [0.7, 0.35], [0.66, -0.85], [-0.66, -0.85]], 0.04);
        [[1.67], [-1.44]].forEach(([z]) => [-1, 1].forEach((sd) => { h += line([sd * 1.02, z + 0.3], [sd * 1.02, z - 0.3], 0.14); }));
        const cc = [[-1.05, 2.5], [1.05, 2.5], [-1.05, -2.5], [1.05, -2.5]].map((a) => P(a[0], a[1]));
        cc.forEach((q) => { tx0 = Math.min(tx0, q[0]); ty0 = Math.min(ty0, q[1]); tx1 = Math.max(tx1, q[0]); ty1 = Math.max(ty1, q[1]); });
      }
      const m = 0.5;
      planOut = {
        svg: `<g pointer-events="none">${h}</g>`,
        box: [tx0 - m, ty0 - m, tx1 + m, ty1 + m],
      };
    } catch (err) {
      /* estate plan overlay skipped */
    }
    return planOut;
  }
  window.IdrawEstate = { build, plan };
})();
