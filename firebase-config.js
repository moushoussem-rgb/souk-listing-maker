/*
 * Souk Listing Maker — Firebase configuration.
 *
 * HOW TO GET YOUR CONFIG (2 minutes, free):
 *   1. Go to https://console.firebase.google.com and create a project
 *      (any name, e.g. "souk-listing-maker"). No billing needed.
 *   2. In the project, click the gear icon → "Project settings" → "General".
 *   3. Under "Your apps", click the Web icon ( </> ), register the app,
 *      and Firebase shows you a `firebaseConfig` object — paste it below.
 *   4. Enable AI: in the left sidebar choose "Build → AI Logic" and click
 *      "Get started". Pick the Gemini Developer API (free tier is fine).
 *      This turns on Firebase AI Logic, which gives the app hybrid
 *      inference: on-device Gemini Nano in Chrome first, cloud fallback.
 *
 * Leave this file empty (all fields commented out) and the app still works:
 * it falls back to Chrome's built-in on-device AI, then to the offline
 * template engine.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyBgBCW693ys7DyDmFSG3YGQtyCFJvUklDw",
  authDomain: "souk-listing-maker.firebaseapp.com",
  projectId: "souk-listing-maker",
  storageBucket: "souk-listing-maker.firebasestorage.app",
  messagingSenderId: "860572405562",
  appId: "1:860572405562:web:a2c8b5df70424f20b40a03",
  measurementId: "G-TJ6Z86HRZH"
};
