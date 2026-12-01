# NumberSense

NumberSense is a mental maths studio for independent practice and friendly competition. Start as a guest, take the placement check, and follow the next drill or lesson recommended from your answers. The 18 lessons include a quick method, a deeper tutorial, practice and further reading. Open ChatGPT Study mode with a lesson to get individual coaching in your own conversation.

## Public hosting

Netlify builds the standalone site with the configuration in `netlify.toml`. The guest experience runs in the browser. Use a Free team and its included project subdomain. The app makes no paid AI calls.

For email/password and Google accounts, turn on Netlify Identity, open registration, email verification and the Google provider. Set the Netlify environment variable `NUMBERSENSE_API_ORIGIN` to the HTTPS origin of the NumberSense Sites backend. On that backend, configure `NUMBERSENSE_NETLIFY_SITE_ID` with the Netlify project's fixed UUID and `NUMBERSENSE_NETLIFY_HOST` with its canonical project hostname. Only that Identity instance can authenticate external learners. The backend owns per-account practice, level changes, journals and friend matches. Existing ChatGPT accounts continue on the ChatGPT-linked studio. Different account providers have separate records.

Guest practice stays in the current browser. Use separate browser profiles on shared devices. Learners review a coaching brief before sharing it with ChatGPT.

## Development

Use Node 22.13 or later. Install from the lockfile. Run `npm run dev` for the Sites application, `npm run test:arena` for the multi-account tests, and `node scripts/build-netlify.mjs` for the standalone build. Production Sites hosting uses `.openai/hosting.json` and its D1 binding.
