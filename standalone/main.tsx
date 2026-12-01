import { createRoot } from "react-dom/client";
import { useState } from "react";
import Studio from "../app/Studio";
import { accountFetch, useHostedIdentity } from "../lib/request-account";
import type { Viewer } from "../lib/identity";

type User = { jwt(): Promise<string>; user_metadata?: { full_name?: string } };
type Widget = {
  currentUser(): User | null; init(): void; open(view: "login" | "signup"): void;
  logout(): Promise<void>; on(event: string, callback: (user: User | null) => void): void;
};
declare global { interface Window { netlifyIdentity?: Widget } }
const root = createRoot(document.getElementById("root")!);
const loginPage = location.pathname.replace(/\/$/, "") === "/login";
const home = new URLSearchParams(location.search).get("next") === "arena" ? "/#arena" : "/";
const callback = /(?:access_token|recovery_token|invite_token|confirmation_token)=/.test(location.hash);
function Account({ widget, viewer, error }: { widget?: Widget; viewer?: Viewer | null; error?: string }) {
  const [message, setMessage] = useState("");
  return <main className="welcome-screen"><div className="welcome-brand">
    <img src="/favicon.svg" width="38" height="38" alt="" />NumberSense
  </div><div className="welcome-layout"><section className="welcome-story"><h1>Mental maths<br/>with friends</h1>
    <p>Save your practice, compare strategies and challenge a friend to the same eight questions.</p>
    <div className="welcome-equation"><span>97 × 103</span><small>100² − 3²</small></div>
  </section><section className="panel welcome-form">
    <h2>{viewer ? "Your account" : "Your NumberSense account"}</h2>
    {error && <p role="status">{error}</p>}
    {viewer ? <><a className="btn blue" href={home}>Open my practice</a>
      <button className="btn light" onClick={() => widget?.logout().catch(() => setMessage("Could not sign out. Try again."))}>Sign out</button></>
      : <>{widget && <><p>Use your email and password or choose Google in the sign-in window.</p>
        <button className="btn blue" onClick={() => widget.open("login")}>Sign in</button>
        <button className="btn light" onClick={() => widget.open("signup")}>Create an account</button></>}
        {__HAS_STUDIO__ && <a className="text-btn" href={"/account/chatgpt" + (home.includes("arena") ? "?next=arena" : "")}>Open my ChatGPT-linked studio</a>}
        <a className="btn light" href={home}>Practise as a guest</a></>}
    {message && <p role="status">{message}</p>}
  </section></div></main>;
}
declare const __HAS_STUDIO__: boolean;
function guest() { root.render(<Studio user={null} />); }
function initialise() {
  if (!loginPage && !callback && !localStorage.getItem("numbersense.auth")) { guest(); return; }
  root.render(<main className="shell" aria-busy="true"><h1>Opening your studio…</h1></main>);
  const unavailable = () => root.render(<Account error="Account sign-in is unavailable. You can still practise as a guest." />);
  fetch("/.netlify/identity/settings").then(async result => {
    if (!result.ok || !(await result.json() as {external?: unknown}).external) { unavailable(); return; }
    const script = document.createElement("script");
    script.src = "https://identity.netlify.com/v1/netlify-identity-widget.js";
    script.onerror = unavailable;
    script.onload = () => {
      const widget = window.netlifyIdentity;
      if (!widget) { unavailable(); return; }
      useHostedIdentity(async () => widget.currentUser()?.jwt());
      widget.on("logout", () => { localStorage.removeItem("numbersense.auth"); location.assign("/"); });
      function saveLogin() { localStorage.setItem("numbersense.auth", "1"); location.replace(home); }
      widget.on("login", saveLogin);
      widget.on("init", async user => {
        if (!user) {
          localStorage.removeItem("numbersense.auth");
          if (loginPage || callback) root.render(<Account widget={widget} />);
          else guest();
          return;
        }
        try {
          const result = await accountFetch("/api/account");
          if (!result.ok) throw Error();
          const { scope } = await result.json() as { scope?: string };
          if (typeof scope !== "string" || !/^[a-f0-9]{64}$/.test(scope)) throw Error();
          const viewer = { scope, name: user.user_metadata?.full_name?.trim().split(/\s+/)[0] || "Learner" };
          localStorage.setItem("numbersense.auth", "1");
          if (loginPage) root.render(<Account widget={widget} viewer={viewer} />);
          else root.render(<Studio user={viewer} />);
        } catch { root.render(<main className="panel content narrow"><h1>Account sync is unavailable</h1><p>Your saved records are still associated with your account.</p><button className="btn blue" onClick={() => location.reload()}>Try again</button><button className="btn light" onClick={() => widget.logout()}>Sign out and practise as a guest</button></main>); }
      });
      widget.init();
    };
    document.head.appendChild(script);
  }).catch(unavailable);
}
initialise();
