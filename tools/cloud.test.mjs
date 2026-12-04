// tools/cloud.test.mjs — run with:  npm test
// The Firebase client against a scripted `fetch`: request shapes, error mapping, token renewal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloud, CloudError, usernameOf, emailFor, displayName } from '../js/cloud.js';
import * as P from '../js/progress.js';

const config = { apiKey: 'KEY', databaseURL: 'https://proj-default-rtdb.asia-southeast1.firebasedatabase.app/', userDomain: 'bone-atlas.example.com' };
const DB = 'https://proj-default-rtdb.asia-southeast1.firebasedatabase.app';
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
// answers: [ [test(url, options), response] ... ]; every call is recorded.
function scripted(answers) {
  const calls = [];
  const fetchFn = async (url, options = {}) => {
    calls.push({ url, options });
    const hit = answers.find(([match]) => match(url, options));
    if (!hit) throw new Error(`no scripted answer for ${options.method} ${url}`);
    return typeof hit[1] === 'function' ? hit[1](url, options) : hit[1];
  };
  return { fetchFn, calls };
}
const signedIn = (extra = {}) => ({ uid: 'u1', name: 'Emma', email: 'emma@bone-atlas.example.com', idToken: 'ID', refreshToken: 'RF', expiresAt: Date.now() + 3600000, ...extra });
const code = async (promise) => { try { await promise; return 'no error'; } catch (e) { assert.ok(e instanceof CloudError); return e.code; } };

test('names become sign-in emails', () => {
  assert.equal(usernameOf('  Emma '), 'emma');
  assert.equal(usernameOf('Emma Tan'), 'emma.tan');
  assert.equal(usernameOf('Zoë O\'Neil!'), 'zo.oneil');
  assert.equal(emailFor('EMMA', 'bone-atlas.example.com'), 'emma@bone-atlas.example.com');
});

test('an email address is used as it is', async () => {
  assert.equal(emailFor(' Emma.Tan@Gmail.com ', 'bone-atlas.example.com'), 'emma.tan@gmail.com');
  assert.equal(emailFor('emma@', 'bone-atlas.example.com'), '');
  assert.equal(displayName(' emma.tan@Gmail.com '), 'Emma.tan');
  assert.equal(displayName('  Emma   Tan '), 'Emma Tan');
  const { fetchFn, calls } = scripted([[(u) => u.includes(':signInWithPassword'), reply(200, { localId: 'u1', idToken: 'ID', refreshToken: 'RF', expiresIn: '3600' })]]);
  const s = await createCloud(config, fetchFn).signIn('Emma.Tan@Gmail.com', 'password');
  assert.equal(JSON.parse(calls[0].options.body).email, 'emma.tan@gmail.com');
  assert.deepEqual([s.email, s.name], ['emma.tan@gmail.com', 'Emma.Tan']);
});

