"""Packs head.glb for the browser: 16-bit positions and UVs, 8-bit normals, as one script module. Same vertices, same triangles, half the download."""
import json, struct, numpy as np, base64, os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'dragon'); b = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'export', 'head.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]
T = {5126: 'f4', 5123: 'u2', 5125: 'u4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(B, '<' + T[a['componentType']], a['count'] * W[a['type']], o).reshape(a['count'], -1)
out, blob, worst = {}, b'', 0
def add(a): global blob; o = len(blob); blob += a.tobytes(); blob += b'\0' * (-len(blob) % 4); return o
for nd in J['nodes']:
    if 'mesh' not in nd: continue
    assert not any(k in nd for k in ('translation', 'rotation', 'scale')); p = J['meshes'][nd['mesh']]['primitives'][0]; P, N, U, I = (acc(i) for i in (p['attributes']['POSITION'], p['attributes']['NORMAL'], p['attributes']['TEXCOORD_0'], p['indices']))
    lo, sz = P.min(0), np.ptp(P, axis=0); q = np.round((P - lo) / sz * 65535).astype('<u2'); worst = max(worst, np.abs(q / 65535 * sz + lo - P).max()); assert len(P) < 65536
    out[nd['name']] = dict(n=len(P), k=int(I.size), lo=lo.astype(float).round(7).tolist(), sz=sz.astype(float).round(7).tolist(), p=add(q), u=add(np.round(np.clip(U, 0, 1) * 65535).astype('<u2')), m=add(np.round(N * 127).astype('i1')), i=add(I.astype('<u2')))
open(D + '/mesh.js', 'w').write('export const parts=' + json.dumps(out, separators=(',', ':')) + ";\nexport const data='" + base64.b64encode(blob).decode() + "';\n"); print('largest position error', worst, 'size', os.path.getsize(D + '/mesh.js'))
