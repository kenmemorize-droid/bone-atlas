// tools/build-manifest.mjs
// Source of truth for the bone list. Writes:
//   data/bones.json           the runtime manifest (206 entries, teaching order)
//   tools/mesh-sources.json   Z-Anatomy object name -> glTF node name, read by export_skeleton.py
//
// Run from the project root:  node tools/build-manifest.mjs
import { writeFileSync } from 'node:fs';

const regions = [
  { id: 'head-neck', label: 'Head and neck' },
  { id: 'spine', label: 'Spine' },
  { id: 'thorax', label: 'Thorax' },
  { id: 'upper-limb', label: 'Upper limb' },
  { id: 'lower-limb', label: 'Lower limb' },
];

// Each row: display name, Z-Anatomy object name(s) without the .l/.r suffix, then flags and text.
//   paired  one entry per side (source objects are "<src>.l" and "<src>.r")
//   core    in the smaller quiz set (60 names)
//   deep    hidden inside other bones; selecting it turns X-ray on
const rows = [];
const add = (region, name, src, opts, hint, note) =>
  rows.push({ region, name, src: [].concat(src), paired: false, core: false, deep: false, ...opts, hint, note });
const P = { paired: true };
const C = { core: true };
const PC = { paired: true, core: true };
const D = { deep: true };
const PD = { paired: true, deep: true };

// ---------------------------------------------------------------- head and neck (29)
let R = 'head-neck';
add(R, 'Frontal bone', 'Frontal bone', C,
  'Forms the forehead and the roofs of the orbits.',
  'An unpaired cranial bone that meets the two parietal bones at the coronal suture. It contains the frontal sinuses.');
add(R, 'Parietal bone', 'Parietal bone', PC,
  'Forms most of the roof and upper side wall of the skull.',
  'The two parietal bones meet each other at the sagittal suture, the frontal bone at the coronal suture and the occipital bone at the lambdoid suture.');
add(R, 'Occipital bone', 'Occipital bone', C,
  'Forms the back and much of the base of the skull.',
  'Contains the foramen magnum, where the brainstem continues into the spinal cord. Its occipital condyles articulate with the atlas (C1).');
add(R, 'Temporal bone', 'Temporal bone', PC,
  'Forms the lower side wall of the skull, around the ear.',
  'Houses the middle and inner ear and carries the mastoid and styloid processes. Its mandibular fossa forms the temporomandibular joint with the mandible.');
add(R, 'Sphenoid bone', 'Sphenoid bone', C,
  'A butterfly-shaped bone in the middle of the skull base.',
  'Articulates with every other cranial bone. Its sella turcica holds the pituitary gland.');
add(R, 'Ethmoid bone', 'Ethmoid bone', { core: true, deep: true },
  'A light, spongy bone between the orbits, at the roof of the nasal cavity.',
  'Its cribriform plate transmits the olfactory nerve fibres and its perpendicular plate forms the upper part of the nasal septum. The superior and middle nasal conchae are parts of it.');
add(R, 'Nasal bone', 'Nasal bone', PC,
  'A small bone forming half of the bridge of the nose.',
  'The two nasal bones meet in the midline. Each articulates with the frontal bone above and the maxilla at the side.');
add(R, 'Lacrimal bone', 'Lacrimal bone', PC,
  'The smallest bone of the face, at the front of the inner wall of the orbit.',
  'With the maxilla it forms the fossa for the lacrimal sac, from which tears drain toward the nasal cavity.');
add(R, 'Zygomatic bone', 'Zygomatic bone', PC,
  'The cheekbone.',
  'Forms the prominence of the cheek and part of the lateral wall and floor of the orbit. It joins the zygomatic process of the temporal bone to form the zygomatic arch.');
add(R, 'Maxilla', 'Maxilla', PC,
  'The upper jaw bone; it holds the upper teeth.',
  'The two maxillae form the upper jaw, most of the hard palate and part of the floor of each orbit. Each contains a maxillary sinus.');
add(R, 'Palatine bone', 'Palatine bone', PD,
  'An L-shaped bone forming the back of the hard palate.',
  'Its horizontal plate forms the posterior part of the hard palate and its perpendicular plate forms part of the lateral wall of the nasal cavity.');
