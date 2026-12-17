"""Render the existing CC0 GLBs to lit multi-angle cutouts for CPU-only browsers.
Run with Blender 4.3 from the project root. No network, no material downloads.
"""
import bpy
from math import sin, cos, tau
from mathutils import Vector
from pathlib import Path

def empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=5
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=3
    scene.render.film_transparent=True
    scene.render.resolution_percentage=100
    scene.render.resolution_x=640
    scene.render.resolution_y=352
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.image_settings.quality=92
    scene.world=bpy.data.worlds.new('Open sky')
    scene.world.use_nodes=True
    w=scene.world.node_tree.nodes.get('Background')
    w.inputs[0].default_value=(.62,.71,.79,1)
    w.inputs[1].default_value=.81
    bpy.ops.object.light_add(type='SUN')
    sun=bpy.context.object
    sun.data.energy=2.32
    sun.data.color=(1,.85,.68)
    sun.data.angle=.135
    sun.rotation_euler=Vector((.43,.56,-.62)).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add()
    camera=bpy.context.object
    camera.data.type='ORTHO'
    camera.data.ortho_scale=4.31
    scene.camera=camera
    return scene,camera

for name,dims in [('truck',(1.47,3.40,1.64)),('car',(1.48,3.31,1.61))]:
    scene,cam=empty()
    bpy.ops.import_scene.gltf(filepath=str(Path('dist/km-assets',name+'.glb').absolute()))
    body=next(o for o in scene.objects if o.type=='MESH')
    body.dimensions=dims
    bpy.context.view_layer.update()
    pivot=sum((body.matrix_world@Vector(v) for v in body.bound_box),Vector())/8
    for i in range(8):
        a=i*tau/8
        cam.location=pivot+Vector((sin(a),-cos(a),.149))*6
        cam.rotation_euler=(pivot-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(Path('dist/bay',name+str(i)+'.webp').absolute())
        bpy.ops.render.render(write_still=True)
