"""
Blender Python — Engineering demo 3D device models with visible ports.
Based on CAD active rules (cableTypes, ports, deviceTypes).
Each model exports as GLB to assets/3d/models/<device>/model.glb
Reference level: generic-engineering-reference (no brand-specific details)
"""
import bpy, sys, os, json, math, argparse

argv = sys.argv; argv = argv[argv.index("--") + 1:] if "--" in argv else []
parser = argparse.ArgumentParser()
parser.add_argument("--output-dir", default="")
parser.add_argument("--device", default="all")
args = parser.parse_args(argv)

out = args.output_dir
if not out: out = os.path.join(os.path.dirname(__file__), "..", "..", "..", "02-demo-data", "assets", "3d", "models")

def clear():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(confirm=False)
    for m in bpy.data.materials: bpy.data.materials.remove(m)
    for t in bpy.data.textures: bpy.data.textures.remove(t)

def mat(name, base, rough=0.5, metallic=0.1):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = base
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metallic
    return m

def apply_m(obj, m): obj.data.materials.clear(); obj.data.materials.append(m)

# ============ Port colors ============
PORT_COLORS = {"network": (0.23, 0.49, 0.87, 1.0), "power": (0.90, 0.46, 0.13, 1.0), "alarm": (0.91, 0.30, 0.24, 1.0), "access": (0.16, 0.63, 0.28, 1.0)}
PORT_DEFAULTS = {"network": ("RJ45", (0.23,0.49,0.87,1.0)), "power": ("DC", (0.90,0.46,0.13,1.0)), "alarm": ("ALM", (0.91,0.30,0.24,1.0)), "access": ("ACC", (0.16,0.63,0.28,1.0))}

def add_port(x, y, z, cable_type, normal=(0,0,1), label=""):
    color = PORT_COLORS.get(cable_type, (0.5,0.5,0.5,1.0))
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.012, depth=0.02, location=(x,y,z))
    port = bpy.context.active_object
    m = mat("port_"+cable_type, color, 0.3, 0.2); apply_m(port, m)
    # Rotate to match normal
    if normal == (1,0,0): port.rotation_euler = (0, math.radians(90), 0)
    if normal == (0,1,0): port.rotation_euler = (math.radians(90), 0, 0)
    return port

def add_text_label(x, y, z, text, size=0.015, color=(0.2,0.2,0.2,1)):
    bpy.ops.object.text_add(location=(x,y,z))
    t = bpy.context.active_object; t.data.body = text
    t.data.size = size; t.data.extrude = 0.001; t.data.align_x = 'CENTER'
    t.rotation_euler = (math.radians(90), 0, 0)
    m = mat("lbl_"+text, color, 1.0, 0); apply_m(t, m)
    return t

def box(name, w, h, d, loc=(0,0,0), mat_obj=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name
    o.scale = (w/2, h/2, d/2)
    if mat_obj: apply_m(o, mat_obj)
    return o

def cylinder(name, r, h, loc=(0,0,0), mat_obj=None, verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc)
    o = bpy.context.active_object; o.name = name
    if mat_obj: apply_m(o, mat_obj)
    return o

# ============================================================
# 1. NETWORK CAMERA (bullet type, wall-mount)
# ============================================================
def build_camera():
    clear()
    metal = mat("metal", (0.25,0.27,0.30,1), 0.3, 0.7)
    dark = mat("dark", (0.12,0.12,0.14,1), 0.4, 0.3)
    white = mat("white", (0.88,0.89,0.90,1), 0.3, 0.1)
    bracket = mat("bracket", (0.30,0.32,0.35,1), 0.3, 0.6)
    glass = mat("glass", (0.05,0.06,0.08,1), 0.05, 0.3)
    body_color = mat("cam_body", (0.85,0.86,0.88,1), 0.3, 0.15)

    # Wall bracket
    box("bracket_plate", 0.12, 0.08, 0.01, (0, 0.04, 0.06), bracket)
    box("bracket_arm", 0.03, 0.06, 0.04, (0, 0.07, 0.04), bracket)

    # Camera body (cylinder)
    cylinder("cam_body", 0.035, 0.16, (0, 0.10, 0.04), body_color)
    # Lens ring
    cylinder("lens_ring", 0.038, 0.015, (0, 0.18, 0.04), dark)
    # Lens glass
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.02, location=(0, 0.195, 0.04))
    lens = bpy.context.active_object; lens.name = "lens"; apply_m(lens, glass)
    lens.scale = (1, 1, 0.4)

    # Rear interface panel
    box("rear_panel", 0.05, 0.04, 0.01, (-0.04, 0.02, 0.04), dark)
    add_port(-0.04, 0.025, 0.04, "network", normal=(-1,0,0), label="LAN")
    add_port(-0.04, 0.01, 0.04, "power", normal=(-1,0,0), label="PWR")

    # Labels
    add_text_label(0, 0.10, 0.08, "CAMERA", 0.012)

    return export_glb(out, "camera")

