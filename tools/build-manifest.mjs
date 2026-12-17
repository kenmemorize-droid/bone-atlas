// tools/build-manifest.mjs
// Source of truth for the bone list, the child-friendly text and the 60-day roadmap. Writes:
//   data/bones.json           the runtime manifest
//   tools/mesh-sources.json   Z-Anatomy object name -> glTF node name, read by export_skeleton.py
//
// Run from the project root:  node tools/build-manifest.mjs
//
// An ITEM is one thing a child learns: a bone name. A left and right pair is one item with two
// bones. There are 120 items for the 206 bones. Items are listed below in teaching order, two
// per day, so their order IS the roadmap.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const regions = [
  { id: 'head-neck', label: 'Head and neck' },
  { id: 'spine', label: 'Backbone' },
  { id: 'thorax', label: 'Chest' },
  { id: 'upper-limb', label: 'Arm and hand' },
  { id: 'lower-limb', label: 'Leg and foot' },
];

// Each row:
//   chapter  roadmap chapter
//   region   one of the five regions above (the counts 29/26/25/64/62 are checked at the end)
//   area     what the lesson shows on screen instead of the whole skeleton (see `areas` below)
//   kid      everyday name, shown first
//   name     the real name, shown second
//   src      Z-Anatomy object name(s) without the .l/.r suffix
//   where    one simple sentence: where it is or what it does (also used as the quiz hint)
//   fact     one fun fact
//   paired / core / deep   flags
const rows = [];
let chapter = '';
const add = (region, area, kid, name, src, opts, where, fact) =>
  rows.push({ chapter, region, area, kid, name, src: [].concat(src), paired: false, core: false, deep: false, ...opts, where, fact });
const P = { paired: true };
const C = { core: true };
const PC = { paired: true, core: true };
const D = { deep: true };
const PD = { paired: true, deep: true };
const ordinal = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const nth = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ================================================================ Chapter 1: Head (18 items, days 1-9)
chapter = 'head';
let R = 'head-neck';
add(R, 'head', 'Forehead bone', 'Frontal bone', 'Frontal bone', C,
  'It is the hard part of your forehead, above your eyes.',
  'It works like a helmet for the front of your brain.');
add(R, 'head', 'Lower jaw bone', 'Mandible', 'Mandible', C,
  'It holds your bottom teeth and moves when you chew and talk.',
  'It is the only skull bone that moves when you chew.');
add(R, 'head', 'Top skull bone', 'Parietal bone', 'Parietal bone', PC,
  'Two of these make the top and sides of your head.',
  'They meet in a zigzag line that runs along the top of your head.');
add(R, 'head', 'Back-of-head bone', 'Occipital bone', 'Occipital bone', C,
  'It is the back of your head, the part that rests on your pillow.',
  'It has a big hole in it, so your brain can join your spinal cord.');
add(R, 'head', 'Side-of-head bone', 'Temporal bone', 'Temporal bone', PC,
  'It is on the side of your head, around your ear.',
  'The tiniest bones in your body hide inside it.');
add(R, 'head', 'Cheekbone', 'Zygomatic bone', 'Zygomatic bone', PC,
  'It is the bump under the outer corner of your eye.',
  'Press gently on your cheek below your eye and you can feel it.');
add(R, 'head', 'Upper jaw bone', 'Maxilla', 'Maxilla', PC,
  'It holds your top teeth.',
  'It also makes most of the roof of your mouth and the floor under each eye.');
add(R, 'head', 'Nose bridge bone', 'Nasal bone', 'Nasal bone', PC,
  'Two of these small bones make the hard top part of your nose.',
  'Only the top of your nose is bone. The bendy tip is made of cartilage.');
add(R, 'head', 'Tear bone', 'Lacrimal bone', 'Lacrimal bone', PC,
  'It is a tiny bone in the inner corner of your eye socket.',
  'It is about as big as a little fingernail, and your tears drain past it.');
add(R, 'head', 'Butterfly bone', 'Sphenoid bone', 'Sphenoid bone', C,
  'It sits deep in the middle of your skull, behind your eyes.',
  'It is shaped like a butterfly with its wings spread out.');
add(R, 'head', 'Sieve bone', 'Ethmoid bone', 'Ethmoid bone', { core: true, deep: true },
  'It hides between your eyes, at the top of the inside of your nose.',
  'It is full of tiny holes. The nerves that let you smell pass through them.');
