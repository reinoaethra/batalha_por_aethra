import * as THREE from 'https://esm.sh/three@0.187.0';
import { drawAethraNumeral } from './aethra-number-scripts.js';

const DICE_THEMES = {
  ixalan: { label: 'Ixalan bronze', body: 0x80603b, badge: 0x241a11, gold: 0xe5c17e, metalness: .78, roughness: .24, script: 'numeric' },
  aethra: { label: 'Ouro de Aethra', body: 0x8a642b, badge: 0x2d2110, gold: 0xffdf91, metalness: .82, roughness: .22, script: 'numeric' },
  obsidian: { label: 'Obsidiana', body: 0x252c38, badge: 0x101722, gold: 0x9fb7d5, metalness: .72, roughness: .25, script: 'numeric' },
  glacial: { label: 'Prata glacial', body: 0x9eafba, badge: 0x293c4d, gold: 0xd9efff, metalness: .86, roughness: .20, script: 'numeric' },
  runes: { label: 'Runas de Aethra', body: 0x263b32, badge: 0x101d19, gold: 0x9fe0b5, metalness: .82, roughness: .24, script: 'runes' },
  elvish: { label: 'Numerais Élficos', body: 0x526b5c, badge: 0x16291f, gold: 0xd8f1c9, metalness: .86, roughness: .20, script: 'elvish' }
};
const STL_CACHE = new Map();
const META_CACHE = new Map();
const STL_ASSETS = { 6: '../dice/d6_ixalan.stl', 10: '../dice/d10_pentagonal_bipyramid.stl', 12: '../dice/d12_dodecahedron.stl', 20: '../dice/d20_ixalan.stl' };
const FACE_METADATA_ASSETS = { 6: '../dice/d6_ixalan_faces.json', 12: '../dice/d12_dodecahedron_faces.json', 20: '../dice/d20_ixalan_faces.json' };
function diceTheme(key) { return DICE_THEMES[key] || DICE_THEMES.ixalan; }

let rapierPromise = null;
async function getRapier() {
  if (!rapierPromise) {
    rapierPromise = import('https://esm.sh/@dimforge/rapier3d-deterministic-compat@0.21.0?bundle')
      .then(async (module) => {
        const rapier = module.default || module;
        await rapier.init();
        return rapier;
      })
      .catch((error) => {
        console.warn('[Aethra Dice 3D] Physics engine unavailable; using the built-in 3D motion fallback.', error);
        return null;
      });
  }
  return rapierPromise;
}

const SIDE_GEOMETRIES = {
  4: () => new THREE.TetrahedronGeometry(1.08, 0),
  6: () => new THREE.BoxGeometry(1.72, 1.72, 1.72),
  8: () => new THREE.OctahedronGeometry(1.12, 0),
  12: () => new THREE.DodecahedronGeometry(1.12, 0),
  20: () => new THREE.IcosahedronGeometry(1.14, 0)
};

const GOLD = 0xd8b36e;
const UP = new THREE.Vector3(0, 1, 0);
const TABLE_TOP = -0.15;
const TABLE_CLEARANCE = 0.055;

function seededRandom(seed) {
  let value = (Number(seed) >>> 0) || 0xA37A42;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4294967296;
  };
}

function customD10Faces() {
  // Pentagonal trapezohedron: 12 vertices and 10 kite-shaped faces.
  const c0 = (Math.sqrt(5) - 1) / 4;
  const c1 = (Math.sqrt(5) + 1) / 4;
  const c2 = (Math.sqrt(5) + 3) / 4;
  const vertices = [
    [0,c0,c1],[0,c0,-c1],[0,-c0,c1],[0,-c0,-c1],
    [.5,.5,.5],[.5,.5,-.5],[-.5,-.5,.5],[-.5,-.5,-.5],
    [c2,-c1,0],[-c2,c1,0],[c0,c1,0],[-c0,-c1,0]
  ].map(v => new THREE.Vector3(v[0],v[1],v[2]));
  const faceIndices = [
    [8,2,6,11],[8,11,7,3],[8,3,1,5],[8,5,10,4],[8,4,0,2],
    [9,0,4,10],[9,10,5,1],[9,1,3,7],[9,7,11,6],[9,6,2,0]
  ];
  return faceIndices.map(indices => indices.map(index => vertices[index].clone()));
}

function vectorKey(vector, digits = 3) {
  return `${vector.x.toFixed(digits)},${vector.y.toFixed(digits)},${vector.z.toFixed(digits)}`;
}

function geometryToFaces(geometry) {
  const flat = geometry.toNonIndexed();
  const attr = flat.getAttribute('position');
  const groups = new Map();
  for (let i = 0; i < attr.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(attr, i);
    let b = new THREE.Vector3().fromBufferAttribute(attr, i + 1);
    let c = new THREE.Vector3().fromBufferAttribute(attr, i + 2);
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    if (normal.dot(center) < 0) {
      const temp = b; b = c; c = temp; normal.negate();
    }
    const plane = normal.dot(a);
    const key = `${vectorKey(normal, 3)}|${plane.toFixed(3)}`;
    if (!groups.has(key)) groups.set(key, { normal, points: new Map() });
    const group = groups.get(key);
    [a,b,c].forEach(point => group.points.set(vectorKey(point, 4), point));
  }
  flat.dispose();
  return [...groups.values()].map(group => {
    const points = [...group.points.values()];
    const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
    const normal = group.normal.clone();
    let reference = Math.abs(normal.y) > .92 ? new THREE.Vector3(1,0,0) : UP;
    const axisX = new THREE.Vector3().crossVectors(reference, normal).normalize();
    const axisY = new THREE.Vector3().crossVectors(normal, axisX).normalize();
    points.sort((p1,p2) => {
      const v1 = p1.clone().sub(center), v2 = p2.clone().sub(center);
      return Math.atan2(v1.dot(axisY),v1.dot(axisX)) - Math.atan2(v2.dot(axisY),v2.dot(axisX));
    });
    return { points, center, normal };
  });
}