# ============================================================
# 2. NETWORK SWITCH (8-port)
# ============================================================
def build_switch():
    clear()
    chassis = mat("sw_chassis", (0.18,0.20,0.22,1), 0.3, 0.8)
    front = mat("sw_front", (0.15,0.16,0.18,1), 0.3, 0.5)
    led_green = mat("led_g", (0.2,1.0,0.2,1), 0.1, 0.1)
    port_mat = mat("sw_port", (0.12,0.13,0.15,1), 0.3, 0.4)

    # Chassis
    box("chassis", 0.22, 0.04, 0.12, (0, 0.02, 0), chassis)
    # Front panel
    box("front_panel", 0.215, 0.038, 0.003, (0, 0.02, 0.061), front)

    # 8 RJ45 ports (2 rows of 4)
    for i in range(4):
        x = -0.075 + i * 0.05
        add_port(x, 0.04, 0.062, "network", normal=(0,0,1))
        add_port(x, 0.00, 0.062, "network", normal=(0,0,1))
        # LED indicators
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.002, location=(x+0.01, 0.04, 0.06))
        led = bpy.context.active_object; apply_m(led, led_green)

    # Power port (rear)
    add_port(0.09, 0.02, 0.00, "power", normal=(0,0,-1))

    # Ventilation slots
    for i in range(3):
        box("vent_"+str(i), 0.03, 0.005, 0.002, (0.06, 0.02-0.008*i, 0.03), port_mat)

    add_text_label(0, 0.04, 0.08, "SWITCH", 0.01)
    return export_glb(out, "switch")

# ============================================================
# 3. ACCESS CONTROLLER
# ============================================================
def build_access():
    clear()
    box_body = mat("acc_body", (0.75,0.66,0.22,1), 0.3, 0.2)
    terminal = mat("terminal", (0.25,0.28,0.30,1), 0.4, 0.5)
    pcb = mat("pcb", (0.15,0.45,0.15,1), 0.3, 0.1)

    # Main box
    box("acc_box", 0.18, 0.12, 0.06, (0, 0.06, 0), box_body)
    # Terminal block (bottom)
    box("terminal_block", 0.16, 0.02, 0.04, (0, 0.005, 0), terminal)
    # Terminal pins
    for i in range(6):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.003, depth=0.01, location=(-0.06+i*0.024, 0.015, 0.02))
        pin = bpy.context.active_object; apply_m(pin, terminal)

    # Ports
    add_port(0.08, 0.06, 0.04, "network", normal=(1,0,0))
    add_port(0.08, 0.03, 0.04, "power", normal=(1,0,0))
    add_port(0.08, 0.00, 0.04, "access", normal=(1,0,0))

    add_text_label(0, 0.12, 0.04, "ACCESS", 0.01)
    return export_glb(out, "access-controller")

# ============================================================
# 4. IR SENSOR (PIR detector)
# ============================================================
def build_ir_sensor():
    clear()
    housing = mat("ir_housing", (0.92,0.94,0.96,1), 0.2, 0.1)
    base = mat("ir_base", (0.25,0.27,0.30,1), 0.3, 0.3)
    lens_dome = mat("ir_lens", (0.10,0.10,0.12,1), 0.1, 0.2)

    # Mounting base
    cylinder("ir_base", 0.045, 0.015, (0, 0, 0.007), base)
    # Main housing (half sphere)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, location=(0, 0, 0.035))
    body = bpy.context.active_object; body.name = "ir_body"
    body.scale = (1, 1, 0.7); apply_m(body, housing)
    # Lens
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.015, location=(0, 0, 0.35*0.06))
    lens = bpy.context.active_object; apply_m(lens, lens_dome)

    # Ports (bottom/rear)
    add_port(0.03, 0, 0.01, "alarm", normal=(1,0,0))
    add_port(-0.03, 0, 0.01, "power", normal=(-1,0,0))

    add_text_label(0, 0.05, 0.06, "IR", 0.01)
    return export_glb(out, "ir-sensor")