add(R, 'head', 'Nose wall bone', 'Vomer', 'Vomer', D,
  'It stands in the middle of the inside of your nose and helps split it into two sides.',
  'Its name means "plough", because it is shaped like the blade of a plough.');
add(R, 'head', 'Palate bone', 'Palatine bone', 'Palatine bone', PD,
  'It makes the back part of the roof of your mouth.',
  'It is shaped like the letter L.');
add(R, 'head', 'Nose shell bone', 'Inferior nasal concha', 'Inferior nasal concha bone', PD,
  'It curls like a scroll on the inside wall of your nose.',
  'It helps to warm and wet the air you breathe in.');
add(R, 'ear', 'Hammer bone', 'Malleus', 'Malleus', PD,
  'It is inside your ear, touching your eardrum.',
  'When sound shakes your eardrum, this tiny hammer moves too.');
add(R, 'ear', 'Anvil bone', 'Incus', 'Incus', PD,
  'It is inside your ear, between the hammer bone and the stirrup bone.',
  'It passes sound along like a tiny bridge.');
add(R, 'ear', 'Stirrup bone', 'Stapes', 'Stapes', PD,
  'It is inside your ear, the last of the three tiny ear bones.',
  'It is the smallest bone in your body, about as small as a grain of rice.');
add(R, 'head', 'Tongue bone', 'Hyoid bone', 'Hyoid bone', C,
  'It sits in the front of your neck, under your chin.',
  'It does not touch any other bone. Muscles hold it in place.');

// ================================================================ Chapter 2: Arm and hand (32 items, days 10-25)
chapter = 'arm';
R = 'upper-limb';
add(R, 'arm', 'Collarbone', 'Clavicle', 'Clavicle', PC,
  'It runs from your breastbone to your shoulder. You can feel it below your neck.',
  'It is the only bone that joins your arm to the middle of your skeleton.');
add(R, 'arm', 'Shoulder blade', 'Scapula', 'Scapula', PC,
  'It is the flat, triangle-shaped bone on your upper back.',
  'It slides over your ribs when you lift your arm.');
add(R, 'arm', 'Upper arm bone', 'Humerus', 'Humerus', PC,
  'It runs from your shoulder to your elbow.',
  'The tingle of your "funny bone" is not a bone at all. It is a nerve that passes the end of this bone.');
add(R, 'arm', 'Forearm bone, thumb side', 'Radius', 'Radius', PC,
  'It is in your forearm, on the same side as your thumb.',
  'It rolls over the other forearm bone when you turn your hand over.');
add(R, 'arm', 'Forearm bone, little-finger side', 'Ulna', 'Ulna', PC,
  'It is in your forearm, on the same side as your little finger.',
  'The pointy tip of your elbow is the end of this bone.');
add(R, 'hand', 'Boat-shaped wrist bone', 'Scaphoid', 'Scaphoid bone', PC,
  'It is in your wrist, just below your thumb.',
  'Its name means "boat-shaped". It is the wrist bone that people break most often.');
add(R, 'hand', 'Moon-shaped wrist bone', 'Lunate', 'Lunate bone', PC,
  'It is in the middle of your wrist, next to the boat-shaped bone.',
  'Its name comes from "luna", the Latin word for moon, because it looks like a crescent moon.');
add(R, 'hand', 'Three-cornered wrist bone', 'Triquetrum', 'Triquetrum bone', PC,
  'It is in your wrist, on the little-finger side.',
  'Its name means "three-cornered". It looks a bit like a tiny pyramid.');
add(R, 'hand', 'Pea-shaped wrist bone', 'Pisiform', 'Pisiform bone', PC,
  'It sits on the three-cornered bone, at the bottom of your palm on the little-finger side.',
  'Its name means "pea-shaped", and it is about the size of a pea.');
add(R, 'hand', 'Thumb-base wrist bone', 'Trapezium', 'Trapezium bone', PC,
  'It is in your wrist, right at the base of your thumb.',
  'It makes a saddle-shaped joint with your thumb. That is why your thumb can move in so many ways.');
add(R, 'hand', 'Wedge-shaped wrist bone', 'Trapezoid', 'Trapezoid bone', PC,
  'It is in your wrist, at the base of your pointer finger.',
  'It is the smallest wrist bone in its row.');
