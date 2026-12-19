// Public sign-in page. Firebase authenticates the invited learner;
// the Worker verifies the ID token and stores it in an HttpOnly cookie.
(function () {
  const form = document.getElementById("loginForm");
  const email = document.getElementById("loginEmail");
  const password = document.getElementById("loginPassword");
  const button = document.getElementById("loginBtn");
  const reset = document.getElementById("forgotPasswordBtn");
  const message = document.getElementById("authMessage");

  function show(text, state) {
    message.textContent = text;
    message.dataset.state = state || "";
  }

  function friendly(error) {
    const code = error && error.code;
    if (code === "auth/invalid-email") return "Please enter a valid email address.";
    if (code === "auth/user-disabled") return "This account has been disabled. Please contact the administrator.";
    if (code === "auth/too-many-requests") return "Too many attempts. Please wait a while and try again.";
    if (code === "auth/network-request-failed") return "Network error. Check your internet connection and try again.";
    return "We could not complete that request. Check your details or contact the administrator.";
  }

  if (!window.letLotteryFirebase || !window.letLotteryFirebase.auth) {
    show("Sign-in is temporarily unavailable. Please refresh the page.", "error");
    button.disabled = true;
    reset.disabled = true;
    return;
  }

  const auth = window.letLotteryFirebase.auth;

  async function establishWorkerSession(user) {
    const idToken = await user.getIdToken(true);
    const response = await fetch("/__auth/session", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken })
    });
    if (!response.ok) throw new Error("The secure website session could not be created.");
    location.replace("/app");
  }

  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(() => {
    auth.onAuthStateChanged(async user => {
      if (!user) return;
      try {
        show("Verifying secure website access…", "");
        await establishWorkerSession(user);
      } catch (error) {
        console.error("[LET Subject Lottery] Secure session setup failed:", error);
        show("Your account signed in, but secure access could not be established. Please try again.", "error");
      }
    });
  }).catch(error => {
    console.error("[LET Subject Lottery] Firebase sign-in setup failed:", error);
    show("Could not start secure sign-in. Please refresh the page.", "error");
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const address = email.value.trim();
    if (!address || !password.value) return;
    button.disabled = true;
    button.textContent = "SIGNING IN…";
    show("Verifying your invited account…", "");
    try {
      await auth.signInWithEmailAndPassword(address, password.value);
    } catch (error) {
      console.warn("[LET Subject Lottery] Sign-in failed:", error.code || error.message);
      show(friendly(error), "error");
    } finally {
      button.disabled = false;
      button.textContent = "SIGN IN →";
    }
  });

  reset.addEventListener("click", async () => {
    const address = email.value.trim();
    if (!address) {
      show("Enter your account email above, then choose Forgot your password again.", "error");
      email.focus();
      return;
    }
    reset.disabled = true;
    show("Sending password-reset email…", "");
    try {
      await auth.sendPasswordResetEmail(address);
      show("If an account exists for that email, a password-reset message has been sent. Check your inbox and spam folder.", "success");
    } catch (error) {
      show(friendly(error), "error");
    } finally {
      reset.disabled = false;
    }
  });
})();
