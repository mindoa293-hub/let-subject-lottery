// Account-scoped Firestore profile, active challenge, and score history.
// No administrator role or privileged credential is stored in this browser code.
(function () {
  const fb = window.letLotteryFirebase;
  if (!fb || !fb.auth || !fb.db) return;

  const auth = fb.auth;
  const db = fb.db;
  const serverTimestamp = firebase.firestore.FieldValue.serverTimestamp;
  let currentUser = null;
  let writeQueue = Promise.resolve();

  function queueWrite(operation) {
    const result = writeQueue.then(operation);
    writeQueue = result.catch(() => {});
    return result;
  }
  let readyResolve;
  const ready = new Promise(resolve => { readyResolve = resolve; });
  let statusElement = null;

  function setStatus(message, state) {
    if (!statusElement) statusElement = document.getElementById('cloudSyncStatus');
    if (!statusElement) return;
    statusElement.textContent = message;
    statusElement.dataset.state = state || '';
  }

  async function ensureProfile(user) {
    const ref = db.collection('users').doc(user.uid);
    const snap = await ref.get();
    const profile = {
      email: user.email || '',
      displayName: user.displayName || '',
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (!snap.exists) profile.createdAt = serverTimestamp();
    await ref.set(profile, { merge: true });
  }

  auth.onAuthStateChanged(async user => {
    currentUser = user || null;
    readyResolve(currentUser);
    if (user) {
      setStatus('Preparing private account…', '');
      try {
        await ensureProfile(user);
        setStatus('Cloud account ready', 'ready');
      } catch (error) {
        console.error('[LET Subject Lottery] Profile setup failed:', error);
        setStatus('Cloud account unavailable', 'error');
      }
    } else {
      setStatus('Sign in to sync progress', '');
    }
    window.dispatchEvent(new CustomEvent('letlottery-auth-changed', {
      detail: { user: currentUser }
    }));
  });

  function userRef() {
    if (!currentUser) throw new Error('No signed-in learner account.');
    return db.collection('users').doc(currentUser.uid);
  }

  async function loadAccountData() {
    await ready;
    if (!currentUser) return { activeAttempt: null, history: [] };
    const root = userRef();
    const [activeSnap, historySnap] = await Promise.all([
      root.collection('progress').doc('active').get(),
      root.collection('history').get()
    ]);
    const activeAttempt = activeSnap.exists ? (activeSnap.data().attempt || null) : null;
    const history = historySnap.docs.map(doc => doc.data()).sort((a, b) =>
      String(b.completedAt || b.date || '').localeCompare(String(a.completedAt || a.date || ''))
    );
    return { activeAttempt, history };
  }

  async function saveActiveAttempt(attempt) {
    await ready;
    if (!currentUser || !attempt) return;
    await queueWrite(() => userRef().collection('progress').doc('active').set({
      attempt: attempt,
      subjectId: attempt.subjectId,
      questionIndex: attempt.index,
      status: attempt.status || 'in-progress',
      updatedAt: serverTimestamp()
    }, { merge: true }));
    setStatus('Progress synced', 'ready');
  }

  async function completeAttempt(record) {
    await ready;
    if (!currentUser || !record) return;
    const root = userRef();
    const id = record.attemptId || ('attempt_' + Date.now());
    await queueWrite(async () => {
      await root.collection('history').doc(id).set({
        ...record,
        completedAt: serverTimestamp()
      }, { merge: true });
      await root.collection('progress').doc('active').delete();
    });
    setStatus('Score saved to your account', 'ready');
  }

  window.letLotteryCloud = {
    ready,
    loadAccountData,
    saveActiveAttempt,
    completeAttempt,
    setStatus,
    getUser: () => currentUser
  };
})();