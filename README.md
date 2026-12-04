# NumberSense

NumberSense is a mental maths studio for independent practice and friendly competition. Start as a guest, take the placement check, and follow the next drill or lesson recommended from your answers. The 18 lessons include a quick method, a deeper tutorial, practice and further reading. Open ChatGPT Study mode with a lesson to get individual coaching in your own conversation.

## Public hosting

Netlify builds the standalone site with the configuration in `netlify.toml`. The guest experience runs in the browser. Use a Free team and its included project subdomain. The app makes no paid AI calls.

Email/password and Google use the public project's Netlify Identity service. Open registration with email confirmation lets each learner create their own account. The Netlify Function verifies the learner with the project's Identity endpoint before reading or writing account records. Netlify Database stores practice, level changes, lesson notes and friend matches. Migrations live in `netlify/database/migrations`. ChatGPT Study mode opens in the learner's own chat. Sign-in and data on the original Sites edition remain separate.

Guest practice stays in the current browser. Use separate browser profiles on shared devices. Learners review a coaching brief before sharing it with ChatGPT.

## Development

Use Node 22.13 or later. Install from the lockfile. Run `npm run dev` for the Sites application, `npm run test:arena` for the multi-account tests, and `node scripts/build-netlify.mjs` for the standalone build. Production Sites hosting uses `.openai/hosting.json` and its D1 binding.

## Family games

Open Arena, select Play and choose Create invite link. Use Game settings to change the game, difficulty or timer. A signed-in host can invite ten other players, including existing friends and guests. Each player needs their own browser on a separate device. Invited friends open their Arena. Guests open the link or scan the locally generated QR code. They can pick a room nickname or keep an animal name. Join instantly lets anyone with the link enter the lobby. With Ask me first, guests show a badge for host approval. Close guest entry once everyone is in. Only share invitations with people you recognise. A guest can resume with the same link and browser. Nicknames appear in the room and its results. Guests need no account. Private one-to-one links under Friends are still restricted to the invited account.

Star Safari combines everyone's stars and lets players pick different levels. Family race gives everyone the same eight questions. Live games start on the host's signal after everyone is ready. Timed turns and relaxed games allow seven days after opening. Waiting live invitations can be extended by 15 minutes at a time. This never adds playing time.

The server controls clocks, guest approval, scores and the room limit. A room revision serialises simultaneous changes. Played rooms are accessible for 30 days from opening. Expired room records are removed when another room is created. Guest and picture-choice rounds stay in family results. Signed-in typed rounds also count in individual practice. Apply the additive database migrations alongside this release. Run npm run test:arena for invitation, capacity, scoring, concurrency and guest tests.