add(R, 'hand', 'Biggest wrist bone', 'Capitate', 'Capitate bone', PC,
  'It is right in the middle of your wrist.',
  'It is the biggest of the 8 bones in your wrist.');
add(R, 'hand', 'Hooked wrist bone', 'Hamate', 'Hamate bone', PC,
  'It is in your wrist, at the base of your ring finger and little finger.',
  'It has a little hook that sticks out towards your palm.');
const fingers = ['thumb', 'pointer finger', 'middle finger', 'ring finger', 'little finger'];
const realFingers = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger'];
const palmFacts = [
  'It is the shortest palm bone, and the one that can move the most.',
  'It is usually the longest palm bone.',
  'Make a fist. Your knuckles are the round ends of your palm bones!',
  'You have 5 palm bones in each hand, one for each finger and one for your thumb.',
  'It can bend forward a little, which helps you cup your hand to hold water.',
];
fingers.forEach((digit, i) =>
  add(R, 'hand', `Palm bone of the ${digit}`, `${cap(ordinal[i])} metacarpal`, `${cap(ordinal[i])} metacarpal bone`, PC,
    `It is inside your palm, leading to your ${digit}.`, palmFacts[i]));
// Finger by finger: base, middle, tip. The thumb has no middle bone.
const fingerFacts = [
  ['Your thumb has only 2 bones. Each of your fingers has 3.',
    null,
    'Your thumb can touch the tip of every finger on the same hand. Try it!'],
  ['The bumps you call knuckles are where these bones meet your palm bones.',
    'There are no muscles inside your fingers. Muscles in your palm and forearm pull on strings called tendons to move them.',
    'The wide, flat end of this bone holds up your fingernail.'],
  ['Your middle finger is usually your longest finger.',
    'Each hand has 14 finger and thumb bones.',
    'Finger bones have a special name: phalanges. Just one of them is called a phalanx.'],
  ['Your two hands have 54 bones altogether. That is more than a quarter of all your bones!',
    'Bend your finger. The two creases you see are the joints at each end of this bone.',
    'A soft pad covers this bone. It helps you feel and grip things.'],
  ['Your little finger does a lot of work when you grip something tightly.',
    'It is one of the smallest finger bones in your hand.',
    'It is the smallest of your five fingertip bones.'],
];
const parts = [
  ['base', 'Proximal', (d) => `It is the first bone of your ${d}, the one joined to your palm.`],
  ['middle', 'Middle', (d) => `It is the middle bone of your ${d}.`],
  ['tip', 'Distal', (d) => `It is the bone at the tip of your ${d}, under your nail.`],
];
fingers.forEach((digit, i) => parts.forEach(([part, real, where], j) => {
  if (!fingerFacts[i][j]) return;
  add(R, 'hand', `${cap(digit)} bone, ${part}`, `${real} phalanx of ${realFingers[i]}`,
    `${real} phalanx of ${ordinal[i]} finger of hand`, P, where(digit), fingerFacts[i][j]);
}));

// ================================================================ Chapter 3: Neck, chest and back (38 items, days 26-44)
chapter = 'trunk';
R = 'spine';
add(R, 'back', 'First neck bone', 'Atlas (C1)', 'Atlas (C1)', C,
  'It is the very top bone of your neck, right under your skull.',
  'It is named after Atlas, a giant in old Greek stories who held up the sky. It holds up your head and lets you nod "yes".');
add(R, 'back', 'Second neck bone', 'Axis (C2)', 'Axis (C2)', C,
  'It is the second bone in your neck.',
  'It has a peg that the first neck bone turns around. That is how you shake your head "no".');
const neckFacts = [
  'You have 7 neck bones. A giraffe has 7 too, but each of its neck bones is much longer!',
  'Neck bones are the smallest bones in your backbone.',
  'Each neck bone has a small hole on each side for blood vessels on their way to your brain.',
  'Your neck bones stack up like a tower of rings, with your spinal cord safe in the middle.',
];
neckFacts.forEach((fact, i) =>
  add(R, 'back', `Neck bone ${i + 3}`, `C${i + 3} vertebra`, `Vertebra C${i + 3}`, {},
    `It is the ${nth[i + 2]} bone in your neck, counting down from your skull.`, fact));
add(R, 'back', 'Neck bone 7', 'C7 vertebra', 'Vertebra C7', C,
  'It is the lowest bone in your neck.',
  'Bend your head forward and feel the bump at the back of your neck. That is this bone!');
