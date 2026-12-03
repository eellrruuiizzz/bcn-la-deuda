// Genera versiones ligeras de los personajes para peatones y conductores (menos triángulos).
//   npx tsx tools/simplify-models.ts
import { NodeIO } from '@gltf-transform/core';
import { simplify, weld, dedup, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const io = new NodeIO();
await MeshoptSimplifier.ready;
const count = (doc: Awaited<ReturnType<NodeIO['read']>>) => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
for (const [src, dst, ratio] of [['Xbot.glb', 'Xbot_lite.glb', 0.22], ['Michelle.glb', 'Michelle_lite.glb', 0.3]] as const) {
  const doc = await io.read(`public/models/${src}`);
  const before = count(doc);
  await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.004, lockBorder: false }), prune());
  await io.write(`public/models/${dst}`, doc);
  console.log(`${src}: ${before} -> ${count(doc)} triángulos`);
}
