# Bone Atlas

An interactive 3D atlas of the 206 bones of the human skeleton: explore it, walk through it bone by bone, and test yourself.

Static site, no backend and no build step. three.js is loaded from a CDN through an import map; the skeleton is one 2.4 MB `.glb` file.

## Run it

Browsers block ES modules on `file://`, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## What it does

| Feature | Behaviour |
|---|---|
| Explore | Orbit, zoom, tap a bone to see its name |
| Region | Camera flies to a body region |
| Side | Both / Left / Right (midline bones always stay) |
| Reset view | Back to the front view of the whole skeleton |
| X-ray | Everything turns translucent; repeated taps on one spot walk through the bones behind it |
| Peel | A tapped bone is hidden so the ones beneath can be reached; **Restore peeled** brings them back |
| Find a bone | Search box that selects a bone and flies to it |
| Learn | One bone at a time in teaching order, with a one-line description and a note |
| Test | **Find it** (tap the named bone) and **Name it** (pick the name of the highlighted bone from four), core set or all 206, hints and notes toggles, timer, accuracy, streak, correct and missed counts, **Go again**, **Practise the misses** |

## Layout

```
index.html
css/style.css
js/main.js       state, UI wiring, modes
js/viewer.js     three.js scene, camera, camera flights
js/bones.js      manifest indexing, visibility, highlight, picking
js/quiz.js       quiz logic (no DOM, no three.js)
data/bones.json  one entry per bone: name, side, region, mesh names, hint, note
models/skeleton.glb
tools/           scripts that rebuild bones.json and skeleton.glb, and the quiz tests
```

All appearance is derived from `state` in one function, `refresh()` in `main.js`. Handlers change `state`, then call `refresh()`.

## The model

`models/skeleton.glb` is extracted from the [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) Blender template (`Z-Anatomy.zip` → `Startup.blend`, collection `1: Skeletal system`). That collection holds one object per bone, so nothing had to be merged or split by hand:

- 208 objects are exported for 206 bones. The sternum is three objects (manubrium, body, xiphoid process) mapped to one bone.
- Left out: teeth, costal, laryngeal and nasal cartilages, the sesamoid bones of the foot, the frontal and sphenoid sinus casts, the ethmoid air-cell cutters, and all labels and guide lines.
- The hip bones are counted in "Lower limb", so the five regions sum to 206 (29 + 26 + 25 + 64 + 62).

To rebuild it:

```bash
npm install
node tools/build-manifest.mjs
blender --background --python tools/export_skeleton.py -- Startup.blend tools/mesh-sources.json skeleton-raw.glb
node tools/optimize-model.mjs skeleton-raw.glb models/skeleton.glb
```

- `tools/build-manifest.mjs` is the source of truth for the bone list. It writes `data/bones.json` and `tools/mesh-sources.json` (Z-Anatomy object name → glTF node name).
- `tools/export_skeleton.py` evaluates modifiers, bakes world transforms (the left side in Z-Anatomy is a mirrored instance of the right), gives every bone one material and renames objects to node names made only of letters, digits and underscores, so three.js does not alter them. It was run with the `bpy` 5.3 module from PyPI; the `blender` command line above is the equivalent.
- `tools/optimize-model.mjs` welds, simplifies and meshopt-compresses with glTF Transform 4.5. Only meshes above 1500 vertices are simplified (to 40 %, error limit 0.002 of the mesh radius). The carpals, tarsals and phalanges are already coarse in the source and are left as they are. Result: 267 k → 156 k vertices, 9.8 MB → 2.4 MB.

## The bone text

The names, hints and notes in `tools/build-manifest.mjs` were written for this project from general anatomy knowledge. They have **not** been checked line by line against a textbook. Have someone who teaches anatomy review them before you rely on them, and add the source you check them against here.

The core quiz set is 60 bone names (104 bones, because the left and right bone are separate questions): 12 of the skull and neck, 9 of the spine, sternum and ribs 1, 2 and 12, and on each limb the long bones, girdle bones, carpals or tarsals, and metacarpals or metatarsals. Change the `core` flags in `tools/build-manifest.mjs` to choose a different set.

## Differences from the tutorial

The code follows the tutorial this project was built from. These are the places where it departs from the tutorial's listings:

