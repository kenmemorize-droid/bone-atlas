// js/firebase-config.js
// Settings of the Firebase project that holds the accounts and each learner's progress.
// While apiKey is empty the site runs without accounts: progress stays on each device.
//
// These values are not secrets. Every Firebase web app ships them to the browser; what
// protects the data is the sign-in and the database rules (see README, "Accounts").
export default {
  apiKey: '',
  // The address of the project's Realtime Database, shown at the top of its Data tab, e.g.
  // https://my-project-default-rtdb.asia-southeast1.firebasedatabase.app
  databaseURL: '',
  // Learners log in with a name, not an email address. Firebase needs an email, so the name is
  // turned into one at this made-up domain: "Emma" becomes emma@bone-atlas.example.com.
  // No mail is ever sent to it.
  userDomain: 'bone-atlas.example.com',
};