function createFaces(sides) {
  if (sides === 10) return customD10Faces().map(points => {
    const normal = new THREE.Vector3().crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0])).normalize();
    const center = points.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).multiplyScalar(1/points.length);
    if (normal.dot(center) < 0) { points.reverse(); normal.negate(); }
    return { points, center, normal };
  });
  const factory = SIDE_GEOMETRIES[sides];
  if (!factory) throw new Error(`Unsupported die: D${sides}`);
  const geometry = factory();
  const faces = geometryToFaces(geometry);
  geometry.dispose();
  return faces;
}

function assignFaceValues(faces,sides){
  if([6,8,10,12,20].includes(sides)){
    const remaining=faces.slice();let low=1,high=sides;
    while(remaining.length>=2){
      const face=remaining.shift();let bestIndex=0,bestDot=Infinity;
      for(let i=0;i<remaining.length;i++){
        const dot=face.normal.dot(remaining[i].normal);
        if(dot<bestDot){bestDot=dot;bestIndex=i;}
      }
      const opposite=remaining.splice(bestIndex,1)[0];
      face.value=low++;opposite.value=high--;
    }
    if(remaining.length)remaining[0].value=low;
  }else faces.forEach((face,index)=>{face.value=index+1;});
  return faces;
}

function createLabelAtlas(themeKey = 'ixalan') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const theme = diceTheme(themeKey);
  const cols = 5, rows = 4, cellW = canvas.width / cols, cellH = canvas.height / rows;
  for (let value = 1; value <= 20; value++) {
    const col = (value - 1) % cols, row = Math.floor((value - 1) / cols);
    const x = col * cellW, y = row * cellH;
    const pad = 18;
    const bx = x + pad, by = y + pad, bw = cellW - pad * 2, bh = cellH - pad * 2;
    const radius = 25;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 7;
    ctx.beginPath(); ctx.roundRect(bx,by,bw,bh,radius);
    const fill = ctx.createLinearGradient(bx,by,bx+bw,by+bh);
    fill.addColorStop(0,'#51402a'); fill.addColorStop(.48,'#211b16'); fill.addColorStop(1,'#5a4528');
    ctx.fillStyle = fill; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 9; ctx.strokeStyle = '#d7b36b'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,235,183,.75)';
    ctx.beginPath(); ctx.roundRect(bx+11,by+11,bw-22,bh-22,Math.max(8,radius-7)); ctx.stroke();
    if (theme.script === 'runes' || theme.script === 'elvish') {
      const drawn=drawAethraNumeral(ctx, value, theme.script, `#${theme.gold.toString(16).padStart(6,'0')}`, { x: x+cellW/2, y: y+cellH/2+2, size: 148 });
      if(!drawn){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${value>=10?112:132}px Georgia,serif`;ctx.fillStyle='#f4dfaa';ctx.fillText(String(value),x+cellW/2,y+cellH/2+3);}
    } else {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${value>=10?112:132}px Georgia, serif`;
      ctx.lineWidth = 8; ctx.strokeStyle = '#261a0d'; ctx.strokeText(String(value),x+cellW/2,y+cellH/2+3);
      ctx.fillStyle = '#f4dfaa'; ctx.fillText(String(value),x+cellW/2,y+cellH/2+3);
    }
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  texture.needsUpdate = true;
  return texture;
}