R = 'thorax';
add(R, 'chest', 'Breastbone', 'Sternum', ['Manubrium of sternum', 'Body of sternum', 'Xiphoid process'], C,
  'It is the flat bone in the middle of your chest.',
  'It is shaped a bit like a necktie. Your ribs join onto it at the front.');
// Rib n and upper back bone n are taught on the same day, because they join each other.
const ribWhere = (i) => (i === 0
  ? 'It is the top rib, tucked under your collarbone.'
  : i === 11 ? 'It is the last rib, at the very bottom of your rib cage.'
    : `It is the ${nth[i]} rib, counting down from the top.`);
const ribFacts = [
  'It is the most curved rib of all.',
  'You have 24 ribs: 12 on the left and 12 on the right.',
  'Your ribs make a cage around your heart and lungs to keep them safe.',
  'Your ribs move up and out every time you breathe in.',
  'Ribs are joined to the breastbone by bendy cartilage, so your chest can move.',
  'You breathe more than 20,000 times a day, and your ribs move every single time.',
  'It is the last "true rib". Ribs 1 to 7 each have their own link to the breastbone.',
  'Ribs 8, 9 and 10 are called "false ribs". They join onto the rib above, not the breastbone.',
  'Ribs get longer from rib 1 down to rib 7, then shorter again.',
  'It is the last rib that is joined on at the front.',
  'It is a "floating rib". Its front end is not joined to anything.',
  'It is a short "floating rib". It only joins your backbone.',
];
const upperBackFacts = [
  'You have 12 upper back bones, and each one holds a pair of ribs.',
  'Your backbone is not one bone. It is a stack of 26 bones.',
  'Between every two back bones is a squishy disc that works like a cushion.',
  'Each upper back bone has a spike at the back that points down, like tiles on a roof.',
  'Your spinal cord runs through a hole in the middle of each back bone.',
  'Your upper back curves gently outward. The curves in your backbone help it work like a spring.',
  'The bottom tip of your shoulder blade is about level with this bone.',
  'You are a tiny bit taller in the morning than at night, because the discs between your back bones get squashed during the day.',
  'With the ribs and breastbone, the upper back bones make a cage that protects your heart and lungs.',
  'Astronauts grow a little taller in space, because their backbones stretch out.',
  'Its ribs are "floating ribs". They do not reach the front of your chest.',
  'It is the last upper back bone. Below it there are no more ribs.',
];
for (let i = 0; i < 12; i++) {
  add('thorax', 'chest', `Rib ${i + 1}`, `${cap(ordinal[i])} rib`, `${cap(ordinal[i])} rib`,
    { paired: true, core: i === 0 || i === 1 || i === 11 }, ribWhere(i), ribFacts[i]);
  add('spine', 'chest', `Upper back bone ${i + 1}`, `T${i + 1} vertebra`, `Vertebra T${i + 1}`,
    { core: i === 0 || i === 11 },
    `It is in your upper back. The ${nth[i]} pair of ribs joins onto it.`, upperBackFacts[i]);
}
R = 'spine';
const lowerBack = [
  ['It is in your lower back, just below your last ribs.',
    'Lower back bones are the biggest in your backbone, because they carry the most weight.', true],
  ['It is the 2nd bone in your lower back.',
    'You have 5 lower back bones.', false],
  ['It is the middle bone of your lower back.',
    'Your lower back bones let you bend forward to touch your toes.', false],
  ['It is the 4th bone in your lower back.',
    'Put your hands on your hips. The top of your hip bones is about level with this bone.', false],
  ['It is the last bone in your lower back, sitting on top of the bone between your hips.',
    'It carries the weight of your whole upper body.', true],
];
lowerBack.forEach(([where, fact, core], i) =>
  add(R, 'back', `Lower back bone ${i + 1}`, `L${i + 1} vertebra`, `Vertebra L${i + 1}`, { core }, where, fact));
add(R, 'hips', 'Back-of-hips bone', 'Sacrum', 'Sacrum', C,
  'It is a triangle-shaped bone at the bottom of your backbone, between your two hip bones.',
  'It starts as 5 separate bones that join into one as you grow up.');

