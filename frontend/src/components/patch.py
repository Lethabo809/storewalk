import sys

def patch(fname, sign):
    s = open(fname).read()
    old = """    SHELF_YS.forEach((sy) => {
      for (let k = 0; k < n; k++) {
        for (let r = 0; r < ROWS; r++) {
          const p = t.obj.clone(true);
          p.position.set(
            faceX @ EDGE_GAP @ t.d / 2 @ r * (t.d + 0.03),
            sy + 0.015,
            zFront - 0.05 - (k + 0.5) * step
          );
          group.add(p);
          tag(p, sec.pid, selectable);
        }
      }
    });
""".replace("@", sign)
    new = """    const spots: THREE.Vector3[] = [];
    SHELF_YS.forEach((sy) => {
      for (let k = 0; k < n; k++) {
        for (let r = 0; r < ROWS; r++) {
          spots.push(new THREE.Vector3(
            faceX @ EDGE_GAP @ t.d / 2 @ r * (t.d + 0.03),
            sy + 0.015,
            zFront - 0.05 - (k + 0.5) * step
          ));
        }
      }
    });
    placeInstanced(t.obj, spots, sec.pid, group, selectable, tag);
""".replace("@", sign)
    if old not in s:
        print("NO MATCH in", fname, "- nothing changed")
        sys.exit(1)
    s = s.replace(old, new)
    open(fname, "w").write('import { placeInstanced } from "./instancing";\n' + s)
    print("patched", fname)

patch("cereal.ts", "-")
patch("pantry.ts", "+")
