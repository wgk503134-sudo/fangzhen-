"""
Blender Python — Phase 1.2 Realistic Device Library & Cable Simulation.
Reads scene.json + devices-manifest.json + cable-rules-3d.json.
Creates realistic fallback models for 10 device types.
Routes cables from port to port using Bezier curves with bevel.
Exports GLB with materials.
"""
import bpy, sys, os, json, math, argparse

argv = sys.argv; argv = argv[argv.index("--") + 1:] if "--" in argv else []
parser = argparse.ArgumentParser()
parser.add_argument("--scene", default="")
parser.add_argument("--output", default="")
parser.add_argument("--manifest", default="")
parser.add_argument("--cable-rules", default="")
args = parser.parse_args(argv)

scene_path = args.scene
output_path = args.output
if not output_path:
    for a in sys.argv: print(f"  arg: {a}")
    print("ERROR: --output is required")
    sys.exit(1)

output_dir = os.path.dirname(output_path)
if output_dir and not os.path.exists(output_dir): os.makedirs(output_dir, exist_ok=True)

# Resolve asset paths
script_dir = os.path.dirname(os.path.abspath(__file__))
platform_dir = os.path.dirname(script_dir)
demo_data = os.path.join(platform_dir, "..", "02-demo-data")
assets_devices_dir = os.path.join(demo_data, "assets", "3d-devices")
manifest_path = args.manifest or os.path.join(assets_devices_dir, "devices-manifest.json")
cable_rules_path = args.cable_rules or os.path.join(assets_devices_dir, "wiring", "cable-rules-3d.json")
models_glb_dir = os.path.join(assets_devices_dir, "models-glb")

# Stats
stats = {"importedModels": 0, "fallbackModels": 0, "portMarkers": 0, "cables": 0, "warnings": []}

# ---------------------------------------------------------------------------
# Clear scene
# ---------------------------------------------------------------------------
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(confirm=False)
for m in bpy.data.materials: bpy.data.materials.remove(m)
for c in bpy.data.curves: bpy.data.curves.remove(c)

# ---------------------------------------------------------------------------
# Load configs
# ---------------------------------------------------------------------------
manifest = None
if os.path.exists(manifest_path):
    with open(manifest_path, 'r', encoding='utf-8-sig') as f: manifest = json.load(f)
    print(f"Loaded manifest: {len(manifest.get('devices',[]))} devices")
else:
    print(f"WARNING: manifest not found at {manifest_path}")

cable_rules = None
if os.path.exists(cable_rules_path):
    with open(cable_rules_path, 'r', encoding='utf-8-sig') as f: cable_rules = json.load(f)
    print(f"Loaded cable rules: {len(cable_rules.get('cableTypes',[]))} types")
else:
    print(f"WARNING: cable rules not found at {cable_rules_path}")

scene_data = None
if scene_path and os.path.exists(scene_path):
    with open(scene_path, 'r', encoding='utf-8-sig') as f: scene_data = json.load(f)
    print(f"Loaded scene: {len(scene_data.get('devices',[]))} devices, {len(scene_data.get('connections',[]))} connections")

# Build lookup maps
manifest_map = {}
if manifest:
    for d in manifest.get("devices", []): manifest_map[d["id"]] = d

cable_color_map = {}
if cable_rules:
    for ct in cable_rules.get("cableTypes", []):
        cable_color_map[ct["key"]] = {
            "color": ct["colorRgb"],
            "radius": ct.get("radius3d", 0.002),
            "label": ct["labelEn"]
        }

# Default cable colors
DEFAULT_CABLE_COLOR = {"color": [0.5, 0.5, 0.5], "radius": 0.002, "label": "?"}

# ---------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------
def mat(name, rgba, rough=0.45, metallic=0.1):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba[:4]
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metallic
    return m

def apply_mat(obj, mat): obj.data.materials.clear(); obj.data.materials.append(mat)

