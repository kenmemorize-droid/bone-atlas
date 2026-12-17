# Bone Atlas

A 3D bone-learning site for Primary 2 to 4 children. A child learns all 206 bones of the skeleton in 60 short daily lessons, keeps a streak going, and practises the bones they got wrong.

Static site with no build step. It runs without accounts as it is; with a free Firebase project behind it, learners log in and their progress follows them to every device (see [Accounts](#accounts)). three.js is loaded from a CDN through an import map; the skeleton is one 2.4 MB `.glb` file.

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
| Spread out | For the crowded groups (the wrist, the ankle, the ear bones, the bones inside the nose): a **Spread out** button zooms in, pulls the group's bones apart, fades everything else and puts a short name tag on each ("Moon", "Pea", "Hook"). In a lesson the tags are hidden while a question is open and come back once it is answered. In Explore, tap a bone of the group first. Tapping only reaches the spread-out bones |
| My bone book | From the home screen: every bone name in the order of the map, with a picture of the bone on its own, the scientific name first, the everyday name, a one-line description, whether it is learned, tricky or still to come, and a **My memory story** box. Filter by learned, tricky or all; search names and stories. **Test myself** hides the names and stories so the learner names each bone from its shape, then taps **Show the name**. Tapping a picture shows the bone in 3D among its neighbours |
| Memory stories | Written in the bone book or while meeting a bone in a lesson ("Add a memory story"), and shown again after a question about that bone. Saved with the learner's progress, so they follow a logged-in learner to every device. When two devices each changed stories while out of touch, every story is kept, and for the same bone the later one wins |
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

Without accounts: in the browser's `localStorage` on that device, under the key `bone-atlas-progress-v1`. Nothing is sent anywhere. Progress does not follow a child to another device, and it is lost if the browser's site data is cleared.

With accounts: the same, plus a copy in the learner's account. See below.

## Accounts

Accounts are off until `js/firebase-config.js` is filled in. Once it is, the site opens on a login screen: a name and a password. A learner's streak, day, stars and tricky bones are then the same on every phone, tablet and computer they log in on.

| Part | What happens |
|---|---|
| Logging in | With the email address the account was made with, or with just a name if it was made at the made-up domain (see "Add a learner"). Neither is case-sensitive. The device stays logged in until someone logs out |
| First login on a device that already has progress | If the device's progress is further along than the account's, the learner is asked "Was that you?". **Yes** moves it into the account. **No** leaves it on the device and opens the account as it is |
| Saving | Every change is saved in the browser first, then sent to the account about a second later. The home screen says "Saved to your account", "Saving…" or "Not saved online yet" |
| No internet | The site keeps working from the browser's copy and sends the changes when the connection is back |
| Another device | The home screen fetches the account's copy each time it opens or the tab comes back into view |
| Same account changed on two devices that could not sync | The copy that is further along is kept: more days done, then more bone names, then more stars |
| Play without logging in | A link on the login screen. Progress then stays on that device |
| For grown-ups | Log out, and change the password. Changing it logs the account out on other devices |

### Set up Firebase (once, about 10 minutes)

1. Go to <https://console.firebase.google.com>, sign in with a Google account and **Create a new Firebase project**. Analytics can be left off. The left-hand menu used below appears once you are inside the project.
2. **Authentication → Get started → Sign-in method → Email/Password → Enable → Save.** Leave "Email link" off.
3. **Authentication → Settings → User actions**: untick **Enable create (sign-up)** and save, so that only you can make accounts.
4. **Realtime Database → Create database.** Pick a location near you (for Singapore, `asia-southeast1`) and **Start in locked mode**. This is Realtime Database, not Firestore Database: they are two different products.
5. In Realtime Database, open the **Rules** tab, replace everything with the rules below and **Publish**:

   ```json
   {
     "rules": {
       "progress": {
         "$uid": {
           ".read": "auth != null && auth.uid === $uid",
           ".write": "auth != null && auth.uid === $uid"
         }
       }
     }
   }
   ```

   They let each logged-in learner read and write their own progress and nothing else.
6. **Project settings (the gear) → General → Your apps → the `</>` web icon → Register app.** Copy `apiKey` and `databaseURL` from the code it shows into `js/firebase-config.js`. The database address is also shown at the top of the Realtime Database **Data** tab; it looks like `https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app`.

These values are not secrets: every Firebase web app sends them to the browser. The sign-in and the rules in step 5 are what protect the data.

### Add a learner

**Authentication → Users → Add user**, with a password of 6 characters or more. There are two ways to choose the email:

| You type as the email | They log in with | Notes |
|---|---|---|
| A real address, e.g. `emma.tan@gmail.com` | `emma.tan@gmail.com` | The console's "Reset password" email works. The password is for this site only; it has nothing to do with the password of the email account itself |
| A made-up one, e.g. `emma@bone-atlas.example.com` | `Emma` | Easier for a young child to type. No mail is ever sent to it, so a forgotten password cannot be reset by email |

Either kind of learner can change their own password under **For grown-ups → Change password**. If a made-up-address password is forgotten, delete the user and add them again; their progress starts over unless a device still holds a copy.

To see where everyone is, open **Realtime Database → Data → progress**. Each learner's record shows `name`, `lessonsDone`, `streak` and `updatedAt`.

### What is stored, and how safe it is

Per learner: the name they log in with and their progress record (days done, streak, stars, and per bone name how often it was answered right and wrong). No real email address, no date of birth, nothing else.

If every account has the same simple password, anyone who knows a learner's name can log in as them and see or change their progress. That is the only thing they can reach. Give each learner their own password once the class is settled.

## Layout

```
index.html
css/style.css
js/main.js       boot, shared state, screen switching
js/account.js    login screen, and keeping the browser's copy and the account in step
js/cloud.js      Firebase sign-in and database calls (no DOM)
js/firebase-config.js   the settings of your Firebase project
js/home.js       home screen and the 60-day map
js/lesson.js     a lesson session: meet a bone, questions, finish
js/play.js       free play: Explore and Quiz
js/spread.js     Spread out: pull a crowded group apart, with name tags
js/book.js       My bone book: pictures, names and memory stories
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

Unit tests (`npm test`, 26 tests): the Firebase client against a scripted server (request shapes, error messages, token renewal, password change); the roadmap covers each of the 206 bones exactly once in 60 days of 2; streak counting; freezes used, earned and capped; streak loss; the recap schedule; the tricky list; a 60-day simulated run giving 2, 4, then 5 parts a day; storage that is blocked or corrupt.

Browser tests in headless Chromium (software WebGL) against the real model, at 1280 × 800 and at 390 × 844 with touch, with the calendar day moved forward by the test:

- Day 1 with a wrong answer: the extra try at the end, the finish card, streak 1, the tricky list, no second lesson the same day.
- Tricky practice; day 2 with recap; a missed day using the freeze; two missed days ending the streak; five days in a row earning a freeze.
- The map: replaying a finished day, a locked day, quitting a lesson.
- Grown-ups: a preview saves nothing; reset clears progress.
- Body areas: the head lesson shows 29 bones and the foot lesson 28 (checked by count); ear, arm, hand, chest, back, hips and leg were checked by screenshot.
- Free play: Explore with everyday and real names, Find a bone, the quiz with pairs lit together.
- Accounts, against a stand-in for Firebase that behaves like its sign-in and Realtime Database web interfaces, with three browsers as three devices: wrong password; "Was that you?" answered yes and no; a second device showing the same days; a lesson on one device appearing on the other; changes made offline being sent later; two devices changed apart; password change logging the other device out; log out; play without logging in.

Against the real Firebase project (`bone-atlas-a4e29`), with one of its accounts: the database rules (own record readable, another learner's refused, no login refused); a wrong password; login; a record being created; a change on one device appearing on a second; staying logged in after a reload; log out. The test record was deleted afterwards. The browser's requests were relayed through `curl` on the build machine, so they carried the real services' answers but did not exercise the browser's own cross-site checks; those were checked separately by asking each service whether it accepts requests from the site's address, and all three do.

Not tested:

- Changing a password, and the "Was that you?" step, against the real Firebase project. Those ran only against the stand-in, to leave the real accounts untouched.
- Real children. Reading level, lesson length and whether tapping small bones is comfortable for a 7 year old are untried.
- The jsDelivr and Google Fonts links were not reachable from the build machine. three.js was served locally under the same URLs, and the page was tested with its fallback fonts.
- No real phone, tablet or GPU, and no browser other than Chromium.

## Deploy to GitHub Pages

All paths are relative, so the site works under `https://<you>.github.io/bone-atlas/`. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save.**

## Attribution and licence

3D model: [Z-Anatomy](https://www.z-anatomy.com/) (CC BY-SA 4.0), based on BodyParts3D, © The Database Center for Life Science, licensed under CC BY-SA 2.1 Japan.

`models/skeleton.glb` is a derivative of the Z-Anatomy model: bones extracted, transforms baked, materials replaced, meshes simplified and compressed. It and `data/bones.json` are published under the [Creative Commons Attribution-ShareAlike 4.0 International licence](https://creativecommons.org/licenses/by-sa/4.0/).

The free-play features follow the publicly visible behaviour of [Bone Atlas](https://samplesize1.com/tools/bone-atlas/) by SampleSize_1. None of that site's code or assets are used.