# ============================================================
# 5. ALARM HOST
# ============================================================
def build_alarm():
    clear()
    panel = mat("al_panel", (0.55,0.35,0.70,1), 0.3, 0.15)
    chassis_al = mat("al_chassis", (0.20,0.22,0.24,1), 0.3, 0.7)
    led_red = mat("led_r", (1.0,0.2,0.2,1), 0.1, 0.1)
    led_gr = mat("al_gr", (0.2,1.0,0.2,1), 0.1, 0.1)

    # Chassis
    box("al_box", 0.20, 0.14, 0.08, (0, 0.07, 0), chassis_al)
    # Front panel
    box("al_front", 0.19, 0.13, 0.004, (0, 0.07, 0.041), panel)
    # LED indicators
    for i, (lx, m) in enumerate([(-0.06, led_gr), (-0.03, led_red), (0.0, led_gr), (0.03, led_gr), (0.06, led_gr)]):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.004, location=(lx, 0.10, 0.043))
        l = bpy.context.active_object; apply_m(l, m)

    # Terminal block (bottom)
    box("al_terminal", 0.16, 0.02, 0.03, (0, 0.005, 0.02), panel)

    # Ports
    add_port(0.09, 0.07, 0.045, "network", normal=(1,0,0))
    add_port(-0.09, 0.07, 0.045, "power", normal=(-1,0,0))
    add_port(0.05, 0.005, 0.03, "alarm", normal=(0,-1,0))

    add_text_label(0, 0.14, 0.05, "ALARM", 0.011)
    return export_glb(out, "alarm-host")

# ============================================================
# 6. CABLE TRAY
# ============================================================
def build_tray():
    clear()
    tray_mat = mat("tray", (0.55,0.57,0.60,1), 0.4, 0.6)
    # U-channel bottom
    box("tray_bottom", 0.40, 0.003, 0.08, (0, 0.0015, 0), tray_mat)
    # Left wall
    box("tray_left", 0.40, 0.04, 0.003, (0, 0.02, -0.04), tray_mat)
    # Right wall
    box("tray_right", 0.40, 0.04, 0.003, (0, 0.02, 0.04), tray_mat)
    # Cover plate
    box("tray_cover", 0.42, 0.002, 0.09, (0, 0.04, 0), tray_mat)
    # Cable exit hole
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.01, depth=0.02, location=(0.15, 0.02, -0.04))
    hole = bpy.context.active_object; hole.name = "cable_hole"
    bpy.ops.object.modifier_add(type='BOOLEAN')

    return export_glb(out, "cable-tray")

# ============================================================
# 7. TRAINING BENCH
# ============================================================
def build_bench():
    clear()
    top = mat("bench_top", (0.70,0.55,0.30,1), 0.4, 0.1)
    leg = mat("leg", (0.25,0.27,0.30,1), 0.3, 0.6)
    # Table top
    box("bench_top", 1.2, 0.04, 0.6, (0, 0.82, 0), top)
    # Shelf
    box("bench_shelf", 1.1, 0.03, 0.55, (0, 0.42, 0), top)
    # 4 legs
    for lx, lz in [(-0.55, 0.27), (0.55, 0.27), (-0.55, -0.27), (0.55, -0.27)]:
        box("leg", 0.05, 0.8, 0.05, (lx, 0.4, lz), leg)
    return export_glb(out, "training-bench")

# ============================================================
# 8. WALL PANEL
# ============================================================
def build_wall_panel():
    clear()
    wm = mat("wall_mat", (0.65,0.67,0.70,1), 0.5, 0.4)
    box("wall_panel", 0.60, 0.40, 0.02, (0, 0.20, 0), wm)
    # Mounting grid holes
    for x in [-0.2, 0, 0.2]:
        for z in [-0.12, 0, 0.12]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.005, depth=0.03, location=(x, z, 0))
    return export_glb(out, "wall-panel")

# ============================================================
# 9. RACK
# ============================================================
def build_rack():
    clear()
    rack_mat = mat("rack", (0.15,0.17,0.20,1), 0.3, 0.7)
    box("rack_frame", 0.48, 0.60, 0.06, (0, 0.30, 0), rack_mat)
    for x in [-0.20, 0.20]:
        box("rack_post", 0.03, 0.58, 0.03, (x, 0.29, 0), rack_mat)
    return export_glb(out, "rack")

# ============================================================
# Export
# ============================================================
def export_glb(out_dir, name):
    d = os.path.join(out_dir, name)
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, "model.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_materials='EXPORT')
    sz = os.path.getsize(path)
    print(f"EXPORTED {name}/model.glb: {sz/1024:.1f} KB -> {path}")
    return path

# ============================================================
# Main
# ============================================================
target = args.device
if target in ("all", "camera"): build_camera()
if target in ("all", "switch"): build_switch()
if target in ("all", "access-controller"): build_access()
if target in ("all", "ir-sensor"): build_ir_sensor()
if target in ("all", "alarm-host"): build_alarm()
if target in ("all", "cable-tray"): build_tray()
if target in ("all", "training-bench"): build_bench()
if target in ("all", "wall-panel"): build_wall_panel()
if target in ("all", "rack"): build_rack()
print("Done. All models exported.")
