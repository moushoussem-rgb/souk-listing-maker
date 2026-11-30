# Souk Listing Maker

**Photo in. Ready-to-post listing out.**

A one-screen web app for Algerian sellers: upload a photo of an item, pick a
category and condition, and get a complete sales listing — title, description,
a realistic price suggestion in Algerian dinars (DA), and hashtags — in
**Arabic, French, or English**. Built for the **#BuildHybridAI 2026**
hackathon (Devpost).

## Hybrid AI architecture

The app tries three engines, in order, and shows a badge on every result
saying which one produced it:

1. **Firebase AI Logic** (official JS SDK, loaded as ES modules from the
   gstatic CDN) — `getGenerativeModel` with hybrid inference mode
   `PREFER_ON_DEVICE`: Chrome's on-device Gemini Nano answers first, the
   cloud Gemini model is the automatic fallback. The photo is sent as an
   inline base64 image part with a prompt that demands a strict JSON
   contract: `{"title", "description", "price_dzd", "hashtags"}`.
2. **Chrome's built-in Prompt API** (`window.LanguageModel` /
   `window.ai.languageModel`) — fully on-device, no key, no network. Tries a
   multimodal prompt with the photo, falls back to text-only.
3. **Local template engine** (`templates.js`) — per-category templates in
   AR/FR/EN with an Algerian second-hand price heuristic (category base price
   × condition multiplier). No network, always works — the app is fully
   functional offline with zero configuration.

Any failure in engine 1 or 2 falls through silently to the next one.

## Run it

Any static file server works:

```sh
cd souk-listing-maker
python3 -m http.server 8000
# open http://localhost:8000
```

No build step, no dependencies to install.

## Add Firebase AI Logic (optional, free)

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Project settings (gear icon) → General → "Your apps" → Web (`</>`) →
   register the app and copy the `firebaseConfig` object into
   [`firebase-config.js`](firebase-config.js) (instructions are in that file).
3. In the Firebase console, open **Build → AI Logic → Get started** and
   enable the Gemini Developer API.

With an empty config the app simply skips engine 1 — engines 2 and 3 keep
working.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole UI — one screen, mobile-first, RTL for Arabic |
| `app.js` | The 3-engine generation chain, i18n, rendering, copy-to-clipboard |
| `templates.js` | Offline template engine (also runs in Node for testing) |
| `firebase-config.js` | Your Firebase web config goes here |
| `LICENSE` | MIT |

## Tech

Vanilla HTML/CSS/JS · Firebase AI Logic JS SDK (hybrid inference) · Chrome
Prompt API (Gemini Nano) · No framework, no build step.

## License

MIT — © 2026 Houcem
