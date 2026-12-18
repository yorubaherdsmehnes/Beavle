/* 06-layout-generator.js - Auto layout: target areas and room adjacency (the layout generator itself runs on the Beavle API). Classic script: shares global scope with the other engine files; load order matters. */
      const TARGET = { 1: 85, 2: 120, 3: 160 },
        GP = 0.15;
      const avail = (b) =>
        b == 3 ? ["T", "L"] : b == 1 ? ["R", "T", "L"] : ["R", "T", "L", "U"];
      function adj(a, b) {
        const gx = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w),
          gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
        if (gx < -0.3 && gy >= -1e-6 && gy <= 0.3)
          return {
            x: Math.max(a.x, b.x),
            y: Math.min(a.y + a.h, b.y + b.h),
            w: -gx,
            h: gy,
          };
        if (gy < -0.3 && gx >= -1e-6 && gx <= 0.3)
          return {
            x: Math.min(a.x + a.w, b.x + b.w),
            y: Math.max(a.y, b.y),
            w: gx,
            h: -gy,
          };
        return null;
      }
      const pk = (a, b) =>
        a.id < b.id ? a.id + "|" + b.id : b.id + "|" + a.id;
      const isOpen = (a, b) =>
        !!adj(a, b) &&
        ((a.type == "living" && b.type == "dining") ||
          (a.type == "dining" && b.type == "living") ||
          S.opens.includes(pk(a, b)));
      function otherAt(r, s) {
        const g = G(r, s, 0),
          L = g[6],
          x = g[0] + (g[2] * L) / 2 - g[4] * 0.4,
          y = g[1] + (g[3] * L) / 2 - g[5] * 0.4;
        return S.rooms.find(
          (q) =>
            q !== r && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h,
        );
      }