# Common materials
M_BLACK = mat("M_BLACK", (0.08,0.09,0.10,1), 0.3, 0.3)
M_DARK_GRAY = mat("M_DARK_GRAY", (0.18,0.20,0.22,1), 0.3, 0.6)
M_LIGHT_GRAY = mat("M_LIGHT_GRAY", (0.65,0.67,0.70,1), 0.4, 0.5)
M_WHITE = mat("M_WHITE", (0.90,0.91,0.93,1), 0.3, 0.05)
M_BLUE = mat("M_BLUE", (0.18,0.49,0.88,1), 0.35, 0.15)
M_GREEN = mat("M_GREEN", (0.18,0.80,0.44,1), 0.35, 0.1)
M_ORANGE = mat("M_ORANGE", (0.95,0.55,0.16,1), 0.35, 0.1)
M_RED = mat("M_RED", (0.90,0.22,0.21,1), 0.35, 0.1)
M_PURPLE = mat("M_PURPLE", (0.56,0.27,0.68,1), 0.35, 0.1)
M_BRASS = mat("M_BRASS", (0.82,0.70,0.40,1), 0.25, 0.8)
M_STEEL = mat("M_STEEL", (0.55,0.57,0.60,1), 0.3, 0.85)
M_WOOD = mat("M_WOOD", (0.55,0.38,0.20,1), 0.7, 0.02)

# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------
def box(name, w, h, d, loc=(0,0,0), material=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name
    o.scale = (w/2, d/2, h/2)
    if material: apply_mat(o, material)
    return o

def cylinder(name, r, h, loc=(0,0,0), material=None, verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc)
    o = bpy.context.active_object; o.name = name
    if material: apply_mat(o, material)
    return o

def sphere(name, r, loc=(0,0,0), material=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc)
    o = bpy.context.active_object; o.name = name
    if material: apply_mat(o, material)
    return o

# ---------------------------------------------------------------------------
# Port marker — small colored sphere
# ---------------------------------------------------------------------------
def add_port_marker(x, y, z, cable_types, label=""):
    color = (0.5, 0.5, 0.5, 1.0)
    if cable_types and cable_types[0] in cable_color_map:
        color = tuple(cable_color_map[cable_types[0]]["color"]) + (1.0,)
    sph = sphere("port_"+label, 0.006, (x, y+0.002, z))
    m = mat("pm_"+label, color, 0.3, 0.2)
    apply_mat(sph, m)
    # Text label
    bpy.ops.object.text_add(location=(x, y+0.012, z))
    txt = bpy.context.active_object; txt.name = "lbl_"+label
    txt.data.body = label; txt.data.size = 0.012
    txt.data.align_x = 'CENTER'; txt.data.extrude = 0.0005
    txt.rotation_euler = (math.radians(90), 0, 0)
    m2 = mat("tl_"+label, (0.15,0.15,0.15,1), 1.0, 0)
    apply_mat(txt, m2)
    stats["portMarkers"] += 1

# ---------------------------------------------------------------------------
# Cable — Bezier curve with bevel between two 3D points
# ---------------------------------------------------------------------------
def create_cable(src_pos, tgt_pos, cable_type, index=0):
    info = cable_color_map.get(cable_type, DEFAULT_CABLE_COLOR)
    color = tuple(info["color"]) + (1.0,)
    radius = info["radius"]
    label = info["label"]

    sx, sy, sz = src_pos[0], src_pos[1], src_pos[2]
    ex, ey, ez = tgt_pos[0], tgt_pos[1], tgt_pos[2]

    # Stagger offset for parallel cables
    stagger = index * 0.006
    mid_x = (sx + ex) / 2
    mid_y = max(sy, ey) + 0.04 + stagger
    mid_z = (sz + ez) / 2

    # Create bezier curve
    crv = bpy.data.curves.new(name=f"cable_crv_{index}", type='CURVE')
    crv.dimensions = '3D'; crv.resolution_u = 16
    crv.bevel_depth = radius; crv.bevel_resolution = 8

    spline = crv.splines.new(type='BEZIER')
    spline.bezier_points.add(1)
    for pt in spline.bezier_points:
        pt.handle_left_type = 'AUTO'; pt.handle_right_type = 'AUTO'

    spline.bezier_points[0].co = (sx, sy, sz)
    spline.bezier_points[1].co = (ex, ey, ez)
    spline.bezier_points[0].handle_right = (mid_x, sy + 0.03, sz)
    spline.bezier_points[1].handle_left = (mid_x, ey + 0.03, ez)

    obj = bpy.data.objects.new(f"cable_{index}", crv)
    m = mat(f"cable_mat_{cable_type}_{index}", color, 0.4, 0.3)
    apply_mat(obj, m)

    bpy.context.collection.objects.link(obj)
    stats["cables"] += 1

    # Mid-label
    bpy.ops.object.text_add(location=(mid_x, mid_y + 0.012, mid_z))
    lbl = bpy.context.active_object; lbl.name = f"cable_lbl_{index}"
    lbl.data.body = label; lbl.data.size = 0.014
    lbl.data.align_x = 'CENTER'
    lbl.rotation_euler = (math.radians(90), 0, 0)
    apply_mat(lbl, m)

    return obj

# ---------------------------------------------------------------------------
# Realistic fallback models
# ---------------------------------------------------------------------------
def build_camera(loc=(0,0,0)):
    """Wall-mount IP camera: base plate + arm + cylindrical body + lens."""
    # Wall base
    box("cam_base", 0.10, 0.06, 0.01, (loc[0], loc[1]+0.03, loc[2]+0.04), M_DARK_GRAY)
    # Arm
    box("cam_arm", 0.03, 0.05, 0.03, (loc[0], loc[1]+0.06, loc[2]+0.04), M_DARK_GRAY)
    # Body cylinder (horizontal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.03, depth=0.12, location=(loc[0], loc[1]+0.08, loc[2]+0.04))
    body = bpy.context.active_object; body.name = "cam_body"
    body.rotation_euler = (0, math.radians(90), 0)
    apply_mat(body, M_WHITE)
    # Lens ring
    cylinder("cam_lens_ring", 0.032, 0.012, (loc[0]+0.065, loc[1]+0.08, loc[2]+0.04), M_BLACK)
    # Lens glass
    sphere("cam_lens", 0.016, (loc[0]+0.072, loc[1]+0.08, loc[2]+0.04), M_DARK_GRAY)
    stats["fallbackModels"] += 1

def build_switch(loc=(0,0,0)):
    """8-port switch: flat chassis with front RJ45 panel."""
    sw, sd, sh = 0.22, 0.12, 0.035
    box("sw_chassis", sw, sh, sd, (loc[0], loc[1]+0.02, loc[2]), M_DARK_GRAY)
    # Front panel accent
    box("sw_front", sw-0.01, 0.005, sd-0.01, (loc[0], loc[1]+0.038, loc[2]), M_BLACK)
    # 8 RJ45 ports
    for i in range(8):
        x = loc[0] - 0.075 + i * 0.021
        box(f"sw_port{i}", 0.012, 0.006, 0.004, (x, loc[1]+0.04, loc[2]+sd/2-0.002), M_BLACK)
        # LED
        sphere(f"sw_led{i}", 0.002, (x+0.004, loc[1]+0.044, loc[2]+sd/2-0.002), M_GREEN)
    # Power port rear
    cylinder("sw_pwr", 0.006, 0.015, (loc[0]+0.08, loc[1]+0.02, loc[2]-sd/2+0.005), M_ORANGE)
    stats["fallbackModels"] += 1

def build_access_controller(loc=(0,0,0)):
    """Access controller: metal box with terminal blocks."""
    box("ac_box", 0.18, 0.12, 0.03, (loc[0], loc[1]+0.06, loc[2]), M_DARK_GRAY)
    # Terminal block (bottom strip)
    box("ac_terminal", 0.16, 0.025, 0.01, (loc[0], loc[1]+0.01, loc[2]+0.015), M_GREEN)
    # Terminal pins
    for i in range(10):
        cyl = cylinder(f"ac_pin{i}", 0.003, 0.006, (loc[0]-0.07+i*0.0155, loc[1]+0.022, loc[2]+0.015), M_STEEL)
    # Mounting holes
    for mx in [-0.07, 0.07]:
        cylinder("ac_hole", 0.005, 0.005, (loc[0]+mx, loc[1]+0.115, loc[2]), M_BLACK)
    stats["fallbackModels"] += 1

def build_ir_detector(loc=(0,0,0)):
    """IR detector: white housing with dome lens."""
    box("ir_back", 0.09, 0.06, 0.015, (loc[0], loc[1]+0.03, loc[2]-0.015), M_WHITE)
    # Dome lens (half-sphere)
    sphere("ir_dome", 0.025, (loc[0], loc[1]+0.04, loc[2]-0.005), M_DARK_GRAY)
    # LED indicator
    sphere("ir_led", 0.003, (loc[0]+0.02, loc[1]+0.04, loc[2]-0.02), M_RED)
    # Tamper button
    sphere("ir_tamper", 0.004, (loc[0]-0.03, loc[1]+0.04, loc[2]-0.02), M_BLACK)
    stats["fallbackModels"] += 1

def build_alarm_host(loc=(0,0,0)):
    """Alarm host: control panel with display and keypad."""
    sw, sd, sh_val = 0.26, 0.18, 0.05
    box("ah_chassis", sw, sh_val, sd, (loc[0], loc[1]+0.09, loc[2]), M_WHITE)
    # Display screen
    box("ah_screen", 0.14, 0.02, 0.05, (loc[0], loc[1]+0.14, loc[2]+0.002), M_BLACK)
    # Keypad area
    for row in range(3):
        for col in range(4):
            kx = loc[0] - 0.09 + col * 0.06
            ky = loc[1] + 0.10 - row * 0.025
            box(f"ah_key_{row}{col}", 0.018, 0.012, 0.002, (kx, ky, loc[2]+0.002), M_LIGHT_GRAY)
    # Speaker grille
    box("ah_speaker", 0.08, 0.025, 0.002, (loc[0], loc[1]+0.03, loc[2]+0.002), M_LIGHT_GRAY)
    # Bottom terminal strip
    box("ah_terms", 0.22, 0.03, 0.01, (loc[0], loc[1]+0.01, loc[2]+0.025), M_GREEN)
    stats["fallbackModels"] += 1

def build_temp_humidity(loc=(0,0,0)):
    """Temp/humidity sensor: small panel with display."""
    box("th_body", 0.08, 0.08, 0.015, (loc[0], loc[1]+0.04, loc[2]), M_WHITE)
    # Display
    box("th_screen", 0.05, 0.03, 0.002, (loc[0], loc[1]+0.06, loc[2]+0.001), M_BLACK)
    # Ventilation slots
    for i in range(4):
        box(f"th_vent{i}", 0.04, 0.006, 0.002, (loc[0], loc[1]+0.03-i*0.006, loc[2]+0.001), M_LIGHT_GRAY)
    stats["fallbackModels"] += 1

def build_building_controller(loc=(0,0,0)):
    """Building controller: control box with multi-row terminals."""
    box("bc_chassis", 0.16, 0.11, 0.06, (loc[0], loc[1]+0.055, loc[2]), M_DARK_GRAY)
    # Terminal rows
    for row in range(3):
        for col in range(8):
            tx = loc[0] - 0.06 + col * 0.017
            ty = loc[1] + 0.03 + row * 0.018
            box(f"bc_term_{row}{col}", 0.012, 0.010, 0.006, (tx, ty, loc[2]+0.03), M_GREEN)
    # Front indicator LEDs
    for i, clr in enumerate([M_GREEN, M_GREEN, M_RED]):
        sphere(f"bc_led{i}", 0.003, (loc[0]-0.04+i*0.04, loc[1]+0.10, loc[2]+0.03))
    stats["fallbackModels"] += 1

def build_electric_valve(loc=(0,0,0)):
    """Electric valve: brass body + blue actuator."""
    # Brass valve body (centered)
    cylinder("ev_body", 0.04, 0.12, (loc[0], loc[1]+0.05, loc[2]), M_BRASS)
    # Pipe connectors
    cylinder("ev_pipe_in", 0.03, 0.04, (loc[0], loc[1]+0.05, loc[2]-0.08), M_BRASS)
    cylinder("ev_pipe_out", 0.03, 0.04, (loc[0], loc[1]+0.05, loc[2]+0.08), M_BRASS)
    # Actuator (blue)
    box("ev_actuator", 0.06, 0.07, 0.05, (loc[0], loc[1]+0.11, loc[2]), M_BLUE)
    # Control wire terminal
    box("ev_terminal", 0.03, 0.02, 0.01, (loc[0]+0.04, loc[1]+0.13, loc[2]), M_BLACK)
    stats["fallbackModels"] += 1

def build_cable_tray(loc=(0,0,0)):
    """Cable tray: U-channel with side holes."""
    # Bottom
    box("ct_bottom", 2.0, 0.05, 0.003, (loc[0], loc[1]+0.025, loc[2]), M_STEEL)
    # Left wall
    box("ct_left", 2.0, 0.05, 0.003, (loc[0], loc[1]+0.05, loc[2]-0.023), M_STEEL)
    # Right wall
    box("ct_right", 2.0, 0.05, 0.003, (loc[0], loc[1]+0.05, loc[2]+0.023), M_STEEL)
    # Side holes
    for i in range(8):
        x = loc[0] - 0.85 + i * 0.24
        cylinder(f"ct_hole{i}", 0.008, 0.005, (x, loc[1]+0.05, loc[2]-0.025), M_DARK_GRAY)
    stats["fallbackModels"] += 1

def build_training_bench(loc=(0,0,0)):
    """Training bench: frame with desk, back panel, equipment mount."""
    # Table top
    box("tb_desk", 1.2, 0.7, 0.03, (loc[0], loc[1]+0.8, loc[2]), M_WOOD)
    # Frame legs
    for lx in [-0.55, 0.55]:
        for lz in [-0.30, 0.30]:
            box("tb_leg", 0.05, 0.04, 0.78, (loc[0]+lx, loc[1]+0.39, loc[2]+lz), M_STEEL)
    # Back panel
    box("tb_back", 1.15, 0.5, 0.01, (loc[0], loc[1]+0.55, loc[2]-0.33), M_STEEL)
    # Equipment mounting panel
    box("tb_mount", 0.7, 0.4, 0.01, (loc[0], loc[1]+0.5, loc[2]+0.33), M_LIGHT_GRAY)
    # Lower shelf/cabinet
    box("tb_shelf", 1.1, 0.6, 0.02, (loc[0], loc[1]+0.15, loc[2]), M_WOOD)
    stats["fallbackModels"] += 1

# ---------------------------------------------------------------------------
# Fallback builder dispatch
# ---------------------------------------------------------------------------
FALLBACK_BUILDERS = {
    "camera": build_camera,
    "switch": build_switch,
    "access-controller": build_access_controller,
    "ir-detector": build_ir_detector,
    "alarm-host": build_alarm_host,
    "temp-humidity-sensor": build_temp_humidity,
    "building-controller": build_building_controller,
    "electric-valve": build_electric_valve,
    "cable-tray": build_cable_tray,
    "training-bench": build_training_bench
}

# ---------------------------------------------------------------------------
# Main scene builder
# ---------------------------------------------------------------------------
device_instances = []  # {id, deviceType, position, worldPorts: [{id, pos}]}

def build_scene():
    if not scene_data:
        print("ERROR: No scene data. Use --scene <json>")
        return

    devices = scene_data.get("devices", [])
    connections = scene_data.get("connections", [])
    print(f"Building scene: {len(devices)} devices, {len(connections)} connections")

    # ---- Place devices ----
    for dev in devices:
        dev_id = dev.get("id", "unknown")
        dev_type = dev.get("fallbackType") or dev.get("deviceType", "")
        pos = dev.get("position", {})
        loc = (pos.get("x", 0), pos.get("y", 0), pos.get("z", 0))

        # Try GLB import first
        imported = False
        glb_path = dev.get("glbModel", "")
        if glb_path:
            full_glb = os.path.join(assets_devices_dir, glb_path)
            if os.path.exists(full_glb):
                try:
                    print(f"  Importing GLB: {dev_id} from {full_glb}")
                    bpy.ops.import_scene.gltf(filepath=full_glb)
                    stats["importedModels"] += 1
                    imported = True
                except Exception as e:
                    print(f"  WARNING: GLB import failed for {dev_id}: {e}")
                    stats["warnings"].append(f"GLB import failed: {dev_id}")

        if not imported:
            # Use fallback builder
            builder = FALLBACK_BUILDERS.get(dev_type)
            if builder:
                print(f"  Building fallback: {dev_id} ({dev_type})")
                builder(loc)
            else:
                print(f"  WARNING: No builder for {dev_id} ({dev_type}), using box")
                box(dev_id, 0.10, 0.06, 0.04, loc, M_LIGHT_GRAY)
                stats["fallbackModels"] += 1

        # ---- Port markers ----
        ports = dev.get("ports", [])
        # Also try manifest for ports
        if not ports and dev_id in manifest_map:
            ports = manifest_map[dev_id].get("ports", [])

        world_ports = []
        for port in ports:
            pp = port.get("position", {})
            px = loc[0] + pp.get("x", 0)
            py = loc[1] + pp.get("y", 0)
            pz = loc[2] + pp.get("z", 0)
            world_ports.append({"id": port["id"], "pos": (px, py, pz), "cableTypes": port.get("cableTypes", [])})
            add_port_marker(px, py, pz, port.get("cableTypes", []), port.get("label", "?"))

        device_instances.append({
            "id": dev_id, "deviceType": dev_type,
            "position": loc, "worldPorts": world_ports
        })

    # ---- Create cables ----
    conn_index = 0
    for conn in connections:
        src_id = conn.get("sourceDevice", conn.get("sourceDeviceId", ""))
        tgt_id = conn.get("targetDevice", conn.get("targetDeviceId", ""))
        src_port = conn.get("sourcePort", conn.get("sourcePortId", ""))
        tgt_port = conn.get("targetPort", conn.get("targetPortId", ""))
        cable_type = conn.get("cableType", "NETWORK")

        # Find world positions
        src_wp = None; tgt_wp = None
        for di in device_instances:
            if di["id"] == src_id:
                for wp in di["worldPorts"]:
                    if wp["id"] == src_port: src_wp = wp["pos"]
            if di["id"] == tgt_id:
                for wp in di["worldPorts"]:
                    if wp["id"] == tgt_port: tgt_wp = wp["pos"]

        if src_wp and tgt_wp:
            create_cable(src_wp, tgt_wp, cable_type, conn_index)
            print(f"  Cable: {src_id}.{src_port} -> {tgt_id}.{tgt_port} ({cable_type})")
            conn_index += 1
        else:
            print(f"  WARNING: Cannot find ports for connection {conn.get('id','?')}")
            stats["warnings"].append(f"Ports not found: {src_id}.{src_port} -> {tgt_id}.{tgt_port}")

# ---------------------------------------------------------------------------
# Execute
# ---------------------------------------------------------------------------
print("=" * 60)
print("Phase 1.2 — Realistic 3D Device Library & Cable Simulation")
print(f"Manifest: {manifest_path}")
print(f"Cable Rules: {cable_rules_path}")
print("=" * 60)

build_scene()

# Add camera and lights
bpy.ops.object.camera_add(location=(5, -4, 4))
cam = bpy.context.active_object; cam.rotation_euler = (math.radians(55), 0, math.radians(50))
bpy.context.scene.camera = cam
bpy.ops.object.light_add(type='SUN', location=(6, -5, 10))
sun = bpy.context.active_object; sun.data.energy = 2.5
bpy.ops.object.light_add(type='AREA', location=(-2, 2, 2))
fill = bpy.context.active_object; fill.data.energy = 80; fill.data.size = 4

# ---------------------------------------------------------------------------
# Export GLB
# ---------------------------------------------------------------------------
print(f"Exporting GLB to: {output_path}")
bpy.ops.export_scene.gltf(
    filepath=output_path, export_format='GLB', export_apply=True,
    export_image_format='NONE', export_materials='EXPORT', use_selection=False
)

if os.path.exists(output_path):
    size_kb = os.path.getsize(output_path) / 1024.0
    print(f"GLB exported: {size_kb:.1f} KB")
else:
    print(f"ERROR: GLB not created at {output_path}")
    sys.exit(1)

# Stats
print(f"\n--- Stats ---")
print(f"Imported models:  {stats['importedModels']}")
print(f"Fallback models:  {stats['fallbackModels']}")
print(f"Port markers:     {stats['portMarkers']}")
print(f"Cables:           {stats['cables']}")
if stats["warnings"]:
    print(f"Warnings ({len(stats['warnings'])}):")
    for w in stats["warnings"]: print(f"  - {w}")
print("Done.")
