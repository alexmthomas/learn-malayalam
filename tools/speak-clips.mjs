// Records the Speak tab's audio: every sentence and every word, in the app's two voices, with Google Cloud
// Text-to-Speech (Chirp 3 HD: Kore for the female voice, Iapetus for the male one, as for the other clips).
// Files go to audio/<f|m>/s/<hash>.mp3, named by the same hash of the text that index.html uses to find them.
// Files that already exist are skipped, so after adding sentences, run it again to record only the new ones.
//
//   GOOGLE_TTS_KEY=<api key> node tools/speak-clips.mjs
//
// In a Claude cloud session whose environment has a network secret for texttospeech.googleapis.com (for example
// "GCP access token with service account key"), run it without the variable: the proxy signs the requests.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const a = html.indexOf("/* ---------------- speaking: conversational sentences");
const b = html.indexOf("const spById");
if (a < 0 || b < 0) throw new Error("Couldn't find the Speak sentences in index.html");
const {SW, SPS} = new Function(html.slice(a, b) + "\nreturn {SW, SPS};")();

const fnv = t => {let h = 0x811c9dc5; for (const c of t) {h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0} return h.toString(16).padStart(8, "0")};
// texts that already have a numbered clip (audio/<f|m>/NNN.mp3) keep using it
const m = html.match(/const CLIPS=(\[[^\n]*?\]);/);
const have = new Set(m ? JSON.parse(m[1]) : []);
const texts = [...new Set([...SPS.map(x => x.ml), ...Object.keys(SW)])].filter(t => !have.has(t));
const VOICES = {f: "ml-IN-Chirp3-HD-Kore", m: "ml-IN-Chirp3-HD-Iapetus"};
const key = process.env.GOOGLE_TTS_KEY; // without it, the environment's network secret authorizes the requests

async function say(text, voice) {
  for (let tries = 0; ; tries++) {
    const r = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: {"Content-Type": "application/json", ...(key ? {"x-goog-api-key": key} : {})},
      body: JSON.stringify({input: {text}, voice: {languageCode: "ml-IN", name: voice}, audioConfig: {audioEncoding: "MP3"}}),
    });
    if (r.ok) return Buffer.from((await r.json()).audioContent, "base64");
    if ((r.status === 429 || r.status >= 500) && tries < 4) {await new Promise(res => setTimeout(res, 2000 * (tries + 1))); continue}
    throw new Error(`${r.status} for “${text}”: ${(await r.text()).slice(0, 300)}`);
  }
}

let made = 0, kept = 0;
for (const [v, voice] of Object.entries(VOICES)) {
  const dir = path.join(root, "audio", v, "s");
  fs.mkdirSync(dir, {recursive: true});
  for (const t of texts) {
    const file = path.join(dir, fnv(t) + ".mp3");
    if (fs.existsSync(file)) {kept++; continue}
    fs.writeFileSync(file, await say(t, voice));
    made++;
    console.log(`${v} ${fnv(t)} ${t}`);
  }
}
console.log(`Recorded ${made} clips; ${kept} were already there. ${texts.length} texts × 2 voices; texts with a numbered clip are skipped.`);