// ================================================================ Chapter 4: Hips, leg and foot (32 items, days 45-60)
chapter = 'leg';
add('spine', 'hips', 'Tailbone', 'Coccyx', 'Coccyx', C,
  'It is the very last, tiny tip of your backbone.',
  'It is right where a tail would be, if people had tails.');
R = 'lower-limb';
add(R, 'hips', 'Hip bone', 'Hip bone', 'Hip bone', PC,
  'It is the big bone on each side of your hips. Put your hands on your hips to feel the top of it.',
  'It is made of 3 bones that join into one as you grow.');
add(R, 'leg', 'Thigh bone', 'Femur', 'Femur', PC,
  'It runs from your hip to your knee.',
  'It is the longest and strongest bone in your body.');
add(R, 'leg', 'Kneecap', 'Patella', 'Patella', PC,
  'It is the small round bone at the front of your knee.',
  'Babies are born with soft kneecaps made of cartilage. They turn into bone later.');
add(R, 'leg', 'Shin bone', 'Tibia', 'Tibia', PC,
  'It is the big bone at the front of your lower leg.',
  'It is the second longest bone in your body, and it carries most of your weight when you stand.');
add(R, 'leg', 'Calf bone', 'Fibula', 'Fibula', PC,
  'It is the thin bone on the outer side of your lower leg.',
  'The bump on the outside of your ankle is the bottom end of this bone.');
add(R, 'foot', 'Ankle bone', 'Talus', 'Talus', PC,
  'It sits on top of your heel bone and joins your foot to your leg.',
  'No muscles are attached to this bone. Other bones and strong bands hold it in place.');
add(R, 'foot', 'Heel bone', 'Calcaneus', 'Calcaneus', PC,
  'It is the bone you stand on at the back of your foot.',
  'It is the biggest bone in your foot.');
add(R, 'foot', 'Boat-shaped foot bone', 'Navicular', 'Navicular bone', PC,
  'It is on the inner side of your foot, in front of the ankle bone.',
  'Its name means "little ship". It sits at the top of the arch of your foot.');
add(R, 'foot', 'Cube-shaped foot bone', 'Cuboid', 'Cuboid bone', PC,
  'It is on the outer side of your foot, in front of the heel bone.',
  'It is shaped a bit like a cube, like a dice.');
add(R, 'foot', 'Inner wedge bone', 'Medial cuneiform', 'Medial cuneiform bone', PC,
  'It is in the middle of your foot, behind your big toe.',
  'It is the biggest of the three wedge bones.');
add(R, 'foot', 'Middle wedge bone', 'Intermediate cuneiform', 'Intermediate cuneiform bone', PC,
  'It is in the middle of your foot, behind your second toe.',
  'It is the smallest of the three wedge bones.');
add(R, 'foot', 'Outer wedge bone', 'Lateral cuneiform', 'Lateral cuneiform bone', PC,
  'It is in the middle of your foot, behind your third toe.',
  'The three wedge bones fit together like the stones of an arched bridge.');
const toes = ['big toe', 'second toe', 'third toe', 'fourth toe', 'little toe'];
const realToes = ['great toe', 'second toe', 'third toe', 'fourth toe', 'little toe'];
const footFacts = [
  'It is the shortest and thickest of the five long foot bones. Your big toe pushes you forward when you walk.',
  'It is usually the longest of the five long foot bones.',
  'The long foot bones help to make the arch of your foot, which works like a spring.',
  'Each foot has 26 bones.',
  'Feel for a bump halfway along the outer edge of your foot. That is the end of this bone.',
];
toes.forEach((digit, i) =>
  add(R, 'foot', `Long foot bone of the ${digit}`, `${cap(ordinal[i])} metatarsal`, `${cap(ordinal[i])} metatarsal bone`, PC,
    `It is in the long middle part of your foot, leading to your ${digit}.`, footFacts[i]));
