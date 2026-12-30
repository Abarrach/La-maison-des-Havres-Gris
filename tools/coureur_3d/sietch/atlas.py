from PIL import Image,ImageChops
T='t/T_Lib_Pattern_Frem_SietchCarpet_0%d_D.png'
A=Image.new('RGB',(1368,684))
for i,k in enumerate((4,3,2)): A.paste(Image.open(T%k).convert('RGB').crop((0,0,512,1024)).resize((342,684),Image.LANCZOS),(i*342,0))
A.paste(Image.open('t/T_Env_Prop_Frem_Rug_02_D.png').convert('RGB').resize((342,684),Image.LANCZOS),(1026,0));A.save('tapis.png')
B=Image.new('RGB',(2048,1024),(128,128,255))
L=['Frem_Carvings_13','Frem_Carvings_14','Frem_Carvings_15','Frem_Carvings_16','Frem_Carvings_01','Frem_Carvings_06',None,'Frem_Carvings_05']
for i,n in enumerate(L):
    im=Image.open('t/T_BasicDecal_Env_%s_N.png'%n if n else 't/T_Player_Prop_Frem_MuralWorm_01_N.png').convert('RGB').resize((512,512),Image.LANCZOS);R,G,_=im.split()
    # DirectX -> OpenGL, puis bleu recalculé
    G=ImageChops.invert(G);px=Image.merge('RGB',(R,G,G));q=[]
    for r,g,_ in px.getdata():
        x=r/127.5-1;y=g/127.5-1;q.append((r,g,int((max(0,1-x*x-y*y)**.5)*127.5+127.5)))
    px.putdata(q);B.paste(px,(i%4*512,i//4*512))
B.save('relief.png')
