// Runs only inside the Worker-protected app shell.
// Keeps the short-lived HttpOnly Worker session aligned with Firebase token refreshes.
(function () {
  const fb = window.letLotteryFirebase;
  const signOutButton = document.getElementById("signOutBtn");
  const status = document.getElementById("firebaseStatus");
  if (!fb || !fb.auth) {
    if (status) { status.textContent = "Sign-in services unavailable"; status.dataset.state = "error"; }
    return;
  }

  let refreshInProgress = Promise.resolve();
  async function syncWorkerSession(user) {
    if (!user) return;
    refreshInProgress = refreshInProgress.then(async () => {
      const idToken = await user.getIdToken();
      const response = await fetch("/__auth/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken })
      });
      if (!response.ok) throw new Error("Secure website session refresh failed.");
    });
    return refreshInProgress;
  }

  fb.auth.onIdTokenChanged(async user => {
    if (!user) {
      await fetch("/__auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
      location.replace("/");
      return;
    }
    try {
      await syncWorkerSession(user);
      if (status) { status.textContent = "Secure session active"; status.dataset.state = "ready"; }
    } catch (error) {
      console.error("[LET Subject Lottery] Worker session refresh failed:", error);
      if (status) { status.textContent = "Secure session refresh failed"; status.dataset.state = "error"; }
      await fb.auth.signOut();
    }
  });

  if (signOutButton) {
    signOutButton.addEventListener("click", async () => {
      signOutButton.disabled = true;
      try {
        await fetch("/__auth/logout", { method: "POST", credentials: "same-origin" });
        await fb.auth.signOut();
      } catch (error) {
        console.error("[LET Subject Lottery] Sign-out failed:", error);
        alert("Could not sign out. Please try again.");
        signOutButton.disabled = false;
      }
    });
  }
})();
