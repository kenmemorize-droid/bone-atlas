# Bone Atlas

A 3D bone-learning site for Primary 2 to 4 children. A child learns all 206 bones of the skeleton in 60 short daily lessons, keeps a streak going, and practises the bones they got wrong.

Static site, no backend, no login and no build step. three.js is loaded from a CDN through an import map; the skeleton is one 2.4 MB `.glb` file.

## Run it

Browsers block ES modules on `file://`, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## How it works for a child

| Part | What happens |
|---|---|
| Home | Streak, freezes and stars at the top; today's two new bones with a big **Start** button; the last seven days; "You know 26 of your 206 bones"; the 60-day map |
| Daily lesson | A recap of up to 3 older bones, then 2 new bones, then a quick check on the new ones. That is 3 to 5 parts a day from day 2 on. One lesson unlocks per calendar day |
| Meeting a bone | Only the body area is on screen (a head, a hand, a foot), never the whole skeleton. The bone glows. The card shows the everyday name first ("Thigh bone"), the real name second ("femur"), one simple sentence and a fun fact |
| Questions | "Tap the thigh bone" (two tries, with a hint after the first miss, and a near miss on a small bone counts) or "Which bone is glowing?" (three choices). Bones hidden inside others are only asked the second way |
| Streak | One day is added when the daily lesson is finished |
| Streak freeze | A missed day uses a freeze and keeps the streak. A child starts with 1, earns 1 for every 5 days in a row, and holds 2 at most. Missing more days than there are freezes ends the streak |
| Tricky bones | A wrong answer puts the bone on the tricky list, brings it back in the next day's recap and asks it once more at the end of the lesson. Two right answers in a row take it off the list. **Practise tricky bones** on the home screen runs just those |
| Recap timing | A bone answered right comes back after 1, 2, 4, 8, then 16 days. A wrong answer brings it back the next day |
| After day 60 | A daily practice of 5 bones keeps the streak going |
| Free play | **Explore the skeleton** (tap, X-ray, Peel, Find a bone) and **Free quiz** (Find it, Name it) on the whole skeleton, any time. Neither affects the streak |
| For grown-ups | At the bottom of the home screen: preview any day without changing progress, and reset progress |

### The 60-day map

120 bone names cover the 206 bones, because a left and right pair is taught as one name. Two names a day:

| Chapter | Days | Names |
|---|---|---|
| 1. Head | 1 to 9 | 18 |
| 2. Arm and hand | 10 to 25 | 32 |
| 3. Neck, chest and back | 26 to 44 | 38 |
| 4. Hips, leg and foot | 45 to 60 | 32 |

In chapter 3, rib *n* and upper back bone *n* are taught on the same day, because they join each other.

### Where progress is kept

In the browser's `localStorage` on that device, under the key `bone-atlas-progress-v1`. Nothing is sent anywhere. Progress does not follow a child to another device, and it is lost if the browser's site data is cleared. Several children sharing one browser share one progress.

## Layout

```
index.html
css/style.css
js/main.js       boot, shared state, screen switching
js/home.js       home screen and the 60-day map
js/lesson.js     a lesson session: meet a bone, questions, finish
js/play.js       free play: Explore and Quiz
js/progress.js   streak, freezes, recap schedule, lesson steps (no DOM, no three.js)
js/quiz.js       free-quiz logic (no DOM, no three.js)
js/viewer.js     three.js scene, camera, camera flights
js/bones.js      manifest indexing, visibility, highlight, picking
js/icons.js      inline SVG icons
data/bones.json  regions, areas, chapters, lessons, items (bone names) and bones
models/skeleton.glb
tools/           scripts that rebuild bones.json and skeleton.glb, and the tests
```

All appearance of the 3D view is derived from `state` in one function, `refresh()` in `main.js`.

## Changing the content

Everything a child reads about a bone, and the order of the roadmap, is in `tools/build-manifest.mjs`. Each bone name is one `add(...)` call with its everyday name, real name, one "where" sentence and one fun fact. The order of the calls is the order of the roadmap. After editing:

```bash
node tools/build-manifest.mjs
```

```bash
npm test
```

