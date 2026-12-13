# Dragons of the Elements

An AI Game Master for Charles Fuentes's homebrew tabletop game: chakra and essence magic on a D&D 5e chassis, set in the Tree of the Granted. Phase 1 is a solo chronicle. You can attempt anything. A wrong move changes the story. It does not end your character, and the Game Master will not hand you a menu of choices.

## Phase 1

- **Campaigns.** Browse official tales (a Midgard starter at Harrowgate, a 14th Dimension crossover one-shot, and sunset at Abraham's Palace) and open your own with a title, setting, premise, tone, and an optional GM instruction. Each campaign is either **Dragons of the Elements** (the canon Tree of the Granted, handbook magic only) or **Dragons of the Elements Unlimited** (non-commercial fan fiction in a universe you name). Rules are **DoTE D&D homebrew**, a **narrative story engine**, or a **custom** line you write. You can change these later on the campaign page, and filter the Campaigns list by type and style. Existing campaigns stay canon DoTE with the D&D homebrew.
- **Play.** A chat with the Game Master. When dice matter, the server rolls d20s and shows them. Each chronicle keeps the full transcript, a rolling summary, and a character state (place, time, threads, NPCs, conditions).
- **Characters.** One sheet per chronicle: name, concept, essence or chakrah focus, and the nine chakrah stats.
- **Face.** Your profile, a news-style feed of chronicle events, and each soul across campaigns.
- **Accounts.** Email and password, stored per user in SQLite.

Servers and Tabletop are in the nav as **Coming soon**. Their tables already exist so later phases can plug in without a new account model.

## About the AI

Charles originally imagined a tiny predictive-text net trained for each campaign. This app does not do that.

Every chronicle shares one hosted instruct model (or the local mock, if you have no key). What makes a campaign feel like its own teller is memory and persona, not a private network:

- **Persona.** The system prompt is the Dragons of the Elements brief (`content/gm-reference.md`, distilled in `src/lib/gm/knowledge.ts`) plus that chronicle's setting, premise, tone, and optional GM instruction.
- **Memory.** The full message history is stored. Each turn also updates a rolling summary and a character state. Later turns send the summary, the state, and the recent transcript, so a long chronicle stays coherent on a small model. The provider chain does not change that memory.
- **Dice.** When a check matters, the server rolls the d20. The model asks for the roll, or a small heuristic calls for one, and then narrates the result it was given. It does not invent the numbers.

The hosts sit behind `providerChain()` in `src/lib/gm/provider.ts`. Each reply is labeled with the one that answered. The order is:

1. **Gemini** (`GEMINI_API_KEY`), the free tier, default model `gemini-3.5-flash-lite`.
2. **Groq** (`GROQ_API_KEY`), the free plan, default model `openai/gpt-oss-120b`. Used when Gemini is missing, errors, or returns HTTP 429.
3. **Hugging Face** (`HF_TOKEN`), optional.
4. **Mock Game Master**, labeled as such, when nothing else can answer. Dice and memory still run.

Change a model with `GEMINI_MODEL`, `GROQ_MODEL`, or `HF_MODEL`. Leave a key blank to skip that host.

## Local setup

Node 22 and npm.

```bash
npm install
npm run dev
```

`npm run dev` copies `.env.example` to `.env` if you do not have one, creates the SQLite database, and seeds the official tales. Open [http://localhost:3000](http://localhost:3000).

To reset the database by hand:

```bash
rm -f prisma/dev.db
npm run db:setup
```

Tests:

```bash
npm test
```

### A free Gemini key

Gemini is the first host. The default model, `gemini-3.5-flash-lite`, is listed as free of charge on the [Gemini API pricing page](https://ai.google.dev/gemini-api/docs/pricing). On that free tier, Google may use what you send to improve its products.

1. Open [Google AI Studio](https://aistudio.google.com) and sign in with a Google account.
2. Open [API keys](https://aistudio.google.com/apikey).
3. Choose **Create API key** and put it in a Google Cloud project. Stay on the free tier: do not enable billing if you want the calls to remain free.
4. Copy the key into `.env` as `GEMINI_API_KEY=...`.
5. Leave `GEMINI_MODEL` as `gemini-3.5-flash-lite`, or set it to another Flash model whose free-tier price on that pricing page is "Free of charge".
6. Restart `npm run dev`.

A reply from this host is labeled `Gemini · gemini-3.5-flash-lite` (or whatever model you set).

### A free Groq key

Groq answers when Gemini is missing, errors, or is rate-limited (HTTP 429). The free plan does not ask for a credit card.

1. Open [the Groq console](https://console.groq.com) and create an account.
2. Open **API Keys** and choose **Create API Key**.
3. Copy the key into `.env` as `GROQ_API_KEY=...`.
4. Leave `GROQ_MODEL` as `openai/gpt-oss-120b`, or set another model your Groq plan can call.
5. Restart the dev server.

A reply from this host is labeled `Groq · openai/gpt-oss-120b`.

### Optional Hugging Face token

Hugging Face is the third host, only after Gemini and Groq both fail or are unset. It calls the [Inference Providers](https://huggingface.co/docs/inference-providers/index) router.

1. Create a free account at [huggingface.co](https://huggingface.co/join).
2. Open [token settings](https://huggingface.co/settings/tokens) and create a **fine-grained** token with permission to **Make calls to Inference Providers**.
3. Put it in `.env` as `HF_TOKEN`.
4. Restart the dev server.

As of late 2026, a free Hugging Face account no longer includes monthly Inference Provider credits. Calls return HTTP 402 until you add prepaid credit. The chain then uses the Mock Game Master. You can leave `HF_TOKEN` blank and play on Gemini or Groq alone.

## Memory library

Every chronicle writes into a shared library in the same SQLite database: the adventure opening, a synopsis, the character state, each thing you try, and each answer. Before the Game Master calls a model, it builds a short brief — a target of about 400 tokens — from the rolling summary, the character state, and the closest notes. It does not send the whole transcript. The server logs a token estimate for each call (`[gm] call tokens≈…`). The play page also shows the size of the last brief.

Search uses a small local embedding model, `all-MiniLM-L6-v2`, through Transformers.js on the server. The model file caches under `.cache/models` the first time it is needed. If that download or runtime is unavailable, search falls back to keyword matching. Either way, a chronicle can see its own notes plus **public** notes from other chronicles, so one table's raft can echo into another. Private notes stay in their chronicle. The Face page's public library lists public notes only.

On an adventure page, **A small guide** suggests three or four choices from the scene and from remembered actions. You can type anything instead. It answers without calling a model, and the outcome does not end you. Upload a `.txt`, `.md`, or `.pdf` (up to 1.5 MB) and its text is chunked into the same library so later answers can follow those notes.

The Face page also links to your dice history, a dialogue log, and adventure synopses. Under **Personal narrator**, you can opt in to download Qwen2.5 0.5B into this browser. It is off by default, needs WebGPU, and keeps a private memory in IndexedDB that grows only on that device. If WebGPU is missing or the download fails, the server chain answers instead.

Limits worth knowing: retrieval ranks the latest notes in your chronicle and recent public notes, not an unbounded archive. The personal model is a few hundred megabytes and only runs in a browser with WebGPU. PDF text that is only a scanned image will not be read.

## Deploy

SQLite needs a disk that survives restarts. A small Node host with a volume is the fit (Fly.io, a Render disk, a VPS). Serverless hosts that wipe the filesystem will forget your chronicles.

```bash
docker compose up --build
```

The container listens on port 3000 and stores the database at `/data/dote.db`. Set `AUTH_SECRET` to a long random string. Pass `GEMINI_API_KEY` and `GROQ_API_KEY` in the environment (see `docker-compose.yml`) if you want the hosted models.

To point Prisma at Postgres later, change the datasource in `prisma/schema.prisma` and set `DATABASE_URL`. The rest of the app talks to Prisma, not to SQLite directly.

## How later phases plug in

| Phase | Route | Already in the schema |
| --- | --- | --- |
| 1. Solo chronicle | `/campaigns`, `/face` | `User`, `Campaign`, `Message`, `Character`, `FeedEvent` |
| 2. Servers | `/servers` (coming soon) | `Gathering`, `Place`, `GatheringMember` — dimensions, Abraham's Palace, player-made rooms, shared roleplay, AI NPCs |
| 3. Tabletop | `/tabletop` (coming soon) | `Tabletop`, `GridToken` — grid, tokens, movement, side chat |

A `Campaign` is either a `template` (a premise you may begin) or a `play` (one user's transcript and memory). Official tales are templates. Beginning one copies the premise into a private play so players do not share a chat log.

## Game knowledge

`content/gm-reference.md` is the condensed rules and lore the Game Master plays from: the nine chakrah stats, essences, the Gift, combat, the realms of the Tree, and the rule that reality echoes instead of punishing. The live prompt uses a play-sized brief plus excerpts, because a small model stays coherent with a short prompt. The generosity rules in that brief win if an older line disagrees: no permanent death, no game over, no forced choices.

## Live site

Hosted free on [Railway](https://railway.app): https://web-production-76b09191.up.railway.app
