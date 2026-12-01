# NumberSense

NumberSense is a mental maths studio for independent practice and friendly competition. Start as a guest, take the placement check, and follow the next drill or lesson recommended from your answers. The 18 lessons include a quick method, a deeper tutorial, practice and further reading. Open ChatGPT Study mode with a lesson to get individual coaching in your own conversation.

## Public hosting

Netlify builds the standalone site with the configuration in `netlify.toml`. The guest experience runs in the browser. Use a Free team and its included project subdomain. The app makes no paid AI calls.

Email/password and Google use the public project's Netlify Identity service. Open registration with email confirmation lets each learner create their own account. The Netlify Function verifies the learner with the project's Identity endpoint before reading or writing account records. Netlify Database stores practice, level changes, lesson notes and friend matches. Migrations live in `netlify/database/migrations`. ChatGPT Study mode opens in the learner's own chat. Sign-in and data on the original Sites edition remain separate.

Guest practice stays in the current browser. Use separate browser profiles on shared devices. Learners review a coaching brief before sharing it with ChatGPT.

## Development

Use Node 22.13 or later. Install from the lockfile. Run `npm run dev` for the Sites application, `npm run test:arena` for the multi-account tests, and `node scripts/build-netlify.mjs` for the standalone build. Production Sites hosting uses `.openai/hosting.json` and its D1 binding.
