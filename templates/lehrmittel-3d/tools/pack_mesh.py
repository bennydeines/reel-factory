"""GLB -> assets/<name>.js (quantised base64, readable from file://). Drops triangles that no light ever reaches (inside of the model)."""
import json, struct, sys, base64, numpy as np
src, dst, name = sys.argv[1:4]
d = open(src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[20 + n + 8:]
T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = N[a['type']]
    assert not v.get('byteStride') or v['byteStride'] == c * T[a['componentType']]().itemsize
    x = np.frombuffer(B, T[a['componentType']], a['count'] * c, o).reshape(-1, c)
    return x.astype(np.float32) / np.iinfo(x.dtype).max if a.get('normalized') else x
b = lambda x: base64.b64encode(x.tobytes()).decode()
out, tot = {}, [0, 0]
for m in j['meshes']:
    P, Nn, A, I, off = [], [], [], [], 0
    for p in m['primitives']:
        at = p['attributes']; ps = acc(at['POSITION']); P.append(ps); Nn.append(acc(at['NORMAL'])); A.append(acc(at['COLOR_0'])[:, 0]); I.append(acc(p['indices']).reshape(-1, 3).astype(np.int64) + off); off += len(ps)
    P, Nn, A, I = map(np.concatenate, (P, Nn, A, I)); tot[0] += len(I)
    inner = m['name'].startswith(('white', 'deep', 'callosum'))
    if not inner: I = I[A[I].max(1) > .004]
    if not len(I): continue
    u, inv = np.unique(I, return_inverse=True); I = inv.reshape(-1, 3); P, Nn, A = P[u], Nn[u], A[u]; tot[1] += len(I)
    lo, hi = P.min(0), P.max(0)
    out[m['name']] = dict(lo=lo.tolist(), hi=hi.tolist(), p=b(np.round((P - lo) / (hi - lo + 1e-9) * 65535).astype(np.uint16)), n=b(np.round(np.clip(Nn, -1, 1) * 127).astype(np.int8)), a=b(np.round(np.clip(A, 0, 1) * 255).astype(np.uint8)), i=b(I.astype(np.uint32)))
open(dst, 'w').write(f'(window.ASSETS=window.ASSETS||{{}}).{name}=' + json.dumps(out) + ';\n'); print(tot, len(out), 'parts')