add(R, 'Inferior nasal concha', 'Inferior nasal concha bone', PD,
  'A scroll-shaped bone on the lateral wall of the nasal cavity.',
  'A separate bone, unlike the superior and middle conchae, which are parts of the ethmoid. It increases the surface area of the nasal cavity.');
add(R, 'Vomer', 'Vomer', D,
  'A thin, plough-shaped bone in the midline of the nasal cavity.',
  'Forms the lower and back part of the nasal septum, below the perpendicular plate of the ethmoid.');
add(R, 'Mandible', 'Mandible', C,
  'The lower jaw bone; it holds the lower teeth.',
  'The largest and strongest bone of the face. Its condylar processes articulate with the temporal bones at the temporomandibular joints.');
add(R, 'Malleus', 'Malleus', PD,
  'The hammer-shaped ossicle of the middle ear, attached to the eardrum.',
  'The most lateral of the three auditory ossicles. Its handle is attached to the tympanic membrane and its head articulates with the incus.');
add(R, 'Incus', 'Incus', PD,
  'The anvil-shaped ossicle, the middle one of the three.',
  'Lies between the malleus and the stapes and passes vibrations from one to the other.');
add(R, 'Stapes', 'Stapes', PD,
  'The stirrup-shaped ossicle; the smallest bone in the body.',
  'Its base (footplate) sits in the oval window and passes vibrations to the inner ear.');
add(R, 'Hyoid bone', 'Hyoid bone', C,
  'A U-shaped bone in the front of the neck, between the mandible and the larynx.',
  'It does not articulate with any other bone: it is suspended by muscles and ligaments and supports the tongue and larynx.');

// ---------------------------------------------------------------- spine (26)
R = 'spine';
add(R, 'Atlas (C1)', 'Atlas (C1)', C,
  'The first cervical vertebra: a ring with no body.',
  'Supports the skull at the atlanto-occipital joints, where nodding takes place. It has no vertebral body and no spinous process.');
add(R, 'Axis (C2)', 'Axis (C2)', C,
  'The second cervical vertebra, with a peg that points upward.',
  'Its dens (odontoid process) projects up into the ring of the atlas and is the pivot around which the atlas and head rotate.');
add(R, 'C3 vertebra', 'Vertebra C3', {},
  'The third cervical vertebra, just below the axis.',
  'The highest typical cervical vertebra, with a small body, a short bifid spinous process and a foramen in each transverse process. It lies at about the level of the hyoid bone.');
add(R, 'C4 vertebra', 'Vertebra C4', {},
  'The fourth cervical vertebra, in the middle of the neck.',
  'A typical cervical vertebra. The foramina in its transverse processes transmit the vertebral arteries.');
add(R, 'C5 vertebra', 'Vertebra C5', {},
  'The fifth cervical vertebra.',
  'A typical cervical vertebra: small body, large triangular vertebral foramen and a short bifid spinous process.');
add(R, 'C6 vertebra', 'Vertebra C6', {},
  'The sixth cervical vertebra, second from the bottom of the neck.',
  'The anterior tubercle of its transverse process is the carotid tubercle. The cricoid cartilage lies at about this level.');
add(R, 'C7 vertebra', 'Vertebra C7', C,
  'The lowest cervical vertebra, whose spinous process can be felt at the base of the neck.',
  'Called the vertebra prominens because of its long spinous process, which is not bifid. The vertebral artery usually does not pass through its transverse foramina.');
const thoracic = [
  ['Has a complete facet for the head of the first rib and a demifacet for the second. Thoracic vertebrae are recognised by their costal facets.', true],
  ['A typical thoracic vertebra: heart-shaped body, demifacets for the heads of two ribs on each side and a long spinous process that slopes downward.', false],
  ['A typical thoracic vertebra. Its spinous process lies at about the level of the root of the spine of the scapula.', false],
  ['A typical thoracic vertebra. The sternal angle lies at the level of the disc between T4 and T5.', false],
  ['A typical thoracic vertebra. Its spinous process slopes steeply downward and overlaps the vertebra below.', false],
  ['A typical thoracic vertebra. Each transverse process carries a facet for the tubercle of the rib of the same number.', false],
  ['A typical thoracic vertebra. The inferior angle of the scapula lies at about this level.', false],
  ['A typical thoracic vertebra. The inferior vena cava passes through the diaphragm at about this level.', false],
  ['A typical thoracic vertebra. The joint between the body of the sternum and the xiphoid process lies at about this level.', false],
  ['The oesophagus passes through the diaphragm at about this level.', false],
  ['Has a single complete costal facet on each side, for the head of the eleventh rib, and no facets on its transverse processes.', false],
  ['A transitional vertebra: its upper articular processes are thoracic in type and its lower ones lumbar in type. The aorta passes through the diaphragm at about this level.', true],
];
const ordinal = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
thoracic.forEach(([note, core], i) =>
  add(R, `T${i + 1} vertebra`, `Vertebra T${i + 1}`, { core },
    `The ${ordinal[i]} thoracic vertebra; the ${ordinal[i]} pair of ribs attaches to it.`, note));
