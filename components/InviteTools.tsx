"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Check, Link2, Pencil, QrCode, Share2 } from "lucide-react";
import { Copy } from "./Widgets";
import {
  accessOptions,
  animals,
  cleanNickname,
  validNickname,
  type Access,
  type Seat,
} from "../lib/family";

export function displayPlayer(p: Seat) {
  return p.nickname
    ? animals[p.animal].split(" ")[0] + " " + p.nickname
    : animals[p.animal];
}
export function NameForm({
  seat,
  busy,
  submit,
  instant = false,
}: {
  seat?: Seat;
  busy: boolean;
  submit: (nickname: string) => Promise<boolean>;
  instant?: boolean;
}) {
  const [editing, edit] = useState(false),
    [value, set] = useState(seat?.nickname ?? "");
  const nick = cleanNickname(value),
    valid = validNickname(nick);
  if (seat && !editing)
    return (
      <button
        className="text-btn room-edit"
        onClick={() => {
          set(seat.nickname);
          edit(true);
        }}
      >
        <Pencil size={15} />
        Change game name
      </button>
    );
  return (
    <form
      className="room-name"
      onSubmit={async (e) => {
        e.preventDefault();
        if (valid && !busy && (await submit(nick))) edit(false);
      }}
    >
      <label>
        Game nickname <span>Optional</span>
        <input
          value={value}
          disabled={busy}
          autoComplete="off"
          maxLength={20}
          placeholder="e.g. Sunny"
          onChange={(e) => set(e.target.value)}
          aria-describedby="nickname-note"
          aria-invalid={!valid}
        />
      </label>
      <small id="nickname-note">
        Everyone in the game can see this name. Make one up or leave it blank
        for an animal.
      </small>
      {!valid && (
        <p role="alert">
          Choose a short nickname with at least one letter. You can also use
          numbers, spaces, apostrophes and hyphens.
        </p>
      )}
      <div className="actions">
        <button className="btn blue" disabled={busy || !valid}>
          {seat ? (
            <>
              <Check size={17} />
              Save nickname
            </>
          ) : (
            <>
              {instant ? "Join game" : "Ask to join"}
              <ArrowRight size={17} />
            </>
          )}
        </button>
        {seat && (
          <button
            type="button"
            className="text-btn"
            disabled={busy}
            onClick={() => edit(false)}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
export function AccessPicker({
  value,
  onChange,
  busy,
  setup = false,
}: {
  value: Access;
  onChange: (access: Access) => void;
  busy?: boolean;
  setup?: boolean;
}) {
  return (
    <div className="entry-choice">
      <label className="fam-field">
        Who can join?
        <select
          disabled={busy}
          value={value}
          onChange={(e) => onChange(e.target.value as Access)}
        >
          {(Object.keys(accessOptions) as Access[])
            .filter((x) => !setup || x !== "closed")
            .map((x) => (
              <option key={x} value={x}>
                {accessOptions[x]}
              </option>
            ))}
        </select>
      </label>
      <small>
        {value === "instant"
          ? "Anyone with the link can join. Share it privately."
          : value === "approval"
            ? "Check each guest’s badge before letting them in. A good choice for children."
            : "New guests cannot join. Players already inside keep their places."}
      </small>
    </div>
  );
}
export function InvitePanel({
  url,
  access,
  change,
  busy,
}: {
  url: string;
  access: Access;
  change: (a: Access) => void;
  busy: boolean;
}) {
  const [qr, toggle] = useState(false),
    [notice, set] = useState("");
  const share = async () => {
    try {
      await navigator.share({
        title: "Play NumberSense",
        text: "Join my maths game. No account needed.",
        url,
      });
      set("");
    } catch (e) {
      if (!(e instanceof Error) || e.name !== "AbortError")
        set("Use Copy guest link and paste it into your message.");
    }
  };
  return (
    <section className="panel content fam-stack invite-panel">
      <h2>
        <Link2 size={23} />
        Invite by link
      </h2>
      <small>Guests can join on their own device without an account.</small>
      <AccessPicker value={access} busy={busy} onChange={change} />
      {access !== "closed" && (
        <>
          <div className="actions">
            <Copy value={url} label="Copy guest link" />
            {typeof navigator.share === "function" && (
              <button className="btn light" onClick={share}>
                <Share2 size={16} />
                Share
              </button>
            )}
            <button
              className="btn light"
              aria-expanded={qr}
              onClick={() => toggle(!qr)}
            >
              <QrCode size={17} />
              {qr ? "Hide QR code" : "Show QR code"}
            </button>
          </div>
          {notice && <p role="status">{notice}</p>}
          {qr && (
            <div className="invite-qr">
              <QRCodeSVG
                value={url}
                size={246}
                level="M"
                marginSize={4}
                title="Scan to join this game"
              />
              <b>Scan with your phone camera</b>
              <small>Use one device per player.</small>
            </div>
          )}
          <details className="invite-manual">
            <summary>View guest link</summary>
            <input
              aria-label="Guest link"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
          </details>
        </>
      )}
    </section>
  );
}
export function JoinLink({ expanded = false }: { expanded?: boolean }) {
  const [text, set] = useState(""),
    [error, err] = useState("");
  return (
    <details className="join-link" open={expanded || undefined}>
      <summary>
        <Link2 size={18} />
        Have an invitation? Join with a link
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const u = new URL(text.trim());
            if (
              u.origin !== location.origin ||
              u.pathname !== "/" ||
              u.search ||
              !/^#arena\/family\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}(?:\/guest)?$/i.test(
                u.hash,
              )
            )
              throw Error();
            location.hash = u.hash.replace(/\/guest$/i, "") + "/guest";
          } catch {
            err(
              "Paste the full guest link from the host. Invitations for a saved friend need that friend’s signed-in account.",
            );
          }
        }}
      >
        <label>
          Guest link
          <input
            required
            inputMode="url"
            autoComplete="off"
            placeholder="Paste your NumberSense link"
            value={text}
            onChange={(e) => {
              set(e.target.value);
              err("");
            }}
          />
        </label>
        <button className="btn blue">Open game</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
