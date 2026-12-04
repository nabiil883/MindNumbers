import { createRoot } from "react-dom/client";
import { useState } from "react";
import {FamilyGuest} from "../components/FamilyRoom";
import Studio from "../app/Studio";
import { accountFetch, useHostedIdentity as setHostedIdentity } from "../lib/request-account";
import type { Viewer } from "../lib/identity";

type User = { jwt(): Promise<string>; user_metadata?: { full_name?: string } };
type Widget = {
  currentUser(): User | null;
  open(view: "login" | "signup"): void;
  close(): void;
  logout(): Promise<void>;
  on(event: "login", callback: (user: User) => void): void;
  on(event: "logout" | "error", callback: () => void): void;
};
declare global { interface Window { netlifyIdentity?: Widget } }

const root = createRoot(document.getElementById("root")!);
const loginPage = location.pathname.replace(/\/$/, "") === "/login";
const query = new URLSearchParams(location.search);
const arena = query.get("next") === "arena";
const requestedRace = query.get("race") ?? "";
const race = arena && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestedRace) ? requestedRace : "";
const home = race ? "/#arena/race/" + race : arena ? "/#arena" : "/";
const loginPath = arena ? "/login?next=arena" + (race ? "&race=" + race : "") : "/login";
const fragment = new URLSearchParams(location.hash.replace(/^#\/?/, ""));
const providerError = fragment.get("error") || query.get("error");
const callback = ["access_token", "recovery_token", "invite_token", "confirmation_token", "email_change_token"]
  .some(key => fragment.has(key));
const googleUrl = new URL("/.netlify/identity/authorize", location.origin);
googleUrl.searchParams.set("provider", "google");
googleUrl.searchParams.set("redirect_to", new URL(loginPath, location.origin).href);

type AccountProps = { widget?: Widget; viewer?: Viewer; google?: boolean; error?: string };

function Account({ widget, viewer, google, error }: AccountProps) {
  const [message, setMessage] = useState("");
  return <main className="welcome-screen"><div className="welcome-brand">
    <img src="/favicon.svg" width="38" height="38" alt="" />NumberSense
  </div><div className="welcome-layout"><section className="welcome-story"><h1>Mental maths<br/>with friends</h1>
    <p>Save your practice, compare strategies and challenge a friend to the same eight questions.</p>
    <div className="welcome-equation"><span>97 × 103</span><small>100² − 3²</small></div>
  </section><section className="panel welcome-form">
    <h2>{viewer ? "Your account" : "Your NumberSense account"}</h2>
    {error && <p role="alert">{error}</p>}
    {viewer ? <>
      <p>Signed in as {viewer.name}</p>
      <a className="btn blue" href={home}>Open my practice</a>
      <button className="btn light" onClick={() => widget?.logout().catch(() => setMessage("Could not sign out. Try again."))}>Sign out</button>
    </> : <>
      {google && <a className="btn blue" href={googleUrl.href}>Continue with Google</a>}
      {widget && <>
        <button className="btn light" onClick={() => widget.open("login")}>Sign in with email</button>
        <button className="btn light" onClick={() => widget.open("signup")}>Create an account</button>
      </>}
      <a className="btn light" href={home}>Practise as a guest</a>
      {google && <p>If Google won’t open inside another app, open this page in Chrome or Safari.</p>}
    </>}
    {message && <p role="status">{message}</p>}
  </section></div></main>;
}

function connect(widget: Widget, google: boolean) {
  setHostedIdentity(async () => widget.currentUser()?.jwt());
  const notice = providerError === "access_denied"
    ? "Sign-in was cancelled or declined. Try again or sign in with email."
    : providerError ? "Sign-in could not finish. Please try again or use email." : undefined;
  let revision = 0;

  async function showLearner(user: User, justSignedIn: boolean) {
    const attempt = ++revision;
    try {
      const result = await accountFetch("/api/account");
      if (!result.ok) throw Error();
      const { scope } = await result.json() as { scope?: string };
      if (typeof scope !== "string" || !/^[a-f0-9]{64}$/.test(scope)) throw Error();
      if (attempt !== revision) return;
      const viewer = { scope, name: user.user_metadata?.full_name?.trim().split(/\s+/)[0] || "Learner" };
      localStorage.setItem("numbersense.auth", "1");
      if (justSignedIn) history.replaceState(null, "", home);
      if (!justSignedIn && (loginPage || providerError)) root.render(<Account widget={widget} viewer={viewer} error={notice} />);
      else root.render(<Studio user={viewer} />);
    } catch {
      if (attempt !== revision) return;
      root.render(<main className="panel content narrow">
        <h1>We couldn’t open your account</h1>
        <p>Check your connection and try again, or sign out to choose another account.</p>
        <button className="btn blue" onClick={() => showLearner(user, justSignedIn)}>Try again</button>
        <button className="btn light" onClick={() => widget.logout()}>Sign out</button>
      </main>);
    }
  }

  // The hosted script initialises itself. A second init can miss the restored
  // learner and send them back to guest practice after a successful redirect.
  widget.on("logout", () => {
    revision++;
    localStorage.removeItem("numbersense.auth");
    location.replace("/");
  });
  widget.on("login", user => {
    widget.close();
    void showLearner(user, true);
  });
  if (callback) {
    // The widget handles confirmation, recovery and Google returns asynchronously.
    widget.on("error", () => {
      root.render(<Account widget={widget} google={google} error="This sign-in link could not be completed. Try signing in again." />);
    });
    root.render(<Account widget={widget} google={google} />);
    return;
  }
  const user = widget.currentUser();
  if (user) {
    void showLearner(user, false);
  } else {
    localStorage.removeItem("numbersense.auth");
    if (loginPage || providerError) root.render(<Account widget={widget} google={google} error={notice} />);
    else root.render(<Studio user={null} />);
  }
}

async function initialise() {
  if (providerError) history.replaceState(null, "", loginPath);
  if (!loginPage && !callback && !providerError && !localStorage.getItem("numbersense.auth")) {
    root.render(<Studio user={null} />);
    return;
  }
  root.render(<main className="shell" aria-busy="true"><h1>Opening your studio…</h1></main>);
  const unavailable = () => root.render(<Account error="Account sign-in is unavailable. Reload to try again or practise as a guest." />);
  try {
    const result = await fetch("/.netlify/identity/settings");
    if (!result.ok) throw Error();
    const { external } = await result.json() as { external?: { google?: boolean } };
    if (!external) throw Error();
    const script = document.createElement("script");
    script.src = "https://identity.netlify.com/v1/netlify-identity-widget.js";
    script.onerror = unavailable;
    script.onload = () => {
      if (window.netlifyIdentity) connect(window.netlifyIdentity, external.google === true);
      else unavailable();
    };
    document.head.appendChild(script);
  } catch {
    unavailable();
  }
}
const guestRoom=()=>/^#arena\/family\/([a-f0-9-]{36})\/guest$/i.exec(location.hash)?.[1];
const room=guestRoom();
window.addEventListener("hashchange",()=>{if(guestRoom()!==room)location.reload()});
if(room)root.render(<FamilyGuest id={room}/>);
else void initialise();