const lumbar = [
  ['Lumbar vertebrae have large kidney-shaped bodies and no costal facets. In adults the spinal cord usually ends at about the level of L1 to L2.', true],
  ['A typical lumbar vertebra: massive body, short thick spinous process and long thin transverse processes.', false],
  ['The middle lumbar vertebra. Its transverse processes are usually the longest of the lumbar series.', false],
  ['The highest points of the iliac crests lie at about this level, a landmark used for lumbar puncture. The aorta divides into the common iliac arteries in front of it.', false],
  ['The largest movable vertebra. Its wedge-shaped body meets the sacrum at the lumbosacral joint.', true],
];
const lumbarHint = [
  'The first lumbar vertebra, just below the last vertebra that carries ribs.',
  'The second lumbar vertebra.',
  'The third lumbar vertebra, in the middle of the lower back.',
  'The fourth lumbar vertebra, second from the bottom of the lumbar spine.',
  'The lowest lumbar vertebra, resting on the sacrum.',
];
lumbar.forEach(([note, core], i) =>
  add(R, `L${i + 1} vertebra`, `Vertebra L${i + 1}`, { core }, lumbarHint[i], note));
add(R, 'Sacrum', 'Sacrum', C,
  'A triangular bone at the base of the spine, wedged between the two hip bones.',
  'Formed by the fusion of five sacral vertebrae. It articulates with the hip bones at the sacroiliac joints.');
add(R, 'Coccyx', 'Coccyx', C,
  'The tailbone.',
  'Usually formed from four small fused coccygeal vertebrae. It articulates with the apex of the sacrum.');

// ---------------------------------------------------------------- thorax (25)
R = 'thorax';
add(R, 'Sternum', ['Manubrium of sternum', 'Body of sternum', 'Xiphoid process'], C,
  'The breastbone.',
  'Has three parts: manubrium, body and xiphoid process. The manubrium and body meet at the sternal angle, level with the second costal cartilages.');
const ribs = [
  ['The highest, shortest and most sharply curved rib.',
    'Broad and flat; the subclavian vessels cross its upper surface. A true rib: its costal cartilage attaches directly to the manubrium of the sternum.', true],
  ['The rib that reaches the sternum at the sternal angle.',
    'A true rib. Because its costal cartilage joins the sternum at the sternal angle, it is the usual starting point for counting ribs.', true],
  ['The third rib from the top.',
    'A true rib: its costal cartilage attaches directly to the sternum. A typical rib, with a head, neck, tubercle and body.', false],
  ['The fourth rib from the top.',
    'A true rib. Its head articulates with the bodies of T3 and T4 and its tubercle with the transverse process of T4.', false],
  ['The fifth rib from the top.',
    'A true rib. The costal groove along the lower inner border of the body shelters the intercostal vessels and nerve.', false],
  ['The sixth rib from the top.',
    'A true rib. Its costal cartilage attaches directly to the body of the sternum.', false],
  ['The lowest rib whose cartilage reaches the sternum directly.',
    'The last of the true ribs, and usually one of the longest ribs.', false],
  ['The eighth rib; the first one that does not reach the sternum directly.',
    'The first false rib: its costal cartilage joins the cartilage of the rib above instead of the sternum.', false],
  ['The ninth rib from the top.',
    'A false rib. Its costal cartilage joins the cartilage above and helps to form the costal margin.', false],
  ['The tenth rib; the lowest rib joined to the costal margin.',
    'A false rib. Its head usually articulates with T10 only.', false],
  ['The upper of the two floating ribs.',
    'A floating rib: its front end is free in the muscles of the abdominal wall. It has no neck or tubercle.', false],
  ['The lowest rib, usually the shortest.',
    'A floating rib that articulates only with T12. It lies behind the upper part of the kidney.', true],
];
ribs.forEach(([hint, note, core], i) =>
  add(R, `${cap(ordinal[i])} rib`, `${cap(ordinal[i])} rib`, { paired: true, core }, hint, note));

