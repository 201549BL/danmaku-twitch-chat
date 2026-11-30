# Makes the demo facecam's model: Bop's bobblehead with its sculpted face
# removed, so the page can draw animated expressions on smooth skin.
#
# The brows, eye sockets and lips are cut out of the head mesh and the holes
# are filled with new triangles. Their depth follows a smooth surface fitted to
# the skin around each hole, plus a smooth correction so the fill meets the
# hole's edge exactly. The new skin points every texture (color, normal map,
# roughness) at one clean skin texel, so no old feature shows through.
#
# Usage:
#   blender -b --factory-startup --python scripts/make-facecam-model.py -- \
#     <bop>/docs/assets/bobblehead.glb docs/assets/bobblehead.glb [preview.png]

import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

source, target = sys.argv[sys.argv.index("--") + 1:][:2]
preview = (sys.argv[sys.argv.index("--") + 1:] + [None, None, None])[2]

# The face canvas used by docs/face.js: 512 px across the head, seen from the
# front. Holes are rectangles on it; the nose stays.
SIZE = 512
HOLES = [
    # Both eyes and brows, joined above the nose so the frown crease goes too.
    [(92, 268, 248, 404), (264, 268, 420, 404), (240, 268, 272, 352)],
    [(184, 416, 308, 470)],  # the mouth
]
NOSE = (220, 350, 292, 425)
RING = (12, 48)  # distance band outside a hole used to fit the surface
GRID = 7  # spacing of new interior points, in canvas pixels


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)
    head = bpy.data.objects["HeadMesh"]
    mesh = head.data

    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.active

    # Mesh space after import: the face looks along +X, up is +Z, and the
    # viewer's right is -Y.
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    center = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2))
    span = max(max(ys) - min(ys), max(zs) - min(zs))

    def canvas(co):
        return ((-(co.y - center.y) / span + 0.5) * SIZE, (0.5 - (co.z - center.z) / span) * SIZE)

    def from_canvas(x, y, depth):
        return Vector((depth, center.y - (x / SIZE - 0.5) * span, center.z + (0.5 - y / SIZE) * span))

    def in_rects(rects, x, y, grow=0):
        return any(x0 - grow <= x <= x1 + grow and y0 - grow <= y <= y1 + grow for x0, y0, x1, y1 in rects)

    def distance_to(rects, x, y):
        return min(math.hypot(max(x0 - x, 0, x - x1), max(y0 - y, 0, y - y1)) for x0, y0, x1, y1 in rects)

    def in_nose(x, y, grow=0):
        return in_rects([NOSE], x, y, grow)

    # Tripo split the mesh along its texture seams with small gaps, so the
    # face is full of open edges. Weld around the face (only there) so each
    # hole gets one clean rim.
    near_face = [
        v for v in bm.verts
        if v.co.x > center.x and in_rects([r for hole in HOLES for r in hole], *canvas(v.co), grow=70)
    ]
    bmesh.ops.remove_doubles(bm, verts=near_face, dist=1e-3)

    pos = {v: canvas(v.co) for v in bm.verts}
    front = {v: v.co.x > center.x for v in bm.verts}

    skin_uv = pick_skin_uv(bm, uv_layer, head, pos, front, in_nose)

    new_faces = []
    for rects in HOLES:
        inside = {v for v in bm.verts if front[v] and in_rects(rects, *pos[v]) and not in_nose(*pos[v])}
        # Any triangle touching the area goes, so the cut runs through plain
        # skin rather than through the folds of the old brows.
        doomed = [f for f in bm.faces if any(v in inside for v in f.verts)]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        bm.verts.ensure_lookup_table()

        # The hole's rim: open edges near this hole.
        rim_edges = [
            e for e in bm.edges
            if e.is_boundary and all(front.get(v) and in_rects(rects, *pos[v], grow=24) for v in e.verts)
        ]
        loop = chain(rim_edges)
        print(f"Hole {rects}: {len(inside)} points inside, {len(doomed)} faces cut, "
              f"{len(rim_edges)} rim edges in {chain.loops} pieces, longest {len(loop)}")
        if not loop:
            raise SystemExit(f"Couldn't trace the rim of hole {rects}")

        # Fit depth = f(x, y) to the skin in a ring around the hole.
        ring = [
            v for v in bm.verts
            if front[v] and not in_nose(*pos[v], grow=8)
            and RING[0] <= distance_to(rects, *pos[v]) <= RING[1]
            and v.co.x > center.x + 0.1 * span
        ]
        fit = fit_quadratic([(pos[v], v.co.x) for v in ring])

        # Triangulate the hole in canvas space: rim plus a grid of new points.
        polygon = [pos[v] for v in loop]
        points = [Vector(p) for p in polygon]
        x_min = min(p[0] for p in polygon)
        x_max = max(p[0] for p in polygon)
        y_min = min(p[1] for p in polygon)
        y_max = max(p[1] for p in polygon)
        y = y_min + GRID / 2
        while y < y_max:
            x = x_min + GRID / 2
            while x < x_max:
                if point_in_polygon(x, y, polygon) and min_distance(x, y, polygon) > GRID * 0.6:
                    points.append(Vector((x, y)))
                x += GRID
            y += GRID
        out_coords, _, out_faces, out_orig_verts, _, _ = delaunay_2d_cdt(
            points, [], [list(range(len(loop)))], 1, 1e-6, True
        )
        print(f"  filled with {len(out_faces)} triangles from {len(points)} points")

        # Depth: the fitted surface plus a smooth correction that matches the
        # rim exactly, spread inward by repeated averaging (a harmonic fill).
        rim_index = {}
        for i, orig in enumerate(out_orig_verts):
            for o in orig:
                if o < len(loop):
                    rim_index[i] = loop[o]
        verts = []
        residual = [0.0] * len(out_coords)
        for i, co in enumerate(out_coords):
            if i in rim_index:
                verts.append(rim_index[i])
                residual[i] = rim_index[i].co.x - fit(co[0], co[1])
            else:
                verts.append(None)
        neighbors = [set() for _ in out_coords]
        for face in out_faces:
            for a in face:
                neighbors[a].update(b for b in face if b != a)
        for _ in range(400):
            for i in range(len(out_coords)):
                if i not in rim_index and neighbors[i]:
                    residual[i] = sum(residual[n] for n in neighbors[i]) / len(neighbors[i])
        for i, co in enumerate(out_coords):
            if verts[i] is None:
                verts[i] = bm.verts.new(from_canvas(co[0], co[1], fit(co[0], co[1]) + residual[i]))
                pos[verts[i]] = (co[0], co[1])
                front[verts[i]] = True

        for face in out_faces:
            try:
                created = bm.faces.new([verts[i] for i in face])
            except ValueError:
                continue
            # Face out of the head, along +X.
            created.normal_update()
            if created.normal.x < 0:
                created.normal_flip()
            new_faces.append(created)

    # Blend the seam: smooth a band of points either side of each rim, a few
    # passes, so the new skin and the old meet without a ridge.
    new_set = set(new_faces)
    rim = set()
    for face in new_faces:
        for v in face.verts:
            if any(lf not in new_set for lf in v.link_faces):
                rim.add(v)
    band = set(rim)
    for _ in range(3):
        band |= {n for v in band for e in v.link_edges for n in e.verts if front.get(n) and not in_nose(*pos.get(n, (0, 0)))}
    for _ in range(12):
        bmesh.ops.smooth_vert(bm, verts=list(band), factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)

    # Every texture on the new skin reads one clean skin texel.
    for face in new_faces:
        face.smooth = True
        face.material_index = 0
        for loop in face.loops:
            loop[uv_layer].uv = skin_uv

    bm.to_mesh(mesh)
    bm.free()
    # Topology changed, so the imported custom normals no longer fit.
    if mesh.has_custom_normals:
        bpy.context.view_layer.objects.active = head
        head.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
        bpy.ops.object.mode_set(mode="OBJECT")
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    print(f"New skin: {len(new_faces)} triangles, texel uv {tuple(round(c, 4) for c in skin_uv)}")

    if preview:
        render_preview(head, preview)

    bpy.ops.export_scene.gltf(
        filepath=target,
        export_format="GLB",
        export_image_format="AUTO",
        export_morph=True,
        export_morph_normal=False,
        export_apply=False,
    )


