/* 15-room-actions.js - Add / delete a room. The whole layout is re-planned by the Beavle layout engine; this file sends the request and applies the answer. Classic script. */
      (function () {
        const TYPES = ["living", "dining", "kitchen", "master-bedroom", "bedroom", "bathroom", "corridor", "study"];
        const count = (rooms) => {
          const c = {};
          TYPES.forEach((t) => (c[t] = rooms.filter((r) => r.type == t).length));
          return c;
        };
        function replan(base, counts, select) {
          const snap = JSON.stringify(S);
          RemoteEngine.run(
            "replan",
            { state: RemoteEngine.plan(base), sb: RemoteEngine.sb(), counts, uid },
            (res) => {
              if (!res.ok || JSON.stringify(S) !== snap) {
                if (!res.ok) {
                  flash("That room count cannot be planned. Your layout is unchanged.");
                  if (hist.length && JSON.stringify(hist[hist.length - 1]) === snap) hist.pop();
                }
                return;
              }
              const keep = new Set(res.rooms.map((r) => r.id));
              S.rooms = res.rooms;
              S.doors = res.doors;
              S.wins = res.wins;
              S.opens = [];
              Object.keys(S.clad).forEach((k) => {
                if (!keep.has(k.slice(0, -1))) delete S.clad[k];
              });
              S.shape = "R";
              S.plot.x = null;
              S.plot.y = null;
              uid = Math.max(uid, res.uid);
              selO = null;
              selWall = null;
              selEdge = null;
              sels = [];
              sel = select && res.made.length ? res.made[res.made.length - 1] : null;
              flash("Layout re-planned for " + S.rooms.length + " rooms. Go back to undo.");
              draw();
            },
            "Could not re-plan the rooms just now. Your layout is unchanged.",
            "plan",
            () => {
              if (hist.length && JSON.stringify(hist[hist.length - 1]) === snap) hist.pop();
            },
          );
        }
        addRoom = function (k) {
          const c = count(S.rooms);
          c[k] = (c[k] || 0) + 1;
          replan(S, c, true);
        };
        delRoom = function (id) {
          const r = R(id);
          if (!r) return;
          const c = count(S.rooms);
          c[r.type]--;
          const base = clone(S);
          base.rooms = base.rooms.filter((q) => q.id != id);
          replan(base, c, false);
        };
      })();