const labelAtlasCache = new Map();
function getLabelAtlas(themeKey) { if (!labelAtlasCache.has(themeKey)) labelAtlasCache.set(themeKey, createLabelAtlas(themeKey)); return labelAtlasCache.get(themeKey); }
function buildGeneratedDieMesh(sides, seed, themeKey = 'ixalan') {
  const random = seededRandom(seed);
  const faces = assignFaceValues(createFaces(sides),sides);
  // Cada face tem numeração fixa; faces opostas somam o valor clássico do dado quando aplicável.
  const positions = [], edgePositions = [], labelPositions = [], labelUvs = [], labelIndices = [];
  const uniqueVertices = new Map(), uniqueEdges = new Set();

  for (const face of faces) {
    const points = face.points;
    for (let i = 1; i < points.length - 1; i++) {
      const tri = [points[0], points[i], points[i+1]];
      const normal = new THREE.Vector3().crossVectors(tri[1].clone().sub(tri[0]),tri[2].clone().sub(tri[0])).normalize();
      if (normal.dot(face.normal) < 0) [tri[1],tri[2]] = [tri[2],tri[1]];
      tri.forEach(point => positions.push(point.x,point.y,point.z));
    }
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i+1)%points.length];
      const ka=vectorKey(a,4), kb=vectorKey(b,4);
      uniqueVertices.set(ka,a); uniqueVertices.set(kb,b);
      const edgeKey=[ka,kb].sort().join('|');
      if (!uniqueEdges.has(edgeKey)) { uniqueEdges.add(edgeKey); edgePositions.push(a.x,a.y,a.z,b.x,b.y,b.z); }
    }

    const center = face.center.clone();
    const normal = face.normal.clone().normalize();
    const ref = Math.abs(normal.y) > .92 ? new THREE.Vector3(1,0,0) : UP;
    const axisX = new THREE.Vector3().crossVectors(ref,normal).normalize();
    const axisY = new THREE.Vector3().crossVectors(normal,axisX).normalize();
    face.labelAxisY = axisY.clone();
    let inRadius = Infinity;
    for (let i=0;i<points.length;i++) {
      const a=points[i], b=points[(i+1)%points.length], edge=b.clone().sub(a);
      inRadius=Math.min(inRadius,new THREE.Vector3().crossVectors(edge,center.clone().sub(a)).length()/edge.length());
    }
    const w=Math.max(.16,inRadius*1.38), h=Math.max(.13,inRadius*.91), z=normal.clone().multiplyScalar(.018);
    const corners=[
      center.clone().addScaledVector(axisX,-w/2).addScaledVector(axisY,-h/2).add(z),
      center.clone().addScaledVector(axisX,w/2).addScaledVector(axisY,-h/2).add(z),
      center.clone().addScaledVector(axisX,w/2).addScaledVector(axisY,h/2).add(z),
      center.clone().addScaledVector(axisX,-w/2).addScaledVector(axisY,h/2).add(z)
    ];
    const value=face.value, col=(value-1)%5, row=Math.floor((value-1)/5), margin=.075;
    const u0=col/5+margin/5, u1=(col+1)/5-margin/5;
    const v1=1-row/4-margin/4, v0=1-(row+1)/4+margin/4;
    const base=labelPositions.length/3;
    corners.forEach(p=>labelPositions.push(p.x,p.y,p.z));
    labelUvs.push(u0,v0,u1,v0,u1,v1,u0,v1);
    labelIndices.push(base,base+1,base+2,base,base+2,base+3);
  }

  const dieGroup=new THREE.Group();
  const bodyGeometry=new THREE.BufferGeometry();
  bodyGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  bodyGeometry.computeVertexNormals();
  const theme=diceTheme(themeKey);
  const bodyMaterial=new THREE.MeshPhysicalMaterial({color:theme.body,metalness:theme.metalness,roughness:theme.roughness,clearcoat:.9,clearcoatRoughness:.18,flatShading:true});
  const bodyMesh=new THREE.Mesh(bodyGeometry,bodyMaterial); bodyMesh.castShadow=true; bodyMesh.receiveShadow=true; dieGroup.add(bodyMesh);

  const edgesGeometry=new THREE.BufferGeometry();
  edgesGeometry.setAttribute('position',new THREE.Float32BufferAttribute(edgePositions,3));
  const edgeMesh=new THREE.LineSegments(edgesGeometry,new THREE.LineBasicMaterial({color:theme.gold,transparent:true,opacity:.95}));
  edgeMesh.renderOrder=2; dieGroup.add(edgeMesh);

  const labelAtlas=getLabelAtlas(themeKey);
  const labelGeometry=new THREE.BufferGeometry();
  labelGeometry.setAttribute('position',new THREE.Float32BufferAttribute(labelPositions,3));
  labelGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(labelUvs,2));
  labelGeometry.setIndex(labelIndices); labelGeometry.computeVertexNormals();
  const labelMaterial=new THREE.MeshStandardMaterial({map:labelAtlas,metalness:.42,roughness:.34,transparent:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const labels=new THREE.Mesh(labelGeometry,labelMaterial); labels.renderOrder=3; dieGroup.add(labels);

  const startEuler=new THREE.Euler((random()-.5)*Math.PI*2,(random()-.5)*Math.PI*2,(random()-.5)*Math.PI*2,'XYZ');
  const startQuaternion=new THREE.Quaternion().setFromEuler(startEuler);
  const vertices=[...uniqueVertices.values()];
  return {group:dieGroup,faces,vertices,colliderVertices:vertices,startQuaternion,dispose(){bodyGeometry.dispose();bodyMaterial.dispose();edgesGeometry.dispose();edgeMesh.material.dispose();labelGeometry.dispose();labelMaterial.dispose();}};
}

// Modelos STL: D6 Ixalan, D10 bipirâmide pentagonal, D12 dodecaedro (upload nomeado decaedro) e D20 Ixalan.
// O carregamento é local ao GitHub Pages; se um STL falhar, o dado geométrico clássico é usado como fallback.
function loadStlData(sides) {
  if (!STL_CACHE.has(sides)) {
    const path=STL_ASSETS[sides];
    const promise=(async()=>{
      if(!path) throw new Error(`Não existe modelo STL para D${sides}`);
      const response=await fetch(new URL(path,import.meta.url));
      if(!response.ok) throw new Error(`Não foi possível carregar o modelo STL D${sides} (${response.status})`);
      const buffer=await response.arrayBuffer();
      if(buffer.byteLength<84) throw new Error(`Arquivo STL D${sides} inválido.`);
      const view=new DataView(buffer),count=view.getUint32(80,true);
      if(!count||84+count*50>buffer.byteLength) throw new Error(`Malha STL D${sides} incompleta.`);
      const rawPositions=new Float32Array(count*9),rawNormals=new Float32Array(count*9);
      let offset=84,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      
      for(let face=0;face<count;face++){
        const nx=view.getFloat32(offset,true),ny=view.getFloat32(offset+4,true),nz=view.getFloat32(offset+8,true);offset+=12;
        const normal=[nx,nz,-ny];
        const nl=Math.hypot(...normal)||1;
        for(let k=0;k<3;k++){
          const x=view.getFloat32(offset,true),y=view.getFloat32(offset+4,true),z=view.getFloat32(offset+8,true);offset+=12;
          const point=[x,z,-y];
          for(let axis=0;axis<3;axis++){min[axis]=Math.min(min[axis],point[axis]);max[axis]=Math.max(max[axis],point[axis]);}
          const index=face*9+k*3;rawPositions[index]=x;rawPositions[index+1]=z;rawPositions[index+2]=-y;
          rawNormals[index]=normal[0]/nl;rawNormals[index+1]=normal[1]/nl;rawNormals[index+2]=normal[2]/nl;
        }
        offset+=2;
      }
      const center=min.map((v,i)=>(v+max[i])/2),scale=2.25/Math.max(max[0]-min[0],max[1]-min[1],max[2]-min[2]);
      const positions=new Float32Array(rawPositions.length);
      for(let i=0;i<rawPositions.length;i+=3){
        positions[i]=(rawPositions[i]-center[0])*scale;
        positions[i+1]=(rawPositions[i+1]-center[1])*scale;
        positions[i+2]=(rawPositions[i+2]-center[2])*scale;
      }
      // Usa vértices compactos da forma-base para colisão; gravuras e relevos não entram na física.
      // D6 usa os 8 cantos do cubo chanfrado; D12 e D20 usam os vértices dos poliedros-base.
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
      geometry.setAttribute('normal',new THREE.BufferAttribute(rawNormals,3));
      geometry.computeBoundingSphere();
      const unique=new Map();
      for(let i=0;i<positions.length;i+=3){const v=new THREE.Vector3(positions[i],positions[i+1],positions[i+2]);unique.set(vectorKey(v,5),v);}
      return {geometry,vertices:[...unique.values()],count};
    })();
    STL_CACHE.set(sides,promise);
  }
  return STL_CACHE.get(sides).then(data=>({geometry:data.geometry.clone(),vertices:data.vertices.map(v=>v.clone()),count:data.count}));
}

async function loadStlFaceMetadata(sides){
  const file=FACE_METADATA_ASSETS[sides];
  if(!file) throw new Error(`Metadados das faces do D${sides} indisponíveis.`);
  if(!META_CACHE.has(sides)) META_CACHE.set(sides,(async()=>{
    const response=await fetch(new URL(file,import.meta.url));
    if(!response.ok) throw new Error(`Metadados das faces do D${sides} indisponíveis.`);
    const data=await response.json();
    const expected={6:{faces:6,vertices:8},12:{faces:12,vertices:20},20:{faces:20,vertices:12}}[sides];
    if(!expected||!Array.isArray(data.faces)||data.faces.length!==expected.faces||!Array.isArray(data.supportVertices)||data.supportVertices.length!==expected.vertices)throw new Error(`Metadados das faces do D${sides} inválidos.`);
    if(data.faces.some(face=>!Array.isArray(face.points)||face.points.length<(sides===6?4:sides===12?5:3)||!Array.isArray(face.center)||!Array.isArray(face.normal)))throw new Error(`Geometria de faces do D${sides} incompleta.`);
    return data;
  })());
  return META_CACHE.get(sides);
}

function faceTextTexture(value,theme){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,256,256);
  if (theme.script === 'runes' || theme.script === 'elvish') {
    const drawn=drawAethraNumeral(ctx,value,theme.script,`#${theme.gold.toString(16).padStart(6,'0')}`,{x:128,y:128,size:164});
    if(!drawn){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${value>=10?104:138}px Georgia,serif`;ctx.fillStyle=`#${theme.gold.toString(16).padStart(6,'0')}`;ctx.fillText(String(value),128,126);}
  } else {
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${value>=10?104:138}px Georgia,serif`;
    ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowBlur=9;ctx.shadowOffsetY=4;
    ctx.lineWidth=9;ctx.strokeStyle='#160f08';ctx.strokeText(String(value),128,126);
    ctx.shadowColor='transparent';ctx.fillStyle=`#${theme.gold.toString(16).padStart(6,'0')}`;ctx.fillText(String(value),128,126);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;return texture;
}

function badgeQuaternion(face){
  const normal=face.normal.clone().normalize(),axisY=face.labelAxisY.clone().normalize();
  const align=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
  const currentUp=new THREE.Vector3(0,1,0).applyQuaternion(align).normalize();
  const angle=Math.atan2(normal.dot(new THREE.Vector3().crossVectors(currentUp,axisY)),currentUp.dot(axisY));
  return new THREE.Quaternion().setFromAxisAngle(normal,angle).multiply(align);
}

function createFaceBadge(face,sides,theme,resources){
  const points=face.points,center=face.center.clone(),normal=face.normal.clone().normalize();
  const axisX=new THREE.Vector3(),axisY=new THREE.Vector3();
  const reference=Math.abs(normal.y)>.92?new THREE.Vector3(1,0,0):UP;
  axisX.crossVectors(reference,normal).normalize();axisY.crossVectors(normal,axisX).normalize();face.labelAxisY=axisY;
  let inRadius=Infinity;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],edge=b.clone().sub(a);
    inRadius=Math.min(inRadius,new THREE.Vector3().crossVectors(edge,center.clone().sub(a)).length()/Math.max(.0001,edge.length()));
  }
  // Pequena medalha numerada cobre o algarismo original do STL e garante que a face final mostre o resultado lógico.
  const radius=Math.max(.12,Math.min(sides===20?.245:.27,inRadius*.94));
  const group=new THREE.Group();group.position.copy(center).addScaledVector(normal,.045);group.quaternion.copy(badgeQuaternion(face));
  const backingMat=new THREE.MeshPhysicalMaterial({color:theme.badge,metalness:.72,roughness:.27,clearcoat:.8,side:THREE.DoubleSide});resources.materials.push(backingMat);
  const backing=new THREE.Mesh(new THREE.CircleGeometry(radius,32),backingMat);backing.position.z=.003;backing.castShadow=true;group.add(backing);resources.geometries.push(backing.geometry);
  const rimMat=new THREE.MeshStandardMaterial({color:theme.gold,metalness:.88,roughness:.23,side:THREE.DoubleSide});resources.materials.push(rimMat);
  const rim=new THREE.Mesh(new THREE.RingGeometry(radius*.84,radius,32),rimMat);rim.position.z=.008;group.add(rim);resources.geometries.push(rim.geometry);
  const texture=faceTextTexture(face.value,theme);resources.textures.push(texture);
  const labelMat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide});resources.materials.push(labelMat);
  const label=new THREE.Mesh(new THREE.PlaneGeometry(radius*1.58,radius*1.58),labelMat);label.position.z=.012;group.add(label);resources.geometries.push(label.geometry);
  return group;
}