const toeFacts = [
  ['Your big toe has only 2 bones. Each of your other toes has 3.',
    null,
    'Your big toe helps you balance and pushes off the ground with every step.'],
  ['In some people the second toe is longer than the big toe.',
    'Toe bones are much shorter than finger bones.',
    'This bone holds up your toenail.'],
  ['Your two feet have 52 bones altogether. That is about a quarter of all your bones!',
    'Toe bones are called phalanges, just like finger bones.',
    'Each foot has 14 toe bones.'],
  ['Your toes spread out a little when you stand, to help you balance.',
    'Your toes help you grip the ground when you walk barefoot.',
    'Toes can be counted from 1 to 5, starting with the big toe.'],
  ['Your little toe helps to keep you steady when you stand and walk.',
    'In some people, the last two bones of the little toe are joined into one.',
    'It is one of the tiniest bones in your foot.'],
];
const toeParts = [
  ['base', 'Proximal', (d) => `It is the first bone of your ${d}, the one joined to your foot.`],
  ['middle', 'Middle', (d) => `It is the middle bone of your ${d}.`],
  ['tip', 'Distal', (d) => `It is the bone at the tip of your ${d}, under your nail.`],
];
toes.forEach((digit, i) => toeParts.forEach(([part, real, where], j) => {
  if (!toeFacts[i][j]) return;
  add(R, 'foot', `${cap(digit)} bone, ${part}`, `${real} phalanx of ${realToes[i]}`,
    `${real} phalanx of ${ordinal[i]} finger of foot`, P, where(digit), toeFacts[i][j]);
}));

