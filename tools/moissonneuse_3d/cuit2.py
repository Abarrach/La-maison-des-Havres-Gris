import bpy,sys,math,time
S='C:/Users/Abarrach/AppData/Local/Temp/claude/s/475419650051/scratchpad/moi/'
bpy.ops.wm.open_mainfile(filepath=S+'maille.blend')
T=2048;B=bpy.data.objects['BAS'];sc=bpy.context.scene
H=[x for x in bpy.data.objects if x.name.startswith('H_') and not x.name.startswith('H_feu')]
for x in bpy.data.objects:
  if x.name.startswith(('H_','B')): x.hide_render=False
RN={'chassis':'Chassis','cockpit':'Cockpit','chenilles':'LM_Treads','bec':'UT_Header','cuve':'UT_Cylinder','moteur':'Engine','energie':'PowerSupply'}
def mat(x):
  k=x.name[2:];m=x.data.materials[0];m.use_nodes=True;t=m.node_tree;t.nodes.clear();n=t.nodes.new;L=t.links.new
  def M(op,a,b=None,c=None,cl=False):
    q=n('ShaderNodeMath');q.operation=op;q.use_clamp=cl
    for i,v in enumerate((a,b,c)):
      if v is None: continue
      if isinstance(v,(int,float)): q.inputs[i].default_value=v
      else: L(v,q.inputs[i])
    return q.outputs[0]
  def mix(f,a,b,mode='MIX'):
    q=n('ShaderNodeMix');q.data_type='RGBA';q.blend_type=mode
    for s,v in((q.inputs[0],f),(q.inputs[6],a),(q.inputs[7],b)):
      if isinstance(v,(int,float)): s.default_value=v
      elif isinstance(v,tuple): s.default_value=(*v,1)
      else: L(v,s)
    return q.outputs[2]
  def ramp(v,a,b):
    q=n('ShaderNodeMapRange');q.interpolation_type='SMOOTHSTEP';L(v,q.inputs[0]);q.inputs[1].default_value=a;q.inputs[2].default_value=b;return q.outputs[0]
  geo=n('ShaderNodeNewGeometry');co=n('ShaderNodeTexCoord').outputs['Object']
  def bruit(ech,det=6,etir=None):
    q=n('ShaderNodeTexNoise');q.inputs['Scale'].default_value=ech;q.inputs['Detail'].default_value=det;v=co
    if etir: mp=n('ShaderNodeMapping');mp.inputs['Scale'].default_value=etir;L(co,mp.inputs[0]);v=mp.outputs[0]
    L(v,q.inputs['Vector']);return q.outputs['Fac']
  c=n('ShaderNodeVertexColor');c.layer_name='Col';sep=n('ShaderNodeSeparateColor');L(c.outputs[0],sep.inputs[0]);r,g,b=sep.outputs
  # zones : creme (136,134,118) alu (101,102,102) sombre (18) caoutchouc (6) or (255,182,106)
  creme=M('MULTIPLY',ramp(r,.45,.5),M('SUBTRACT',1,ramp(r,.7,.8)));orr=ramp(r,.7,.8);alu=M('MULTIPLY',ramp(r,.25,.35),M('SUBTRACT',1,ramp(r,.42,.47)));caou=M('SUBTRACT',1,ramp(r,.03,.06))
  sombre=M('MULTIPLY',ramp(r,.03,.06),M('SUBTRACT',1,ramp(r,.2,.3)))
  if k=='vitre':
    base=n('ShaderNodeRGB').outputs[0];base.default_value=(.012,.017,.022,1);metal=M('ADD',.0,0);rug=M('ADD',.12,0);ao=M('ADD',1,0);norm=None
    use=M('ADD',0,0)
  else:
    im=n('ShaderNodeTexImage');im.image=bpy.data.images.load(S+f'N/T_Veh_Ground_Choam_CIGC_{RN[k]}_N.jpg');im.image.colorspace_settings.name='Non-Color';uv=n('ShaderNodeUVMap');uv.uv_map='UVMap.001';L(uv.outputs[0],im.inputs[0])
    si=n('ShaderNodeSeparateColor');L(im.outputs[0],si.inputs[0]);nx,ny,aoJ=si.outputs
    X=M('SUBTRACT',M('MULTIPLY',nx,2),1.0);Y=M('SUBTRACT',M('MULTIPLY',ny,2),1.0);Z=M('SQRT',M('MAXIMUM',M('SUBTRACT',1,M('ADD',M('MULTIPLY',X,X),M('MULTIPLY',Y,Y))),.02))
    cb=n('ShaderNodeCombineColor');L(nx,cb.inputs[0]);L(M('SUBTRACT',1,ny),cb.inputs[1]);L(M('ADD',M('MULTIPLY',Z,.5),.5),cb.inputs[2])
    # hors depliage (noir) = plat
    ok=M('GREATER_THAN',M('ADD',nx,ny),.35);plat=mix(ok,(.5,.5,1),cb.outputs[0]);nm=n('ShaderNodeNormalMap');nm.uv_map='UVMap.001';nm.inputs[0].default_value=1.0;L(plat,nm.inputs[1])
    # petites bosses de tole martelee
    bp=n('ShaderNodeBump');bp.inputs['Strength'].default_value=.10;bp.inputs['Distance'].default_value=.02;L(bruit(5,3),bp.inputs['Height']);L(nm.outputs[0],bp.inputs['Normal']);norm=bp.outputs[0]
    a=n('ShaderNodeAmbientOcclusion');a.samples=12;a.inputs['Distance'].default_value=1.1;ao=M('POWER',a.outputs['AO'],1.15)
    a2=n('ShaderNodeAmbientOcclusion');a2.samples=10;a2.inputs['Distance'].default_value=.14;creux=M('SUBTRACT',1,a2.outputs['AO'])
    bv=n('ShaderNodeBevel');bv.samples=8;bv.inputs['Radius'].default_value=.035;dt=n('ShaderNodeVectorMath');dt.operation='DOT_PRODUCT';L(bv.outputs[0],dt.inputs[0]);L(geo.outputs['Normal'],dt.inputs[1]);ar=M('SUBTRACT',1,dt.outputs['Value'])
    arete=M('MULTIPLY',ramp(ar,.015,.12),M('SUBTRACT',1,ramp(creux,.25,.55)))
    gros=bruit(1.1);fin=bruit(7,8);coul=bruit(2.2,6,(1.6,1.6,.22));ps=n('ShaderNodeSeparateXYZ');L(co,ps.inputs[0]);z=ps.outputs[2];ns=n('ShaderNodeSeparateXYZ');L(geo.outputs['Normal'],ns.inputs[0]);nz=ns.outputs[2]
    use=ramp(M('ADD',M('MULTIPLY',arete,.55),M('MULTIPLY',fin,.62)),.60,.70)             # ecailles sur les aretes
    ecl=ramp(M('ADD',M('MULTIPLY',fin,.7),M('MULTIPLY',gros,.45)),.72,.77)              # eclats en pleine tole
    # teintes par zone (lineaires)
    cr=mix(ramp(gros,.35,.65),(.50,.40,.26),(.66,.55,.385));cr=mix(M('MULTIPLY',ramp(coul,.52,.70),.55),cr,(.20,.105,.045))   # coulures de rouille
    so=mix(ramp(gros,.35,.65),(.030,.027,.025),(.060,.052,.045));al=mix(ramp(fin,.35,.65),(.16,.145,.13),(.27,.25,.225))
    base=mix(creme,so,cr);base=mix(alu,base,al);base=mix(orr,base,mix(ramp(fin,.35,.65),(.33,.185,.075),(.44,.26,.11)));base=mix(caou,base,(.014,.013,.012))
    ecl2=M('MULTIPLY',M('MAXIMUM',use,M('MULTIPLY',ecl,.8)),M('MAXIMUM',creme,M('MULTIPLY',sombre,.6)))
    base=mix(ecl2,base,mix(ramp(gros,.4,.6),(.10,.055,.03),(.24,.215,.19)))            # sous la peinture : acier et rouille
    base=mix(M('MULTIPLY',ramp(creux,.12,.6),.75),base,(.035,.022,.013))                       # crasse des creux
    # sable : dessus des toles et bas de la machine
    sab=M('MAXIMUM',M('MULTIPLY',ramp(nz,.55,.95),ramp(M('ADD',gros,M('MULTIPLY',creux,.5)),.42,.68)),M('MULTIPLY',M('SUBTRACT',1,ramp(z,.15,1.7)),ramp(fin,.25,.6)));sab=M('MULTIPLY',sab,.72)
    base=mix(sab,base,(.50,.275,.115))
    metal=M('MULTIPLY',M('MAXIMUM',M('MAXIMUM',M('MULTIPLY',alu,.75),M('MULTIPLY',orr,.9)),M('MULTIPLY',ecl2,.6)),M('SUBTRACT',1,sab))
    rug=M('ADD',M('ADD',M('MULTIPLY',creme,.16),.40),M('ADD',M('MULTIPLY',M('SUBTRACT',fin,.5),.35),M('MULTIPLY',sab,.4)),None,True)
  orm=n('ShaderNodeCombineColor');L(ao,orm.inputs[0]);L(rug,orm.inputs[1]);L(metal,orm.inputs[2])
  em=n('ShaderNodeEmission');sortie=n('ShaderNodeOutputMaterial');bs=n('ShaderNodeBsdfDiffuse')
  if norm: L(norm,bs.inputs['Normal'])
  def mode(q):
    if q=='N': L(bs.outputs[0],sortie.inputs[0])
    else: L(base if q=='C' else orm.outputs[0],em.inputs[0]);L(em.outputs[0],sortie.inputs[0])
  return mode