test('signIn posts the email and password and returns a session', async () => {
  const { fetchFn, calls } = scripted([[(u) => u.includes(':signInWithPassword'), reply(200, { localId: 'u1', idToken: 'ID', refreshToken: 'RF', expiresIn: '3600' })]]);
  const s = await createCloud(config, fetchFn).signIn(' Emma ', 'password');
  assert.equal(calls[0].url, 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=KEY');
  assert.deepEqual(JSON.parse(calls[0].options.body), { email: 'emma@bone-atlas.example.com', password: 'password', returnSecureToken: true });
  assert.equal(s.uid, 'u1');
  assert.equal(s.name, 'Emma');
  assert.ok(s.expiresAt > Date.now() + 3500000);
});

test('sign-in problems are named', async () => {
  const cloud = (status, message) => createCloud(config, scripted([[() => true, reply(status, { error: { code: status, message } })]]).fetchFn);
  assert.equal(await code(cloud(400, 'INVALID_LOGIN_CREDENTIALS').signIn('emma', 'x')), 'wrong-login');
  assert.equal(await code(cloud(400, 'EMAIL_NOT_FOUND').signIn('emma', 'x')), 'wrong-login');
  assert.equal(await code(cloud(400, 'TOO_MANY_ATTEMPTS_TRY_LATER : Access disabled').signIn('emma', 'x')), 'too-many');
  assert.equal(await code(cloud(400, 'USER_DISABLED').signIn('emma', 'x')), 'disabled');
  assert.equal(await code(cloud(400, 'API key not valid. Please pass a valid API key.').signIn('emma', 'x')), 'setup');
  assert.equal(await code(cloud(400, 'PASSWORD_LOGIN_DISABLED').signIn('emma', 'x')), 'setup');
  assert.equal(await code(cloud(503, 'unavailable').signIn('emma', 'x')), 'offline');
  assert.equal(await code(createCloud(config, async () => { throw new TypeError('Failed to fetch'); }).signIn('emma', 'x')), 'offline');
  assert.equal(await code(createCloud(config, async () => { throw new Error('never called'); }).signIn('   ', 'x')), 'wrong-login');
});

test('load reads the stored progress; a learner with none gives null', async () => {
  const p = P.fresh();
  p.lessonsDone = 7;
  const { fetchFn, calls } = scripted([
    [(u) => u.includes('/progress/u1.json'), reply(200, { json: JSON.stringify(p), rev: 'r1', name: 'Emma' })],
    [(u) => u.includes('/progress/u2.json'), reply(200, null)],
  ]);
  const cloud = createCloud(config, fetchFn);
  const got = await cloud.load(signedIn());
  assert.equal(calls[0].url, `${DB}/progress/u1.json?auth=ID`);
  assert.equal(calls[0].options.headers, undefined);            // a plain request: no preflight
  assert.equal(P.parse(got.json).lessonsDone, 7);
  assert.equal(got.rev, 'r1');
  assert.equal(await cloud.load(signedIn({ uid: 'u2' })), null);
});

test('save writes the progress with a readable summary and a new rev each time', async () => {
  const { fetchFn, calls } = scripted([[(u, o) => o.method === 'PUT', (u, o) => reply(200, JSON.parse(o.body))]]);
  const p = P.fresh();
  p.lessonsDone = 3;
  p.streak = 2;
  const cloud = createCloud(config, fetchFn);
  const first = await cloud.save(signedIn(), p);
  const second = await cloud.save(signedIn(), p);
  const sent = JSON.parse(calls[0].options.body);
  assert.equal(calls[0].url, `${DB}/progress/u1.json?auth=ID`);
  assert.equal(calls[0].options.headers, undefined);
  assert.deepEqual(JSON.parse(sent.json), p);
  assert.deepEqual([sent.name, sent.lessonsDone, sent.streak, sent.rev], ['Emma', 3, 2, first.rev]);
  assert.notEqual(first.rev, second.rev);
});

test('an expiring token is renewed before use, and a rejected one is renewed once', async () => {
  const renew = [(u) => u.startsWith('https://securetoken.googleapis.com/v1/token?key=KEY'), reply(200, { id_token: 'ID2', refresh_token: 'RF2', expires_in: '3600' })];
  let a = scripted([renew, [(u) => u.includes('/progress/'), reply(200, { json: '', rev: 'r' })]]);
  const old = signedIn({ expiresAt: Date.now() + 1000 });
  await createCloud(config, a.fetchFn).load(old);
  assert.equal(a.calls[0].options.body, 'grant_type=refresh_token&refresh_token=RF');
  assert.ok(a.calls[1].url.endsWith('?auth=ID2'));
  assert.equal(old.refreshToken, 'RF2');

  let n = 0;
  a = scripted([renew, [(u) => u.includes('/progress/'), () => (n++ === 0 ? reply(401, { error: 'Auth token is expired' }) : reply(200, { json: '', rev: 'r' }))]]);
  await createCloud(config, a.fetchFn).load(signedIn());
  assert.deepEqual(a.calls.map((c) => new URL(c.url).hostname.split('.').slice(-2).join('.')), ['firebasedatabase.app', 'googleapis.com', 'firebasedatabase.app']);
});

test('a session that cannot be renewed is signed out; rules that refuse are "denied"; a wrong address is "setup"', async () => {
  const dead = scripted([[(u) => u.includes('securetoken'), reply(400, { error: { code: 400, message: 'TOKEN_EXPIRED' } })]]);
  assert.equal(await code(createCloud(config, dead.fetchFn).load(signedIn({ expiresAt: 0 }))), 'signed-out');
  const renew = [(u) => u.includes('securetoken'), reply(200, { id_token: 'ID2', refresh_token: 'RF2', expires_in: '3600' })];
  const rules = scripted([renew, [() => true, reply(401, { error: 'Permission denied' })]]);
  assert.equal(await code(createCloud(config, rules.fetchFn).save(signedIn(), P.fresh())), 'denied');
  const expired = scripted([renew, [() => true, reply(401, { error: 'Auth token is expired' })]]);
  assert.equal(await code(createCloud(config, expired.fetchFn).load(signedIn())), 'signed-out');
  const wrong = scripted([[() => true, reply(404, { error: '404 Not Found' })]]);
  assert.equal(await code(createCloud(config, wrong.fetchFn).load(signedIn())), 'setup');
});

test('changePassword checks the current password first and refuses short ones', async () => {
  const { fetchFn, calls } = scripted([
    [(u) => u.includes(':signInWithPassword'), (u, o) => (JSON.parse(o.body).password === 'password' ? reply(200, { localId: 'u1', idToken: 'FRESH', refreshToken: 'RF', expiresIn: '3600' }) : reply(400, { error: { message: 'INVALID_LOGIN_CREDENTIALS' } }))],
    [(u) => u.includes(':update'), reply(200, { idToken: 'ID3', refreshToken: 'RF3', expiresIn: '3600' })],
  ]);
  const cloud = createCloud(config, fetchFn);
  assert.equal(await code(cloud.changePassword(signedIn(), 'password', '123')), 'weak-password');
  assert.equal(calls.length, 0);
  assert.equal(await code(cloud.changePassword(signedIn(), 'nope', 'bones123')), 'wrong-login');
  const s = signedIn();
  await cloud.changePassword(s, 'password', 'bones123');
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), { idToken: 'FRESH', password: 'bones123', returnSecureToken: true });
  assert.equal(s.refreshToken, 'RF3');
});

test('which copy is further along', () => {
  const a = P.fresh();
  const b = P.fresh();
  assert.equal(P.compare(a, b), 0);
  assert.equal(P.hasProgress(a), false);
  a.lessonsDone = 6;
  b.lessonsDone = 7;
  assert.ok(P.compare(a, b) < 0 && P.compare(b, a) > 0);
  a.lessonsDone = 7;
  a.stars = 3;
  assert.ok(P.compare(a, b) > 0);
  assert.ok(P.hasProgress(a));
  assert.equal(P.parse('{broken'), null);
  assert.equal(P.parse(JSON.stringify(a)).lessonsDone, 7);
});