async function buildImportedDieMesh(sides,seed,themeKey){
  const loaded=await loadStlData(sides),theme=diceTheme(themeKey),dieGroup=new THREE.Group(),resources={geometries:[loaded.geometry],materials:[],textures:[]};
  let faces=[],supportVertices=loaded.vertices;
  if(FACE_METADATA_ASSETS[sides]){
    const meta=await loadStlFaceMetadata(sides);
    faces=meta.faces.map(face=>({points:face.points.map(p=>new THREE.Vector3(...p)),center:new THREE.Vector3(...face.center),normal:new THREE.Vector3(...face.normal)}));
    supportVertices=meta.supportVertices.map(p=>new THREE.Vector3(...p));
  }else{
    faces=geometryToFaces(loaded.geometry.clone());
  }
  faces=assignFaceValues(faces,sides);
  const bodyMaterial=new THREE.MeshPhysicalMaterial({color:theme.body,metalness:theme.metalness,roughness:theme.roughness,clearcoat:.92,clearcoatRoughness:.16,flatShading:false});
  resources.materials.push(bodyMaterial);
  const body=new THREE.Mesh(loaded.geometry,bodyMaterial);body.castShadow=true;body.receiveShadow=true;dieGroup.add(body);
  for(const face of faces) dieGroup.add(createFaceBadge(face,sides,theme,resources));
  const random=seededRandom(seed),startEuler=new THREE.Euler((random()-.5)*Math.PI*2,(random()-.5)*Math.PI*2,(random()-.5)*Math.PI*2,'XYZ');
  return {group:dieGroup,faces,vertices:supportVertices,colliderVertices:supportVertices,supportVertices,startQuaternion:new THREE.Quaternion().setFromEuler(startEuler),dispose(){resources.geometries.forEach(g=>g.dispose());resources.materials.forEach(m=>m.dispose());resources.textures.forEach(t=>t.dispose());}};
}

