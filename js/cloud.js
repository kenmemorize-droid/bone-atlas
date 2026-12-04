// js/cloud.js
// Talks to Firebase over its plain web (REST) interface: sign in with a name and password, and
// read and write one record per learner in the Realtime Database. No DOM, no storage, and `fetch` is passed in, so it
// can be tested in Node.
//
// A session is { uid, name, email, idToken, refreshToken, expiresAt }.
// Each learner's progress is the record  progress/<uid>  in the Realtime Database:
//   json         the progress record, as text
//   rev          a new random id at every save, so a device can tell whether the record changed
//   name         the name they log in with
//   lessonsDone, streak, updatedAt   a summary, so a teacher can read the records in the console

// What went wrong, in terms the screens can explain to a child or a teacher.
//   offline       no connection, or the service did not answer
//   wrong-login   name and password do not match an account
//   too-many      too many wrong tries; wait a little
//   disabled      the account was switched off
//   signed-out    the saved session is no longer valid (the password changed, say)
//   weak-password a new password is too short
//   setup         the Firebase project is not set up as the README describes
//   denied        the database rules refused: also a setup problem
export class CloudError extends Error {
  constructor(code, detail = '') {
    super(detail ? `${code}: ${detail}` : code);
    this.code = code;
    this.detail = detail;
  }
}

// "Emma Tan " -> "emma.tan". Only letters, digits, dot, dash and underscore survive.
export const usernameOf = (name) =>
  String(name).trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '').replace(/^\.+|\.+$/g, '');
// What someone types to log in is either an email address, used as it is, or a name, which
// becomes an address at the made-up domain: "Emma" -> emma@bone-atlas.example.com.
export const emailFor = (typed, domain) => {
  const text = String(typed).trim().toLowerCase();
  if (text.includes('@')) return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text) ? text : '';
  return usernameOf(text) ? `${usernameOf(text)}@${domain}` : '';
};
// What to call them on screen: the name as typed, or the part of the email before the @.
export const displayName = (typed) => {
  const text = String(typed).trim().replace(/\s+/g, ' ');
  const name = (text.includes('@') ? text.slice(0, text.indexOf('@')) : text).slice(0, 40);
  return name.charAt(0).toUpperCase() + name.slice(1);
};

const signInErrors = [
  [/^(INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD|INVALID_EMAIL|MISSING_PASSWORD)/, 'wrong-login'],
  [/^TOO_MANY_ATTEMPTS_TRY_LATER/, 'too-many'],
  [/^USER_DISABLED/, 'disabled'],
  [/^(WEAK_PASSWORD)/, 'weak-password'],
  [/^(TOKEN_EXPIRED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_ID_TOKEN|CREDENTIAL_TOO_OLD_LOGIN_AGAIN|MISSING_REFRESH_TOKEN)/, 'signed-out'],
];

export function createCloud(config, fetchFn = (...args) => fetch(...args)) {
  const key = encodeURIComponent(config.apiKey);
  const accounts = (method) => `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${key}`;
  const tokenUrl = `https://securetoken.googleapis.com/v1/token?key=${key}`;
  const base = String(config.databaseURL ?? '').replace(/\/+$/, '');
  const recordUrl = (uid, idToken) => `${base}/progress/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(idToken)}`;

  async function call(url, options) {
    let res;
    try {
      res = await fetchFn(url, options);
    } catch (err) {
      throw new CloudError('offline', String(err?.message ?? err));
    }
    let body = null;
    try { body = await res.json(); } catch { /* an empty or non-JSON answer */ }
    return { ok: res.ok, status: res.status, body };
  }

  function fail({ status, body }) {
    // Sign-in answers { error: { message } }; the database answers { error: "..." }.
    const message = body?.error?.message ?? (typeof body?.error === 'string' ? body.error : `HTTP ${status}`);
    for (const [pattern, code] of signInErrors) if (pattern.test(message)) return new CloudError(code, message);
    if (status >= 500 || status === 429) return new CloudError('offline', message);
    if (status === 403 || /permission denied/i.test(message)) return new CloudError('denied', message);
    if (status === 401) return new CloudError('signed-out', message);
    if (status === 404) return new CloudError('setup', `${message} (is databaseURL right?)`);
    return new CloudError('setup', message);
  }

  const post = (url, data) => call(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });

  async function signIn(name, password) {
    const email = emailFor(name, config.userDomain);
    if (!email || !password) throw new CloudError('wrong-login', 'empty or malformed name, or no password');
    const res = await post(accounts('signInWithPassword'), { email, password, returnSecureToken: true });
    if (!res.ok) throw fail(res);
    return {
      uid: res.body.localId,
      name: displayName(name),
      email,
      idToken: res.body.idToken,
      refreshToken: res.body.refreshToken,
      expiresAt: Date.now() + Number(res.body.expiresIn) * 1000,
    };
  }

  // A sign-in token lasts an hour. Get a new one when it is about to run out.
  async function token(session, force = false) {
    if (!force && session.idToken && session.expiresAt - Date.now() > 120000) return session.idToken;
    const res = await call(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}`,
    });
    if (!res.ok) throw fail(res);
    session.idToken = res.body.id_token;
    session.refreshToken = res.body.refresh_token;
    session.expiresAt = Date.now() + Number(res.body.expires_in) * 1000;
    return session.idToken;
  }

  // One request to the learner's record. The database answers 401 both for a token that has
  // run out and for a refusal by the rules, so the token is renewed once and the request tried
  // again; what is still refused after that is the rules.
  async function record(session, options) {
    for (let attempt = 0; ; attempt++) {
      const idToken = await token(session, attempt > 0);
      const res = await call(recordUrl(session.uid, idToken), options);
      if (res.status === 401 && attempt === 0) continue;
      return res;
    }
  }

  // The stored progress, or null when this learner has none yet.
  async function load(session) {
    const res = await record(session, { method: 'GET' });
    if (!res.ok) throw fail(res);
    if (!res.body) return null;
    return { json: res.body.json ?? '', rev: res.body.rev ?? '' };
  }

  // No Content-Type header on purpose: the browser then sends the request straight away,
  // without first asking the database for permission to send one.
  async function save(session, progress) {
    const rev = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const res = await record(session, {
      method: 'PUT',
      body: JSON.stringify({
        json: JSON.stringify(progress),
        rev,
        name: session.name,
        lessonsDone: progress.lessonsDone,
        streak: progress.streak,
        updatedAt: Date.now(),
      }),
    });
    if (!res.ok) throw fail(res);
    return { rev };
  }

  // Checks the current password by signing in again, then sets the new one. Other devices that
  // were logged in to this account have to log in again afterwards.
  async function changePassword(session, currentPassword, newPassword) {
    if (String(newPassword).length < 6) throw new CloudError('weak-password', 'shorter than 6 characters');
    const again = await signIn(session.email, currentPassword);
    const res = await post(accounts('update'), { idToken: again.idToken, password: newPassword, returnSecureToken: true });
    if (!res.ok) throw fail(res);
    session.idToken = res.body.idToken ?? again.idToken;
    session.refreshToken = res.body.refreshToken ?? again.refreshToken;
    session.expiresAt = Date.now() + Number(res.body.expiresIn ?? 3600) * 1000;
  }

  return { signIn, token, load, save, changePassword };
}