def pick_skin_uv(bm, uv_layer, head, pos, front, in_nose):
    """A texel on the cheeks where the color is typical skin and the normal map
    is flat, so the new skin reads as plain, smooth skin."""
    material = head.data.materials[0]
    images = {}
    for node in material.node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image:
            name = node.image.name.split("_")[0]
            pixels = np.empty(len(node.image.pixels), dtype=np.float32)
            node.image.pixels.foreach_get(pixels)
            images[name] = (node.image.size[0], node.image.size[1], pixels.reshape(-1, 4))

    def sample(name, uv):
        width, height, pixels = images[name]
        x = min(width - 1, max(0, int(uv[0] * width)))
        y = min(height - 1, max(0, int(uv[1] * height)))
        return pixels[y * width + x]

    candidates = []
    for face in bm.faces:
        for loop in face.loops:
            v = loop.vert
            x, y = pos[v]
            # Below the eyes, beside the nose: plain cheek skin.
            if front[v] and 405 <= y <= 440 and (130 <= x <= 205 or 307 <= x <= 382):
                uv = loop[uv_layer].uv.copy()
                r, g, b = sample("Color", uv)[:3]
                if r > 0.6 and r > b + 0.2:
                    candidates.append(uv)
    if not candidates:
        raise SystemExit("No skin found to sample")
    colors = np.array([sample("Color", uv)[:3] for uv in candidates])
    median = np.median(colors, axis=0)
    best = None
    for uv, color in zip(candidates, colors):
        normal = sample("NormalGL", uv)[:3]
        flatness = abs(normal[0] - 0.5) + abs(normal[1] - 0.5)
        score = np.abs(color - median).sum() + flatness
        if best is None or score < best[0]:
            best = (score, uv)
    print(f"Skin color {np.round(median * 255).astype(int)}")
    return best[1]


