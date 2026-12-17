// Invite-only sign-in for LET Subject Lottery.
// Accounts are created by the administrator in Firebase Console; this page has no public sign-up.

(function () {
  const loginView = document.getElementById('loginView');
  const appShell = document.getElementById('appShell');
  const form = document.getElementById('loginForm');
  const emailInput = document.getElementById('loginEmail');
  const passwordInput = document.getElementById('loginPassword');
  const loginButton = document.getElementById('loginBtn');
  const resetButton = document.getElementById('forgotPasswordBtn');
  const message = document.getElementById('authMessage');
  const signedInEmail = document.getElementById('signedInEmail');
  const signOutButton = document.getElementById('signOutBtn');

  function showMessage(text, state) {
    message.textContent = text;
    message.dataset.state = state || '';
  }

  function friendlyError(error) {
    const code = error && error.code;
    if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
    if (code === 'auth/user-disabled') return 'This account has been disabled. Please contact the administrator.';
    if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a while and try again.';
    if (code === 'auth/network-request-failed') return 'Network error. Check your internet connection and try again.';
    return 'We could not complete that request. Check your details or contact the administrator.';
  }

  if (!window.letLotteryFirebase || !window.letLotteryFirebase.auth) {
    showMessage('Sign-in is temporarily unavailable because Firebase did not initialize. Please refresh the page.', 'error');
    loginButton.disabled = true;
    resetButton.disabled = true;
    return;
  }

  const auth = window.letLotteryFirebase.auth;

  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(() => {
    auth.onAuthStateChanged(user => {
      const signedIn = !!user;
      loginView.classList.toggle('hidden', signedIn);
      appShell.classList.toggle('hidden', !signedIn);
      if (signedIn) {
        signedInEmail.textContent = user.email || 'Signed in';
        signedInEmail.title = user.email || '';
      } else {
        signedInEmail.textContent = '';
        passwordInput.value = '';
        showMessage('Sign in with your invited account to continue.', '');
      }
    }, error => {
      console.error('[LET Subject Lottery] Authentication state error:', error);
      showMessage('Could not verify your sign-in session. Please refresh the page.', 'error');
    });
  }).catch(error => {
    console.error('[LET Subject Lottery] Could not set sign-in persistence:', error);
    showMessage('Could not start secure sign-in. Please refresh the page.', 'error');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) return;
    loginButton.disabled = true;
    loginButton.textContent = 'SIGNING IN…';
    showMessage('Verifying your account…', '');
    try {
      await auth.signInWithEmailAndPassword(email, password);
      showMessage('Sign-in successful. Opening your review hub…', 'success');
    } catch (error) {
      console.warn('[LET Subject Lottery] Sign-in was not completed:', error.code || error.message);
      showMessage(friendlyError(error), 'error');
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = 'SIGN IN →';
    }
  });

  resetButton.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    if (!email) {
      showMessage('Enter your account email above, then choose Forgot your password again.', 'error');
      emailInput.focus();
      return;
    }
    resetButton.disabled = true;
    showMessage('Sending password-reset email…', '');
    try {
      await auth.sendPasswordResetEmail(email);
      showMessage('If an account exists for that email, a password-reset message has been sent. Check your inbox and spam folder.', 'success');
    } catch (error) {
      console.warn('[LET Subject Lottery] Password reset was not completed:', error.code || error.message);
      showMessage(friendlyError(error), 'error');
    } finally {
      resetButton.disabled = false;
    }
  });

  signOutButton.addEventListener('click', async () => {
    signOutButton.disabled = true;
    try {
      await auth.signOut();
    } catch (error) {
      console.error('[LET Subject Lottery] Sign-out failed:', error);
      alert('Could not sign out. Please try again.');
    } finally {
      signOutButton.disabled = false;
    }
  });
})();