// ---------------------------------------------------------------- upper limb (64)
R = 'upper-limb';
add(R, 'Clavicle', 'Clavicle', PC,
  'The collarbone.',
  'An S-shaped bone that is the only bony link between the upper limb and the trunk. It articulates with the sternum medially and the acromion of the scapula laterally.');
add(R, 'Scapula', 'Scapula', PC,
  'The shoulder blade.',
  'A flat triangular bone on the back of the thorax. Its glenoid cavity articulates with the head of the humerus and its acromion with the clavicle.');
add(R, 'Humerus', 'Humerus', PC,
  'The bone of the upper arm.',
  'Articulates with the scapula at the shoulder and with the radius and ulna at the elbow.');
add(R, 'Radius', 'Radius', PC,
  'The forearm bone on the thumb side.',
  'Its head rotates against the capitulum of the humerus and the ulna, which allows pronation and supination. Its lower end forms most of the wrist joint.');
add(R, 'Ulna', 'Ulna', PC,
  'The forearm bone on the little-finger side.',
  'Its olecranon forms the point of the elbow and its trochlear notch grips the trochlea of the humerus.');
add(R, 'Scaphoid', 'Scaphoid bone', PC,
  'The boat-shaped carpal in the proximal row, on the thumb side.',
  'The most commonly fractured carpal bone. It lies in the floor of the anatomical snuffbox and articulates with the radius.');
add(R, 'Lunate', 'Lunate bone', PC,
  'The moon-shaped carpal in the middle of the proximal row.',
  'Articulates with the radius, between the scaphoid and the triquetrum. It is the most commonly dislocated carpal bone.');
add(R, 'Triquetrum', 'Triquetrum bone', PC,
  'The three-cornered carpal in the proximal row, on the little-finger side.',
  'Lies between the lunate and the hamate and carries the pisiform on its palmar surface.');
add(R, 'Pisiform', 'Pisiform bone', PC,
  'The pea-shaped carpal that sits on the palmar side of the triquetrum.',
  'A sesamoid bone in the tendon of flexor carpi ulnaris. It can be felt at the base of the palm on the little-finger side.');
add(R, 'Trapezium', 'Trapezium bone', PC,
  'The carpal in the distal row at the base of the thumb.',
  'Forms a saddle joint with the first metacarpal, which gives the thumb its wide range of movement.');
add(R, 'Trapezoid', 'Trapezoid bone', PC,
  'The smallest carpal of the distal row, at the base of the index finger.',
  'A wedge-shaped bone between the trapezium and the capitate. It articulates with the second metacarpal.');
add(R, 'Capitate', 'Capitate bone', PC,
  'The largest carpal, in the centre of the wrist.',
  'Its rounded head fits into the hollow formed by the scaphoid and lunate. It articulates mainly with the third metacarpal.');
add(R, 'Hamate', 'Hamate bone', PC,
  'The carpal in the distal row on the little-finger side, with a hook.',
  'Its hook projects into the palm and gives attachment to the flexor retinaculum. It articulates with the fourth and fifth metacarpals.');
const metacarpals = [
  ['thumb', 'The shortest and most mobile metacarpal. Its base forms a saddle joint with the trapezium.'],
  ['index finger', 'Usually the longest metacarpal. Its base articulates mainly with the trapezoid.'],
  ['middle finger', 'Its base articulates with the capitate and carries a styloid process on its dorsal, thumb side.'],
  ['ring finger', 'Its base articulates with the capitate and the hamate.'],
  ['little finger', 'Its base articulates with the hamate. Its neck is a common fracture site.'],
];
metacarpals.forEach(([digit, note], i) =>
  add(R, `${cap(ordinal[i])} metacarpal`, `${cap(ordinal[i])} metacarpal bone`, PC,
    `The bone of the palm that leads to the ${digit}.`, note));
const fingers = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger'];
fingers.forEach((digit, i) =>
  add(R, `Proximal phalanx of ${digit}`, `Proximal phalanx of ${ordinal[i]} finger of hand`, P,
    i === 0 ? 'The thumb bone nearest the palm.' : `The bone of the ${digit} nearest the palm.`,
    i === 0
      ? 'The thumb has only two phalanges, proximal and distal. This one articulates with the head of the first metacarpal.'
      : `Its base articulates with the head of the ${ordinal[i]} metacarpal at the metacarpophalangeal joint, the knuckle.`));