async function buildDieMesh(sides,seed,themeKey='ixalan'){
  if(STL_ASSETS[sides]){
    try{return await buildImportedDieMesh(sides,seed,themeKey);}
    catch(error){console.warn(`[Aethra Dice 3D] STL D${sides} indisponível; usando geometria clássica.`,error);}
  }
  return buildGeneratedDieMesh(sides,seed,themeKey);
}

function configureTopDownCamera(camera,width,height) {
  const aspect=Math.max(.45,width/Math.max(1,height));
  const viewHeight=aspect<1.05?18.5:13.1;
  const viewWidth=viewHeight*aspect;
  camera.left=-viewWidth/2;camera.right=viewWidth/2;
  camera.top=viewHeight/2;camera.bottom=-viewHeight/2;
  camera.near=.1;camera.far=55;
  camera.position.set(0,24,0);
  camera.up.set(0,0,-1);
  camera.lookAt(0,0,0);
  camera.updateProjectionMatrix();
}

function createScene(renderer, width, height) {
  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0x070b12,24,48);
  const camera=new THREE.OrthographicCamera(-10,10,6,-6,.1,55);
  configureTopDownCamera(camera,width,height);
  scene.add(new THREE.HemisphereLight(0xc2d1e7,0x241a12,1.85));
  const key=new THREE.DirectionalLight(0xffe6b5,3.25); key.position.set(-4,12,5); scene.add(key);
  const rim=new THREE.DirectionalLight(0x8b9fc6,1.9); rim.position.set(6,8,-7); scene.add(rim);
  const goldLight=new THREE.PointLight(0xd7a653,32,22,2); goldLight.position.set(-1,7,2); scene.add(goldLight);
  const fill=new THREE.PointLight(0x7690b7,14,20,2); fill.position.set(4,5,7); scene.add(fill);

  const floor=new THREE.Mesh(new THREE.BoxGeometry(20,.30,12),new THREE.MeshStandardMaterial({color:0x101720,metalness:.58,roughness:.4}));
  floor.position.y=-.30;floor.receiveShadow=true;scene.add(floor);
  const floorEdges=new THREE.LineSegments(new THREE.EdgesGeometry(floor.geometry),new THREE.LineBasicMaterial({color:0x80623b,transparent:true,opacity:.55}));
  floorEdges.position.copy(floor.position);scene.add(floorEdges);
  const runeRing=new THREE.Mesh(new THREE.TorusGeometry(4.3,.012,5,100),new THREE.MeshBasicMaterial({color:0xb68b4c,transparent:true,opacity:.20}));
  runeRing.rotation.x=Math.PI/2;runeRing.position.y=TABLE_TOP+.012;scene.add(runeRing);
  const marks=new THREE.Group();
  const markMaterial=new THREE.LineBasicMaterial({color:0x987343,transparent:true,opacity:.18});
  for(let x=-8;x<=8;x+=2){
    const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,TABLE_TOP+.008,-5.4),new THREE.Vector3(x,TABLE_TOP+.008,5.4)]);
    marks.add(new THREE.Line(geometry,markMaterial));
  }
  for(let z=-4;z<=4;z+=2){
    const geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-9.4,TABLE_TOP+.009,z),new THREE.Vector3(9.4,TABLE_TOP+.009,z)]);
    marks.add(new THREE.Line(geometry,markMaterial));
  }
  scene.add(marks);
  renderer.setClearColor(0x05080d,0);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
  renderer.setSize(width,height,false);
  return {scene,camera,floor,floorEdges,runeRing,marks};
}

