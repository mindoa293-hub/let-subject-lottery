// Firebase client setup for the LET Subject Lottery staging website.
// This staging configuration points only to the separate staging Firebase project.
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
      apiKey: "AIzaSyBDgEqhyxfbLE-Yc5aflYo8gO_QMhBtGvg",
      authDomain: "let-subject-lottery-staging.firebaseapp.com",
      projectId: "let-subject-lottery-staging",
      storageBucket: "let-subject-lottery-staging.firebasestorage.app",
      messagingSenderId: "848876125014",
      appId: "1:848876125014:web:07e94d82deeeef0e2b34f7",
      measurementId: "G-34ZNDXDMT9"
    };

    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    // The public sign-in page loads Auth only. The protected app also loads
    // the Firestore SDK, so create the database client only when that SDK exists.
    const db = typeof firebase.firestore === 'function' ? firebase.firestore() : null;

    window.letLotteryFirebase = { app, auth, db };
    setStatus(db ? 'Staging Firebase services ready' : 'Staging Firebase sign-in ready', 'ready');
    console.info('[LET Subject Lottery] Staging Firebase initialized successfully.');
  } catch (error) {
    console.error('[LET Subject Lottery] Firebase initialization failed:', error);
    setStatus('Firebase unavailable', 'error');
  }
})();
