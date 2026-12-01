import { Trophy, BookOpen, LogIn, KeyRound } from "lucide-react";
import { chatGPTSignInPath, chatGPTSignOutPath } from "../app/chatgpt-auth";
import type { Viewer } from "../lib/identity";
export function Welcome({
  user,
  next = "/",
}: {
  user: Viewer | null;
  next?: string;
}) {
  return (
    <main className="welcome-screen">
      <div className="welcome-brand">
        <img src="/favicon.svg" width="38" height="38" alt="" />
        Number Studio
      </div>
      <div className="welcome-layout">
        <section className="welcome-story">
          <span className="welcome-chip">
            <Trophy size={17} /> Friends arena
          </span>
          <h1>
            Mental maths
            <br />
            with friends
          </h1>
          <p>
            Learn a shortcut, try it from memory, then challenge a friend to the
            same eight questions.
          </p>
          <div className="welcome-equation">
            <span>97 × 103</span>
            <small>100² − 3²</small>
          </div>
        </section>
        <section className="panel welcome-form">
          <KeyRound size={30} />
          <h2>{user ? "Your account" : "Welcome to your studio"}</h2>
          <p>
            {user
              ? "Signed in as " +
                user.name +
                ". Your lessons, level and match results are saved to this account."
              : "Sign in with your own ChatGPT account to save your learning and play friends across devices."}
          </p>
          {user ? (
            <>
              <a className="btn blue" href={next}>
                Open my studio
              </a>
              <a
                className="text-btn"
                target="_top"
                href={chatGPTSignOutPath("/login")}
              >
                Sign out
              </a>
            </>
          ) : (
            <>
              <a
                className="btn blue"
                target="_top"
                href={chatGPTSignInPath(next)}
              >
                <LogIn size={18} />
                Sign in with ChatGPT
              </a>
              <a className="btn light" href="/guest">
                <BookOpen size={17} />
                Explore as a guest
              </a>
            </>
          )}
          <small>
            Only your chosen player name and shared match results are visible to
            your friends.
          </small>
        </section>
      </div>
    </main>
  );
}