// ---------------------------------------------------------------- expand
const slug = (s) => s.toLowerCase().replace(/[()]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// glTF node name: letters, digits and underscores only, so three.js leaves it unchanged.
const nodeName = (src, sfx) => src.replace(/[()]/g, '').replace(/[^A-Za-z0-9]+/g, '_') + (sfx ? `_${sfx}` : '');

const bones = [];
const items = [];
const sources = [];
for (const r of rows) {
  const itemId = slug(r.name);
  const sides = r.paired ? [['left', 'l'], ['right', 'r']] : [['midline', '']];
  const ids = [];
  for (const [side, sfx] of sides) {
    const meshes = r.src.map((s) => {
      const node = nodeName(s, sfx.toUpperCase());
      sources.push({ source: sfx ? `${s}.${sfx}` : s, node });
      return node;
    });
    const id = itemId + (sfx ? `-${sfx}` : '');
    ids.push(id);
    bones.push({ id, item: itemId, name: r.name, kid: r.kid, side, region: r.region, meshes, deep: r.deep });
  }
  items.push({
    id: itemId, kid: r.kid, name: r.name, region: r.region, area: r.area, chapter: r.chapter,
    bones: ids, core: r.core, deep: r.deep, where: r.where, fact: r.fact,
  });
}

// ---------------------------------------------------------------- areas
// What a lesson shows instead of the whole skeleton.
//   show     bones that stay visible
//   frame    bones the camera fits when it shows the whole area
//   dir      direction the camera looks from (x: the body's left, y: up, z: front)
//   oneSide  true: only the left limb is shown, so a pair is taught on one side
const idsWhere = (test) => bones.filter(test).map((b) => b.id);
const isLeft = (b) => b.side === 'left';
const handNames = /Scaphoid|Lunate|Triquetrum|Pisiform|Trapezium|Trapezoid|Capitate|Hamate|metacarpal|phalanx/;
const footNames = /Talus|Calcaneus|Navicular|Cuboid|cuneiform|metatarsal|phalanx/;
const pelvis = ['hip-bone-l', 'hip-bone-r', 'sacrum', 'coccyx'];
const areas = [
  { id: 'head', label: 'Head', dir: [0.35, 0.1, 1], oneSide: false,
    show: idsWhere((b) => b.region === 'head-neck') },
  { id: 'ear', label: 'Inside the ear', dir: [1, 0.15, 0.5], oneSide: true,
    show: idsWhere((b) => b.region === 'head-neck'),
    frame: ['malleus-l', 'incus-l', 'stapes-l'] },
  { id: 'back', label: 'Backbone', dir: [0.9, 0.1, 0.5], oneSide: false,
    show: idsWhere((b) => b.region === 'spine') },
  { id: 'chest', label: 'Chest', dir: [0.45, 0.15, 1], oneSide: false,
    show: idsWhere((b) => b.region === 'thorax' || b.region === 'spine'),
    frame: idsWhere((b) => b.region === 'thorax') },
  { id: 'hips', label: 'Hips', dir: [0.3, 0.25, 1], oneSide: false,
    show: [...pelvis, 'l1-vertebra', 'l2-vertebra', 'l3-vertebra', 'l4-vertebra', 'l5-vertebra', 'femur-l', 'femur-r'],
    frame: pelvis },
  { id: 'arm', label: 'Arm', dir: [0.5, 0.1, 1], oneSide: true,
    show: idsWhere((b) => b.region === 'upper-limb' && isLeft(b)) },
  { id: 'hand', label: 'Hand', dir: [0, 0.05, 1], oneSide: true,
    show: idsWhere((b) => b.region === 'upper-limb' && isLeft(b) && (handNames.test(b.name) || /Radius|Ulna/.test(b.name))),
    frame: idsWhere((b) => b.region === 'upper-limb' && isLeft(b) && handNames.test(b.name)) },
  { id: 'leg', label: 'Leg', dir: [0.4, 0.1, 1], oneSide: true,
    show: idsWhere((b) => b.region === 'lower-limb' && isLeft(b)) },
  { id: 'foot', label: 'Foot', dir: [0.55, 0.8, 0.75], oneSide: true,
    show: idsWhere((b) => b.region === 'lower-limb' && isLeft(b) && (footNames.test(b.name) || /Tibia|Fibula/.test(b.name))),
    frame: idsWhere((b) => b.region === 'lower-limb' && isLeft(b) && footNames.test(b.name)) },
];
for (const a of areas) a.frame ??= a.show;

// ---------------------------------------------------------------- spread-out groups
// Crowded groups of small bones that the "Spread out" button pulls apart, each with a short
// name tag per bone. `factor` is how far apart they move (1 = the gaps between their centres
// double); `dir` is where the camera looks from, for the left side (x is mirrored for the right).
// `nudge` moves a bone a little further, in metres, where spreading alone leaves it hidden
// behind a neighbour (the pea bone sits on top of the three-cornered bone). `oneTag`: a pair
// that is shown side by side gets one tag, on its left bone.
const groupDefs = [
  { id: 'wrist', label: 'Wrist bones', factor: 1.4, dir: [0.15, 0.05, 1], perSide: true,
    nudge: { pisiform: [-0.016, -0.006, 0.008] },
    tags: { scaphoid: 'Boat', lunate: 'Moon', triquetrum: 'Three-corner', pisiform: 'Pea',
      trapezium: 'Thumb-base', trapezoid: 'Wedge', capitate: 'Biggest', hamate: 'Hook' } },
  { id: 'ankle', label: 'Ankle and foot bones', factor: 1.6, dir: [0.35, 1, 0.55], perSide: true,
    tags: { talus: 'Ankle', calcaneus: 'Heel', navicular: 'Boat', cuboid: 'Cube',
      'medial-cuneiform': 'Inner wedge', 'intermediate-cuneiform': 'Middle wedge', 'lateral-cuneiform': 'Outer wedge' } },
  { id: 'ear', label: 'Ear bones', factor: 1.9, dir: [1, 0.15, 0.4], perSide: true,
    tags: { malleus: 'Hammer', incus: 'Anvil', stapes: 'Stirrup' } },
  { id: 'nose', label: 'Bones inside your nose', factor: 1.5, dir: [0.75, 0.2, 0.65], perSide: false, oneTag: true,
    tags: { 'ethmoid-bone': 'Sieve', vomer: 'Nose wall', 'inferior-nasal-concha': 'Nose shell',
      'palatine-bone': 'Palate', 'lacrimal-bone': 'Tear', 'nasal-bone': 'Nose bridge' } },
];
const groups = [];
for (const g of groupDefs) {
  const sides = g.perSide ? [['l', 1], ['r', -1]] : [[null, 1]];
  for (const [side, mirror] of sides) {
    const members = [];
    const tags = {};
    const nudge = {};
    for (const [itemId, tag] of Object.entries(g.tags)) {
      const item = items.find((it) => it.id === itemId);
      if (!item) throw new Error(`group ${g.id}: unknown item ${itemId}`);
      for (const boneId of item.bones) {
        if (side && !boneId.endsWith(`-${side}`)) continue;
        members.push(boneId);
        if (!g.oneTag || item.bones.length === 1 || boneId.endsWith('-l')) tags[boneId] = tag;
        const n = g.nudge?.[itemId];
        // Mirror the nudge for the right side of the body.
        if (n) nudge[boneId] = boneId.endsWith('-r') ? [-n[0], n[1], n[2]] : n;
      }
    }
    groups.push({
      id: side ? `${g.id}-${side}` : g.id, label: g.label, factor: g.factor,
      dir: [g.dir[0] * mirror, g.dir[1], g.dir[2]], bones: members, tags, nudge,
    });
  }
}

// ---------------------------------------------------------------- viewing directions
// Some bones cannot be seen from their area's usual side (the back-of-head bone from the front,
// for one). tools/view-overrides.json lists a better direction for those. It is measured in a
// browser against the real model: for each bone, the share of its surface that can be tapped
// from each of nine directions. `hard` marks bones that are hard to tap from every side; lessons
// ask about those with "which bone is glowing?" only.
const overridesUrl = new URL('./view-overrides.json', import.meta.url);
const overrides = existsSync(overridesUrl) ? JSON.parse(readFileSync(overridesUrl)) : {};
for (const it of items) {
  const o = overrides[it.id];
  if (o?.dir) it.dir = o.dir;
  if (o?.hard) it.hard = true;
  // The upper back bones sit behind the ribs and breastbone: always show them from behind.
  if (/^t\d+-vertebra$/.test(it.id)) it.dir = [0.45, 0.15, -1];
}

// ---------------------------------------------------------------- roadmap
const PER_DAY = 2;
const lessons = [];
for (let i = 0; i < items.length; i += PER_DAY) lessons.push(items.slice(i, i + PER_DAY).map((it) => it.id));
const chapterLabels = { head: 'Head', arm: 'Arm and hand', trunk: 'Neck, chest and back', leg: 'Hips, leg and foot' };
const chapters = Object.entries(chapterLabels).map(([id, label]) => {
  const days = lessons.map((l, i) => (items.find((it) => it.id === l[0]).chapter === id ? i : -1)).filter((i) => i >= 0);
  return { id, label, from: days[0], to: days[days.length - 1] };
});

// ---------------------------------------------------------------- checks
const fail = (msg) => { throw new Error(msg); };
const expect = { 'head-neck': 29, spine: 26, thorax: 25, 'upper-limb': 64, 'lower-limb': 62 };
for (const [id, n] of Object.entries(expect)) {
  const got = bones.filter((b) => b.region === id).length;
  if (got !== n) fail(`${id}: expected ${n} bones, got ${got}`);
}
if (bones.length !== 206) fail(`expected 206 bones, got ${bones.length}`);
if (items.length !== 120) fail(`expected 120 items, got ${items.length}`);
if (lessons.length !== 60 || lessons.some((l) => l.length !== PER_DAY)) fail('expected 60 lessons of 2 items');
const unique = (list, what) => { if (new Set(list).size !== list.length) fail(`duplicate ${what}`); };
unique(bones.map((b) => b.id), 'bone id');
unique(items.map((it) => it.id), 'item id');
unique(items.map((it) => it.kid), 'everyday name');
unique(sources.map((s) => s.node), 'node name');
const boneIds = new Set(bones.map((b) => b.id));
const areaById = new Map(areas.map((a) => [a.id, a]));
for (const a of areas) for (const id of [...a.show, ...a.frame]) if (!boneIds.has(id)) fail(`area ${a.id}: unknown bone ${id}`);
for (const it of items) {
  const a = areaById.get(it.area) ?? fail(`${it.id}: unknown area ${it.area}`);
  if (!it.bones.some((id) => a.show.includes(id))) fail(`${it.id} is not visible in area ${it.area}`);
  if (lessons.flat().filter((id) => id === it.id).length !== 1) fail(`${it.id} is not taught exactly once`);
}
chapters.forEach((c, i) => {
  if (c.from !== (i ? chapters[i - 1].to + 1 : 0)) fail(`chapter ${c.id} does not start on a day boundary`);
  for (let d = c.from; d <= c.to; d++) {
    for (const id of lessons[d]) if (items.find((it) => it.id === id).chapter !== c.id) fail(`day ${d + 1} mixes chapters`);
  }
});

writeFileSync(new URL('../data/bones.json', import.meta.url),
  JSON.stringify({ regions, areas, groups, chapters, lessons, items, bones }, null, 1) + '\n');
writeFileSync(new URL('./mesh-sources.json', import.meta.url), JSON.stringify(sources, null, 1) + '\n');
console.log(`${bones.length} bones, ${items.length} items, ${lessons.length} lessons, ${sources.length} meshes, ` +
  `core: ${items.filter((it) => it.core).length} items`);
console.log(chapters.map((c) => `${c.label}: days ${c.from + 1}-${c.to + 1}`).join(' | '));