fingers.forEach((digit, i) => {
  if (i === 0) return;                       // the thumb has no middle phalanx
  add(R, `Middle phalanx of ${digit}`, `Middle phalanx of ${ordinal[i]} finger of hand`, P,
    `The middle of the three bones of the ${digit}.`,
    'Lies between the proximal and distal interphalangeal joints. A tendon of flexor digitorum superficialis inserts on it.');
});
fingers.forEach((digit, i) =>
  add(R, `Distal phalanx of ${digit}`, `Distal phalanx of ${ordinal[i]} finger of hand`, P,
    `The bone at the tip of the ${digit}.`,
    i === 0
      ? 'Its expanded tip supports the pulp of the thumb and the nail. Flexor pollicis longus inserts on its base.'
      : 'Its expanded tip supports the pulp of the fingertip and the nail. A tendon of flexor digitorum profundus inserts on its base.'));

// ---------------------------------------------------------------- lower limb (62)
R = 'lower-limb';
add(R, 'Hip bone', 'Hip bone', PC,
  'The large bone on each side of the pelvis; it carries the socket of the hip joint.',
  'Formed by the fusion of the ilium, ischium and pubis, which meet in the acetabulum. The two hip bones join at the pubic symphysis and articulate with the sacrum behind.');
add(R, 'Femur', 'Femur', PC,
  'The longest and strongest bone in the body.',
  'Articulates with the hip bone above and the tibia and patella below.');
add(R, 'Patella', 'Patella', PC,
  'The kneecap.',
  'The largest sesamoid bone, lying in the tendon of quadriceps femoris. It articulates with the patellar surface of the femur.');
add(R, 'Tibia', 'Tibia', PC,
  'The shin bone: the larger, weight-bearing bone of the leg.',
  'Its condyles articulate with the femur at the knee and its medial malleolus forms the inner bump of the ankle.');
add(R, 'Fibula', 'Fibula', PC,
  'The slender bone on the outer side of the leg.',
  'Bears little weight and mainly gives attachment to muscles. Its lower end, the lateral malleolus, forms the outer bump of the ankle.');
add(R, 'Talus', 'Talus', PC,
  'The tarsal that sits on the heel bone and forms the ankle joint with the tibia and fibula.',
  'Passes the weight of the body from the tibia to the foot. No muscles attach to it.');
add(R, 'Calcaneus', 'Calcaneus', PC,
  'The heel bone.',
  'The largest tarsal bone. The calcaneal (Achilles) tendon attaches to its posterior surface and its sustentaculum tali supports the talus.');
add(R, 'Navicular', 'Navicular bone', PC,
  'The boat-shaped tarsal on the inner side of the foot, in front of the talus.',
  'Articulates with the head of the talus behind and the three cuneiforms in front. The tendon of tibialis posterior attaches mainly to its tuberosity.');
add(R, 'Cuboid', 'Cuboid bone', PC,
  'The cube-shaped tarsal on the outer side of the foot, in front of the heel bone.',
  'Articulates with the fourth and fifth metatarsals. A groove on its plantar surface carries the tendon of fibularis longus.');
add(R, 'Medial cuneiform', 'Medial cuneiform bone', PC,
  'The largest of the three wedge-shaped tarsals, on the big-toe side.',
  'Articulates with the navicular behind and the first metatarsal in front.');
add(R, 'Intermediate cuneiform', 'Intermediate cuneiform bone', PC,
  'The smallest of the three wedge-shaped tarsals, the middle one.',
  'Articulates with the second metatarsal, whose base is set back between the medial and lateral cuneiforms.');
add(R, 'Lateral cuneiform', 'Lateral cuneiform bone', PC,
  'The wedge-shaped tarsal next to the cuboid.',
  'Articulates with the third metatarsal in front and the cuboid on its lateral side.');