| Where | Change | Why |
|---|---|---|
| `index.html` | three.js pinned to `0.187.0`, not `0.170.0` | Current release when this was built; the tutorial says to bump it |
| Model | A script simplifies only dense meshes | The CLI `simplify` step thinned the small hand and foot bones visibly |
| `viewer.js` | **Reset view** returns to the front view | The tutorial's version kept whatever angle the camera had |
| `viewer.js` | A flight first cancels leftover orbit inertia; a drag cancels a flight | Otherwise the camera kept turning after a flight that followed a drag |
| `viewer.js`, `main.js` | The picture is centred in the space the toolbar and panel leave free | On a phone the panel covered the bone being asked about |
| `viewer.js` | Flights never frame less than about a centimetre | The ossicles are a few millimetres across |
| `bones.js` | The highlighted bone is tinted, and a faint see-through copy shows its outline through bones in front of it | A bone that is mostly hidden was hard to spot in Learn and Name it |
| `main.js` | In Learn and Test, a tap on empty space or a peel no longer clears the current bone | It removed the highlighted bone in the middle of a Name it question |
| `main.js` | In Learn, tapping a bone or using Find a bone jumps the lesson to it; Back and Next are disabled at the ends | Otherwise the panel and the selection disagreed |
| `main.js` | Learn shows the hint line above the note | It is the plainest description of the bone |
| `main.js` | Find a bone accepts typed text that narrows to a single bone | Only an exact label worked before |
| `main.js` | After an answer, only the right option and the chosen one stay, marked ✓ and ✗; a missed Find it names the bone that was tapped; the last question's button reads "See results" | Feedback, and a shorter panel on phones |
| `main.js` | A Find it hint for a hidden bone adds that X-ray or Peel is needed | Those bones cannot be tapped from outside |
| `main.js` | `window.boneAtlas` exposes state for test scripts | Used by the browser tests only |

## What was tested

Run in headless Chromium (software WebGL) against the real model, at 1280 × 800 and at 390 × 844 with touch, with three.js 0.187.0 served from a local copy in place of the CDN:

- The model loads with no `missing` or `unmapped` warnings: 206 manifest entries, 208 meshes.
- Explore: tap selects, tap on empty space clears, drag and zoom keep the selection, region zoom, side filter, Reset view.
- X-ray: taps on the sternum walk sternum → T6 → T5 → sternum. Peel hides the sternum, then T6; hidden bones are never selected; Restore peeled.
- Find a bone: a deep bone (stapes) turns X-ray rendering on; a bone on the hidden side resets the side filter.
- Learn: first and last bone of a region, restart on region change.
- Test: Find it and Name it, correct and wrong answers, one answer per question, Peel does not answer, the timer runs while zooming and stops on the results screen, results, Practise the misses (and its disabled state), Go again.
- `node --test tools/quiz.test.mjs`: scoring, streak, options, retry of misses, and the manifest counts.

Not tested:

- The jsDelivr CDN URLs in `index.html` were not reachable from the build machine. The same three.js files were served locally under those URLs instead.
- No real phone or GPU, and no browser other than Chromium. Frame rate and tap latency on a mid-range phone are unmeasured. If taps lag, pick against low-poly proxies or add `three-mesh-bvh`.
- Not deployed to GitHub Pages.

## Deploy to GitHub Pages

All paths are relative, so the site works under `https://<you>.github.io/bone-atlas/`.

```bash
git remote add origin https://github.com/<you>/bone-atlas.git
```

```bash
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save.**

## Attribution and licence

3D model: [Z-Anatomy](https://www.z-anatomy.com/) (CC BY-SA 4.0), based on BodyParts3D, © The Database Center for Life Science, licensed under CC BY-SA 2.1 Japan.

`models/skeleton.glb` is a derivative of the Z-Anatomy model: bones extracted, transforms baked, materials replaced, meshes simplified and compressed. It and `data/bones.json` are published under the [Creative Commons Attribution-ShareAlike 4.0 International licence](https://creativecommons.org/licenses/by-sa/4.0/).

The feature set follows the publicly visible behaviour of [Bone Atlas](https://samplesize1.com/tools/bone-atlas/) by SampleSize_1. None of that site's code or assets are used.
