// Firebase client setup for the LET Subject Lottery website.
// Browser configuration is public; Firestore Security Rules protect the data.

(function () {
  const status = document.getElementById('firebaseStatus');

  function setStatus(message, state) {
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state;
    status.setAttribute('aria-label', 'Firebase connection status: ' + message);
  }

  try {
    if (!window.firebase) throw new Error('Firebase SDK did not load. Check your internet connection.');

    const firebaseConfig = {
      apiKey: "AIzaSyCU9tEaFI3ZXEXRhwVPe2IyecYrEZYX-pI",
      authDomain: "let-subject-lottery.firebaseapp.com",
      projectId: "let-subject-lottery",
      storageBucket: "let-subject-lottery.firebasestorage.app",
      messagingSenderId: "182403448073",
      appId: "1:182403448073:web:c29d5f24bef1bd16b127d8"
    };

    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();

    window.letLotteryFirebase = { app, auth, db };
    setStatus('Firebase services ready', 'ready');
    console.info('[LET Subject Lottery] Firebase initialized successfully.');
  } catch (error) {
    console.error('[LET Subject Lottery] Firebase initialization failed:', error);
    setStatus('Firebase unavailable', 'error');
  }
})();