The script checks that there are still 206 bones, 120 names and 60 lessons of 2, and that no chapter is split across a day.

The streak and recap rules are constants at the top of `js/progress.js` (`MAX_FREEZES`, `FREEZE_EVERY`, `START_FREEZES`, `RECAP_COUNT`, `TRICKY_CLEARS`).

`tools/view-overrides.json` holds a better camera direction for six head bones that cannot be seen from the head's usual viewing side (the back-of-head bone, for one). It was measured in a browser: for each bone, the share of its surface that can be tapped from nine directions.

**The bone text has not been checked by an anatomy teacher.** I wrote the everyday names, sentences and fun facts from general anatomy knowledge, aiming at a 7 to 10 year old reader. Several everyday names are my own coinages where English has no common one ("sieve bone" for the ethmoid, "nose shell bone" for the inferior nasal concha, "back-of-hips bone" for the sacrum). Review all 120 entries before children use them.

## The model

`models/skeleton.glb` is extracted from the [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) Blender template (`Z-Anatomy.zip` → `Startup.blend`, collection `1: Skeletal system`).

- 208 objects are exported for 206 bones. The sternum is three objects mapped to one bone.
- Left out: teeth, cartilages, the sesamoid bones of the foot, sinus casts, and all labels and guide lines.
- The hip bones are counted in "Leg and foot", so the five regions sum to 206 (29 + 26 + 25 + 64 + 62).

To rebuild it:

```bash
npm install
node tools/build-manifest.mjs
blender --background --python tools/export_skeleton.py -- Startup.blend tools/mesh-sources.json skeleton-raw.glb
node tools/optimize-model.mjs skeleton-raw.glb models/skeleton.glb
```

`tools/optimize-model.mjs` simplifies only meshes above 1500 vertices (to 40 %), so the small hand and foot bones keep their shape. Result: 267 k → 156 k vertices, 9.8 MB → 2.4 MB.

## What was tested

Unit tests (`npm test`, 17 tests): the roadmap covers each of the 206 bones exactly once in 60 days of 2; streak counting; freezes used, earned and capped; streak loss; the recap schedule; the tricky list; a 60-day simulated run giving 2, 4, then 5 parts a day; storage that is blocked or corrupt.

Browser tests in headless Chromium (software WebGL) against the real model, at 1280 × 800 and at 390 × 844 with touch, with the calendar day moved forward by the test:

- Day 1 with a wrong answer: the extra try at the end, the finish card, streak 1, the tricky list, no second lesson the same day.
- Tricky practice; day 2 with recap; a missed day using the freeze; two missed days ending the streak; five days in a row earning a freeze.
- The map: replaying a finished day, a locked day, quitting a lesson.
- Grown-ups: a preview saves nothing; reset clears progress.
- Body areas: the head lesson shows 29 bones and the foot lesson 28 (checked by count); ear, arm, hand, chest, back, hips and leg were checked by screenshot.
- Free play: Explore with everyday and real names, Find a bone, the quiz with pairs lit together.

Not tested:

- Real children. Reading level, lesson length and whether tapping small bones is comfortable for a 7 year old are untried.
- The jsDelivr and Google Fonts links were not reachable from the build machine. three.js was served locally under the same URLs, and the page was tested with its fallback fonts.
- No real phone, tablet or GPU, and no browser other than Chromium.

## Deploy to GitHub Pages

All paths are relative, so the site works under `https://<you>.github.io/bone-atlas/`. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save.**

## Attribution and licence

3D model: [Z-Anatomy](https://www.z-anatomy.com/) (CC BY-SA 4.0), based on BodyParts3D, © The Database Center for Life Science, licensed under CC BY-SA 2.1 Japan.

`models/skeleton.glb` is a derivative of the Z-Anatomy model: bones extracted, transforms baked, materials replaced, meshes simplified and compressed. It and `data/bones.json` are published under the [Creative Commons Attribution-ShareAlike 4.0 International licence](https://creativecommons.org/licenses/by-sa/4.0/).

The free-play features follow the publicly visible behaviour of [Bone Atlas](https://samplesize1.com/tools/bone-atlas/) by SampleSize_1. None of that site's code or assets are used.