const metatarsals = [
  ['great toe', 'The shortest and thickest metatarsal. Two sesamoid bones lie beneath its head.'],
  ['second toe', 'Usually the longest metatarsal. Its base is wedged between the cuneiforms, which makes it the least mobile.'],
  ['third toe', 'Its base articulates with the lateral cuneiform.'],
  ['fourth toe', 'Its base articulates mainly with the cuboid.'],
  ['little toe', 'Its base articulates with the cuboid. The tuberosity on its base, where fibularis brevis attaches, can be felt on the outer edge of the foot.'],
];
metatarsals.forEach(([digit, note], i) =>
  add(R, `${cap(ordinal[i])} metatarsal`, `${cap(ordinal[i])} metatarsal bone`, PC,
    `The bone of the foot that leads to the ${digit}.`, note));
const toes = metatarsals.map(([digit]) => digit);
toes.forEach((digit, i) =>
  add(R, `Proximal phalanx of ${digit}`, `Proximal phalanx of ${ordinal[i]} finger of foot`, P,
    `The bone of the ${digit} nearest the sole.`,
    i === 0
      ? 'The great toe has only two phalanges, proximal and distal. This one articulates with the head of the first metatarsal.'
      : `Its base articulates with the head of the ${ordinal[i]} metatarsal at the metatarsophalangeal joint.`));
toes.forEach((digit, i) => {
  if (i === 0) return;                       // the great toe has no middle phalanx
  add(R, `Middle phalanx of ${digit}`, `Middle phalanx of ${ordinal[i]} finger of foot`, P,
    `The middle of the three bones of the ${digit}.`,
    'Lies between the proximal and distal interphalangeal joints. A tendon of flexor digitorum brevis inserts on it.');
});
toes.forEach((digit, i) =>
  add(R, `Distal phalanx of ${digit}`, `Distal phalanx of ${ordinal[i]} finger of foot`, P,
    `The bone at the tip of the ${digit}.`,
    i === 0
      ? 'Supports the nail of the great toe. Flexor hallucis longus and extensor hallucis longus insert on its base.'
      : 'Supports the nail of the toe. A tendon of flexor digitorum longus inserts on its base.'));

// ---------------------------------------------------------------- expand and write
const slug = (s) => s.toLowerCase().replace(/[()]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// glTF node name: letters, digits and underscores only, so three.js leaves it unchanged.
const nodeName = (src, sfx) => src.replace(/[()]/g, '').replace(/[^A-Za-z0-9]+/g, '_') + (sfx ? `_${sfx}` : '');

const bones = [];
const sources = [];
for (const r of rows) {
  const sides = r.paired ? [['left', 'l'], ['right', 'r']] : [['midline', '']];
  for (const [side, sfx] of sides) {
    const meshes = r.src.map((s) => {
      const node = nodeName(s, sfx.toUpperCase());
      sources.push({ source: sfx ? `${s}.${sfx}` : s, node });
      return node;
    });
    bones.push({
      id: slug(r.name) + (sfx ? `-${sfx}` : ''),
      name: r.name, side, region: r.region, meshes,
      core: r.core, deep: r.deep, hint: r.hint, note: r.note,
    });
  }
}

// Sanity checks: the counts in the tutorial's table, and no duplicates.
const expect = { 'head-neck': 29, spine: 26, thorax: 25, 'upper-limb': 64, 'lower-limb': 62 };
for (const [id, n] of Object.entries(expect)) {
  const got = bones.filter((b) => b.region === id).length;
  if (got !== n) throw new Error(`${id}: expected ${n} bones, got ${got}`);
}
if (bones.length !== 206) throw new Error(`expected 206 bones, got ${bones.length}`);
for (const key of ['id']) {
  const seen = new Set();
  for (const b of bones) { if (seen.has(b[key])) throw new Error(`duplicate ${key}: ${b[key]}`); seen.add(b[key]); }
}
const labels = new Set(bones.map((b) => `${b.name}|${b.side}`));
if (labels.size !== bones.length) throw new Error('duplicate display labels');
const nodes = new Set(sources.map((s) => s.node));
if (nodes.size !== sources.length) throw new Error('duplicate node names');

writeFileSync(new URL('../data/bones.json', import.meta.url), JSON.stringify({ regions, bones }, null, 1) + '\n');
writeFileSync(new URL('./mesh-sources.json', import.meta.url), JSON.stringify(sources, null, 1) + '\n');
const coreNames = new Set(bones.filter((b) => b.core).map((b) => b.name));
console.log(`${bones.length} bones, ${sources.length} meshes, core: ${bones.filter((b) => b.core).length} bones / ${coreNames.size} names`);