function createRapierWorld(RAPIER) {
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  world.timestep=1/60;
  const addFixed=(x,y,z,hx,hy,hz)=>{
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z));
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx,hy,hz).setFriction(.48).setRestitution(.38),body);
  };
  // Piso visual: centro -0,30 e espessura 0,30. O colisor termina no mesmo topo y=-0,15.
  addFixed(0,-.30,0,10,.15,6);
  // Paredes contínuas desde a superfície do tampo.
  addFixed(-9.84,1.45,0,.16,1.60,6);
  addFixed(9.84,1.45,0,.16,1.60,6);
  addFixed(0,1.45,-5.84,10,1.60,.16);
  addFixed(0,1.45,5.84,10,1.60,.16);
  return world;
}

function createPhysicsDice(RAPIER, world, die, index, count, random, layout={}) {
  const columns=Math.min(layout.columns||5,Math.ceil(Math.sqrt(count)));
  const rows=Math.ceil(count/columns);
  const col=index%columns,row=Math.floor(index/columns);
  const gap=layout.gap||3.0,rowGap=layout.rowGap||2.35;
  const targetX=(col-(Math.min(count,columns)-1)/2)*gap;
  const targetZ=(row-(rows-1)/2)*rowGap;
  const x=targetX+(random()-.5)*1.15;
  const z=count===1?4.65:targetZ+(random()-.5)*1.25;
  const y=3.2+random()*1.25;
  const q=die.startQuaternion;
  const vx=count===1?6.5+random()*2.1:(-targetX*.12+(random()-.5)*4.8);
  const vz=count===1?-6.0-random()*1.5:(random()-.5)*5.2-(targetZ*.08);
  const bodyDesc=RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(x,y,z)
    .setRotation({x:q.x,y:q.y,z:q.z,w:q.w})
    .setLinvel({x:vx,y:-.8-random()*1.3,z:vz})
    .setAngvel({x:(random()-.5)*17,y:(random()-.5)*19,z:(random()-.5)*17})
    .setLinearDamping(.12).setAngularDamping(.16).setCanSleep(true).setCcdEnabled(true);
  const body=world.createRigidBody(bodyDesc);
  const colliderVertices=die.colliderVertices||die.vertices;
  const raw=new Float32Array(colliderVertices.flatMap(v=>[v.x,v.y,v.z]));
  let collider=RAPIER.ColliderDesc.convexHull(raw);
  if (!collider) collider=RAPIER.ColliderDesc.ball(.94);
  world.createCollider(collider.setDensity(1.0).setFriction(.48).setRestitution(.40),body);
  return {body,die,startX:x,startZ:z,index,targetX,targetZ};
}

function alignQuaternion(face) {
  const normal=face.normal.clone().normalize();
  const align=new THREE.Quaternion().setFromUnitVectors(normal,UP);
  // Alinha o eixo vertical do algarismo à parte superior da tela na câmera superior.
  const faceUp=(face.labelAxisY||new THREE.Vector3(0,1,0)).clone().applyQuaternion(align).normalize();
  const screenUp=new THREE.Vector3(0,0,-1);
  const signedAngle=Math.atan2(UP.dot(new THREE.Vector3().crossVectors(faceUp,screenUp)),faceUp.dot(screenUp));
  const yaw=new THREE.Quaternion().setFromAxisAngle(UP,signedAngle);
  return yaw.multiply(align);
}

function supportHeightForRotation(die, quaternion, clearance=TABLE_CLEARANCE) {
  let lowest=Infinity;
  for (const vertex of (die.supportVertices||die.vertices)) {
    const rotatedY=vertex.clone().applyQuaternion(quaternion).y;
    if (rotatedY<lowest) lowest=rotatedY;
  }
  return TABLE_TOP-lowest+clearance;
}

function runKinematicFallback(dice, options, scene) {
  const duration=options.duration||3000;
  const layout=options.layout||{columns:5,gap:3,rowGap:2.35,finalGap:3,finalRowGap:2.45};
  const random=seededRandom(options.seed);
  const starts=dice.map((entry,index)=>{
    const columns=Math.min(layout.columns||5,Math.ceil(Math.sqrt(dice.length)));
    const rows=Math.ceil(dice.length/columns),col=index%columns,row=Math.floor(index/columns);
    const x=dice.length===1?-6:(col-(columns-1)/2)*(layout.gap||3);
    const z=dice.length===1?4.7:(row-(rows-1)/2)*(layout.rowGap||2.35);
    const group=entry.die.group;
    group.position.set(x+(random()-.5),3.5+random(),z+(random()-.5));
    group.quaternion.copy(entry.die.startQuaternion);
    const face=entry.die.faces.find(f=>f.value===entry.value)||entry.die.faces[0];
    const target=alignQuaternion(face),startQ=group.quaternion.clone();
    group.position.y=Math.max(group.position.y,supportHeightForRotation(entry.die,startQ)+1.3);
    return {entry,group,start:group.position.clone(),rotation:startQ,target,face};
  });
  return new Promise(resolve=>{
    const start=performance.now();
    const frame=now=>{
      if(!options.overlay.isConnected){resolve();return;}
      const t=Math.min(1,(now-start)/duration);
      starts.forEach((item,index)=>{
        const roll=Math.min(1,t/.80),ease=roll*roll*(3-2*roll);
        const columns=Math.min(layout.columns||5,Math.ceil(Math.sqrt(starts.length)));
        const rows=Math.ceil(starts.length/columns),col=index%columns,row=Math.floor(index/columns);
        const x=(col-(columns-1)/2)*(layout.finalGap||3),z=(row-(rows-1)/2)*(layout.finalRowGap||2.45);
        item.group.position.x=THREE.MathUtils.lerp(item.start.x,x,ease);
        item.group.position.z=THREE.MathUtils.lerp(item.start.z,z,ease);
        if(t<.80){
          const spin=new THREE.Quaternion().setFromEuler(new THREE.Euler(t*15+index*.7,t*18+index*.4,t*19+index*.6));
          item.group.quaternion.copy(item.rotation).multiply(spin);
          item.group.position.y=supportHeightForRotation(item.entry.die,item.group.quaternion)+Math.abs(Math.sin(t*Math.PI*6+index*.45))*1.15*Math.pow(1-t,1.2);
        }else{
          const settle=(t-.80)/.20,e=settle*settle*(3-2*settle);
          item.group.quaternion.slerpQuaternions(item.rotation,item.target,e);
          const support=supportHeightForRotation(item.entry.die,item.group.quaternion);
          item.group.position.y=Math.max(support,THREE.MathUtils.lerp(item.group.position.y,support,.4+e*.6));
        }
      });
      options.render();
      if(t<1)requestAnimationFrame(frame);else resolve();
    };
    requestAnimationFrame(frame);
  });
}

