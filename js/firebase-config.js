// js/firebase-config.js
// Settings of the Firebase project that holds the accounts and each learner's progress.
// While apiKey is empty the site runs without accounts: progress stays on each device.
//
// These values are not secrets. Every Firebase web app ships them to the browser; what
// protects the data is the sign-in and the database rules (see README, "Accounts").
export default {
  apiKey: 'AIzaSyC8JrZ8PTYig4VbNqzWvuJNsIeX36Cu-4c',
  // The address of the project's Realtime Database, shown at the top of its Data tab, e.g.
  // https://my-project-default-rtdb.asia-southeast1.firebasedatabase.app
  databaseURL: 'https://bone-atlas-a4e29-default-rtdb.asia-southeast1.firebasedatabase.app',
  // Someone who logs in with an email address uses that address. Someone who logs in with just
  // a name gets an address at this made-up domain: "Emma" becomes emma@bone-atlas.example.com.
  // No mail is ever sent to it.
  userDomain: 'bone-atlas.example.com',
};