def chain(edges):
    """The longest closed loop of vertices through the given edges."""
    chain.loops = 0
    links = {}
    for e in edges:
        a, b = e.verts
        links.setdefault(a, []).append(b)
        links.setdefault(b, []).append(a)
    seen = set()
    best = []
    for start in links:
        if start in seen:
            continue
        loop = [start]
        seen.add(start)
        previous, current = None, start
        while True:
            options = [n for n in links[current] if n is not previous and n not in seen]
            if not options:
                break
            previous, current = current, options[0]
            loop.append(current)
            seen.add(current)
        chain.loops += 1
        if len(loop) > len(best):
            best = loop
    return best


def fit_quadratic(samples):
    a = np.array([[1, x, y, x * x, y * y, x * y] for (x, y), _ in samples])
    b = np.array([depth for _, depth in samples])
    k, *_ = np.linalg.lstsq(a, b, rcond=None)
    return lambda x, y: float(k @ np.array([1, x, y, x * x, y * y, x * y]))


def point_in_polygon(x, y, polygon):
    inside = False
    j = len(polygon) - 1
    for i in range(len(polygon)):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
            inside = not inside
        j = i
    return inside


def min_distance(x, y, polygon):
    return min(math.hypot(px - x, py - y) for px, py in polygon)


def render_preview(head, path):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.render.resolution_x = 900
    scene.render.resolution_y = 900
    camera = bpy.data.cameras.new("preview")
    camera.type = "ORTHO"
    camera.ortho_scale = 1.15 * max(head.dimensions)
    rig = bpy.data.objects.new("preview", camera)
    scene.collection.objects.link(rig)
    scene.camera = rig
    bpy.context.view_layer.update()
    target = head.matrix_world @ (sum((Vector(c) for c in head.bound_box), Vector()) / 8)
    rig.location = target + Vector((-0.6, -3.0, 0.4))
    rig.rotation_euler = (target - rig.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


main()
