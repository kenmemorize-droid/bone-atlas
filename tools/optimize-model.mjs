// tools/optimize-model.mjs
// Welds, simplifies and meshopt-compresses the raw Blender export. One mesh per bone part is kept.
//
//   node tools/optimize-model.mjs skeleton-raw.glb models/skeleton.glb
//
// Same steps as `gltf-transform weld | simplify | meshopt`, with one difference: only dense
// meshes are simplified. The carpals, tarsals and phalanges are already coarse in the source
// (100 to 500 vertices each) and look faceted if they lose more.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplifyPrimitive, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('usage: node tools/optimize-model.mjs <in.glb> <out.glb>');

const SIMPLIFY_ABOVE = 1500;   // vertices; meshes smaller than this are left alone
const RATIO = 0.4;             // share of vertices to keep in the dense meshes
const ERROR = 0.002;           // limit, as a fraction of each mesh's radius

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});

const doc = await io.read(input);
await doc.transform(weld());

let before = 0;
let after = 0;
let simplified = 0;
const meshes = doc.getRoot().listMeshes();
for (const mesh of meshes) {
  for (const prim of mesh.listPrimitives()) {
    const n = prim.getAttribute('POSITION').getCount();
    before += n;
    if (n > SIMPLIFY_ABOVE) {
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: RATIO, error: ERROR });
      simplified++;
    }
    after += prim.getAttribute('POSITION').getCount();
  }
}
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(output, doc);

const nodes = doc.getRoot().listNodes().filter((n) => n.getMesh()).length;
console.log(`${nodes} mesh nodes, ${simplified} simplified, vertices ${before} -> ${after}, ` +
  `${(statSync(output).size / 1e6).toFixed(2)} MB -> ${output}`);