async function runPhysicsRoll(RAPIER,dice,options,scene) {
  const world=createRapierWorld(RAPIER),random=seededRandom(options.seed);
  const layout=options.layout||{columns:5,gap:3,rowGap:2.35,finalGap:3,finalRowGap:2.45};
  const actors=dice.map((entry,index)=>createPhysicsDice(RAPIER,world,entry.die,index,dice.length,random,layout));
  const finalTargets=actors.map(actor=>alignQuaternion(actor.die.faces.find(f=>f.value===actor.die.value)||actor.die.faces[0]));
  const fixedStep=1/60,minSteps=Math.max(1,Math.round((options.duration||2900)/1000*60));
  const maxSteps=Math.max(minSteps+60,Math.round((options.maxDuration||4300)/1000*60));
  let last=performance.now(),accumulator=0,physicsSteps=0,quietSteps=0,finalizing=false,finalStart=0,finalStates=[];
  return new Promise(resolve=>{
    const frame=now=>{
      if(!options.overlay.isConnected){world.free();resolve();return;}
      const dt=Math.min(.20,Math.max(0,(now-last)/1000));last=now;accumulator+=dt;
      if(!finalizing){
        let safety=0;
        while(accumulator>=fixedStep&&safety<12&&physicsSteps<maxSteps){world.step();accumulator-=fixedStep;safety++;physicsSteps++;}
        actors.forEach(actor=>{const p=actor.body.translation(),q=actor.body.rotation();actor.die.group.position.set(p.x,p.y,p.z);actor.die.group.quaternion.set(q.x,q.y,q.z,q.w)});
        if(physicsSteps>=minSteps){
          const allCalm=actors.every(actor=>{const v=actor.body.linvel(),w=actor.body.angvel();return actor.body.isSleeping?.()===true||(Math.hypot(v.x,v.y,v.z)<.24&&Math.hypot(w.x,w.y,w.z)<1.45)});
          quietSteps=allCalm?quietSteps+1:0;
        }
        if((physicsSteps>=minSteps&&quietSteps>=14)||physicsSteps>=maxSteps){
          finalizing=true;finalStart=now;
          const columns=Math.min(layout.columns||5,Math.ceil(Math.sqrt(actors.length))),rows=Math.ceil(actors.length/columns);
          finalStates=actors.map((actor,index)=>{
            const p=actor.die.group.position.clone(),q=actor.die.group.quaternion.clone(),col=index%columns,row=Math.floor(index/columns);
            const endQ=finalTargets[index],x=(col-(columns-1)/2)*(layout.finalGap||3),z=(row-(rows-1)/2)*(layout.finalRowGap||2.45);
            return {actor,group:actor.die.group,start:new THREE.Vector3(p.x,Math.max(p.y,supportHeightForRotation(actor.die,q)),p.z),end:new THREE.Vector3(x,supportHeightForRotation(actor.die,endQ),z),rotation:q,target:endQ};
          });
        }
      }else{
        const settleDuration=options.settleDuration||700,t=Math.min(1,(now-finalStart)/settleDuration),ease=t*t*(3-2*t);
        finalStates.forEach(item=>{
          item.group.quaternion.slerpQuaternions(item.rotation,item.target,ease);
          const support=supportHeightForRotation(item.actor.die,item.group.quaternion);
          item.group.position.x=THREE.MathUtils.lerp(item.start.x,item.end.x,ease);
          item.group.position.z=THREE.MathUtils.lerp(item.start.z,item.end.z,ease);
          item.group.position.y=Math.max(support,THREE.MathUtils.lerp(item.start.y,item.end.y,ease));
        });
        if(t>=1){world.free();resolve();}
      }
      options.render();
      if(!finalizing||now-finalStart<(options.settleDuration||700))requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

export async function play(overlay, config) {
  if (!window.WebGLRenderingContext && !window.WebGL2RenderingContext) throw new Error('Este navegador não disponibiliza WebGL para os dados 3D.');
  const rapierLoading=getRapier();
  const diceInput=Array.isArray(config.dice)?config.dice:[];
  if(!diceInput.length) throw new Error('Nenhum dado foi informado para a animação.');
  overlay.innerHTML=`<div class="v426-dice-scene"><canvas class="v426-dice-canvas" aria-label="Dados tridimensionais rolando"></canvas><div class="v426-dice-hud"><div class="v426-dice-kicker">${config.kicker||'ROLAGEM DE DADOS'}</div><h2>${config.title||'Os dados estão rolando'}</h2><p class="v426-dice-status">Os dados foram lançados...</p><div class="v426-dice-final" hidden></div><button class="btn btn-secondary btn-small v426-dice-continue" type="button">Continuar</button></div></div>`;
  const canvas=overlay.querySelector('canvas');
  const status=overlay.querySelector('.v426-dice-status');
  const final=overlay.querySelector('.v426-dice-final');
  const button=overlay.querySelector('.v426-dice-continue');
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:window.devicePixelRatio<2, powerPreference:'high-performance',depth:true,stencil:false});
  const size=()=>({width:Math.max(320,overlay.clientWidth||window.innerWidth),height:Math.max(240,overlay.clientHeight||window.innerHeight)});
  let dimensions=size();
  const {scene,camera}=createScene(renderer,dimensions.width,dimensions.height);
  const rendererResize=()=>{
    dimensions=size();configureTopDownCamera(camera,dimensions.width,dimensions.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));renderer.setSize(dimensions.width,dimensions.height,false);
  };
  window.addEventListener('resize',rendererResize,{passive:true});
  const random=seededRandom(config.seed);
  const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const physicsDuration=reducedMotion?700:2900,settleDuration=reducedMotion?280:700;
  const portrait=dimensions.width/Math.max(1,dimensions.height)<1.05;
  const layout={columns:portrait?3:5,gap:3,rowGap:portrait?1.45:2.35,finalGap:3,finalRowGap:portrait?1.45:2.45};
  const themeKey=Object.hasOwn(DICE_THEMES,String(config.theme||''))?String(config.theme):'ixalan';
  const dice=await Promise.all(diceInput.slice(0,20).map(async(entry,index)=>{
    const sides=Number(entry.sides)||20;
    const die=await buildDieMesh(sides,(Number(config.seed)||1)+index*991,themeKey);
    die.value=Math.max(1,Math.min(die.faces.length,Math.floor(Number(entry.value)||1)));
    scene.add(die.group);
    return {die,value:die.value,sides};
  }));
  const tray=document.createElement('div');tray.className='v426-dice-a11y';tray.textContent=`${dice.length} dado(s) tridimensionais`;overlay.append(tray);
  const render=()=>renderer.render(scene,camera);
  let disposed=false;
  const cleanup=()=>{
    if(disposed)return;disposed=true;
    window.removeEventListener('resize',rendererResize);
    dice.forEach(entry=>{scene.remove(entry.die.group);entry.die.dispose();});
    scene.traverse(object=>{if(object.geometry)object.geometry.dispose();if(object.material){const mats=Array.isArray(object.material)?object.material:[object.material];mats.forEach(material=>material.dispose())}});
    renderer.dispose();
  };
  button.addEventListener('click',()=>{cleanup();overlay.remove();});
  render();
  try {
    const RAPIER=await rapierLoading;
    if(RAPIER) await runPhysicsRoll(RAPIER,dice,{seed:config.seed,overlay,render,layout,duration:physicsDuration,maxDuration:reducedMotion?1.6:4.3,settleDuration},scene);
    else await runKinematicFallback(dice,{seed:config.seed,overlay,render,layout,duration:reducedMotion?650:2500},scene);
  } catch(error) {
    console.error('[Aethra Dice 3D] Rolling simulation failed; using 3D motion fallback.',error);
    await runKinematicFallback(dice,{seed:config.seed,overlay,render,layout,duration:reducedMotion?650:2500},scene);
  }
  if(!overlay.isConnected)return;
  status.textContent='A rolagem terminou.';
  final.hidden=false;
  final.innerHTML=config.resultHtml||'';
  button.focus({preventScroll:true});
  const autoClose=setTimeout(()=>{if(overlay.isConnected){cleanup();overlay.remove();}},12000);
  button.addEventListener('click',()=>clearTimeout(autoClose),{once:true});
  return {cleanup};
}

export const themes=Object.entries(DICE_THEMES).map(([id,value])=>({id,label:value.label}));
export const version='4.3.3';

// Prévia estática dos temas nas Configurações. Usa o mesmo STL, material e sistema de numerais
// do dado de rolagem, mas sem iniciar o motor de física ou um ciclo de animação.
export async function renderThemePreview(container, themeKey='ixalan') {
  if (!container?.isConnected) return () => {};
  if (!window.WebGLRenderingContext && !window.WebGL2RenderingContext) throw new Error('WebGL indisponível.');
  const width=Math.max(120,Math.floor(container.clientWidth||220));
  const height=Math.max(84,Math.floor(container.clientHeight||126));
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',depth:true,stencil:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.15));
  renderer.setSize(width,height,false);
  renderer.setClearColor(0x000000,0);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.18;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  container.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden','true');
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(32,width/height,.1,100);
  camera.position.set(3.4,3.0,5.1);camera.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight(0xdce8ff,0x25190f,2.0));
  const key=new THREE.DirectionalLight(0xffe4ae,3.3);key.position.set(-3,7,5);scene.add(key);
  const rim=new THREE.DirectionalLight(0x91b3e8,2.1);rim.position.set(5,4,-5);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(2.9,64),new THREE.MeshStandardMaterial({color:0x10151e,metalness:.55,roughness:.42}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-1.20;scene.add(floor);
  let die=null,disposed=false;
  try{
    die=await buildDieMesh(20,0xA37A42,themeKey);
    if(!container.isConnected){die.dispose();renderer.dispose();return ()=>{}};
    const face=die.faces.find(item=>item.value===20)||die.faces[0];
    die.group.quaternion.copy(alignQuaternion(face));
    die.group.position.set(0,-.03,0);
    die.group.scale.setScalar(1.06);
    scene.add(die.group);
    renderer.render(scene,camera);
  }catch(error){
    if(die)die.dispose();renderer.dispose();throw error;
  }
  return ()=>{
    if(disposed)return;disposed=true;
    if(die){scene.remove(die.group);die.dispose()}
    scene.traverse(object=>{if(object.geometry)object.geometry.dispose();if(object.material){const list=Array.isArray(object.material)?object.material:[object.material];list.forEach(material=>material.dispose())}});
    renderer.dispose();
    if(container.isConnected&&container.contains(renderer.domElement))container.replaceChildren();
  };
}