modes=[mat(x) for x in H]
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=False
try:
  p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='HIP';p.get_devices();g=[d for d in p.devices if d.type=='HIP']
  for d in p.devices:d.use=d.type=='HIP'
  if g: sc.cycles.device='GPU'
  print('GPU',[d.name for d in g])
except Exception as e: print('cpu',e)
bm=bpy.data.materials.new('cible');bm.use_nodes=True;B.data.materials.clear();B.data.materials.append(bm);B.data.polygons.foreach_set('material_index',[0]*len(B.data.polygons));nt=bm.node_tree
bpy.ops.object.select_all(action='DESELECT')
for x in H:x.select_set(True)
B.select_set(True);bpy.context.view_layer.objects.active=B
bk=sc.render.bake;bk.use_selected_to_active=True;bk.cage_extrusion=.045;bk.max_ray_distance=.12;bk.margin=8
for q in ('C',):
  t0=time.time()
  for f in modes:f(q)
  im=bpy.data.images.new(q,T,T,float_buffer=False);im.colorspace_settings.name='sRGB' if q=='C' else 'Non-Color'
  if q=='N':im.generated_color=(.5,.5,1,1)
  nd=nt.nodes.new('ShaderNodeTexImage');nd.image=im;nt.nodes.active=nd
  sc.cycles.samples={'N':6,'C':10,'O':10}[q]
  bpy.ops.object.bake(type='NORMAL' if q=='N' else 'EMIT')
  im.filepath_raw=S+'cuit_'+q+'.png';im.file_format='PNG';im.save();print('CUIT',q,round(time.time()-t0,1))
