# VoxVow

**Voice-first, multilingual open agentic web.** Speak in your language; agents discover,
negotiate and book across websites in your browser, on your own LLM key, only with your consent.

Built for the [Cognizant Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/),
conforming to the [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) (Profile 0.3).

[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![Sponsor](https://img.shields.io/badge/sponsor-sid200ok-ea4aaa)](https://github.com/sponsors/sid200ok)

## What is here

| Path | Purpose |
|------|---------|
| `sites/creator/` | Voice-first creator portfolio + booking page. Publishes its agent network as public JSON, runs it in the visitor's browser, exposes page operations as schema-validated site actions. |
| `sites/brand/` | Peer campaign desk (planned). Calls the creator's network by URL after explicit visitor consent; the peer network runs locally in the caller's browser. |
| `packages/voxvow-voice/` | Reusable, dependency-free Web Speech kit (hi-IN / en-IN): STT, TTS, ARIA live regions, typing fallback. Voice proposes; the human confirms irreversible actions. |
| `tools/voxvow` | Local process manager: dynamic free ports, two linked sites, logs, autostart. |
| `requirements.txt` | Optional dev-only tooling note (the app itself has no Python runtime dependency). |

## Principles

- Agent networks are **public data** (resolved JSON), not server code.
- Execution happens **in the visitor's browser**; the site pays nothing for LLM calls.
- **BYOK**: the visitor picks the router/model/key (hosted Otari by default, OpenRouter one-click). The key never leaves the browser and is never sent to peer sites.
- **Consent before contact**: every third-party origin is approved on a card before any request.
- Writes are schema-validated; irreversible actions require a confirmation the runtime owns.

## Local development

Requires Node.js 22+ and a POSIX shell (Linux/macOS/WSL).

```bash
# 1. Fetch the reference repo (gitignored; provides the runtime, skill and test scripts)
git clone https://github.com/cognizant-ai-labs/agentic-web.git vendor/agentic-web

# 2. Install the dev command
mkdir -p ~/.local/bin
ln -sfn "$PWD/tools/voxvow" ~/.local/bin/voxvow
export PATH="$HOME/.local/bin:$PATH"

# 3. Run everything (ports are allocated dynamically — never fixed)
voxvow start      # starts all built sites, prints their URLs
voxvow status     # state, PID and URL of each site
voxvow logs       # follow logs (creator | brand | all); Ctrl+C to exit
voxvow restart    # stop + start on fresh free ports
voxvow stop       # stop everything
voxvow enable     # auto-run on WSL shell startup
voxvow disable    # remove the autostart hook
```

For local cross-origin checks the creator is opened as `127.0.0.1` and the brand as
`localhost` (two distinct origins; browser cookies ignore ports, so the hostnames keep
the two sites' keys separate). Committed sources carry production origins; `voxvow start`
serves local copies with the dynamic local origins rewritten and networks rebuilt
(state lives in gitignored `.dev/`).

Build and test directly:

```bash
node vendor/agentic-web/skills/agentify-website/scripts/build_network.mjs \
  sites/creator/voxvow_creator.hocon --manifest sites/creator/agent-manifest.json --check
node --test "sites/creator/tests/*.test.mjs"
node --test "packages/voxvow-voice/tests/*.test.mjs"
```

Use an API key with a low spending limit for local demos.

## Hosting

One repo, one public origin: `voxvow/voxvow.github.io` → `https://voxvow.github.io/`.

- Creator: `https://voxvow.github.io/`
- Brand: `https://voxvow.github.io/brand/`

Both are served from the same GitHub Pages origin (creator at the root, brand under
`/brand/`). GitHub Pages serves all public content with `Access-Control-Allow-Origin: *`,
which the spec's public agent artifacts need. Per spec §3.4, conformance does not require
a cross-origin deployment, so co-bundled same-origin networks are valid. The cross-origin
interoperability check (spec §6) is demonstrated locally via the dev CLI, which serves the
creator on `127.0.0.1` and the brand on `localhost`. Custom response headers are not
available on GitHub Pages, so this project uses no coded-tool bundles and applies
page-level CSP via meta tags where feasible.

## Browser support & privacy

- Full voice experience: Chrome / Edge. Safari: partial speech-recognition support. Firefox: typing fallback.
- The assistant sends your messages and the page data it reads to **your chosen LLM provider**.
- Speech recognition uses the browser's speech service (in Chrome, audio is processed by Google's servers).
- Your API key stays in origin-scoped browser storage and is attached only to requests to your selected router.

## Roadmap

1. Creator site: page + actions + two-agent network + tests
2. `voxvow-voice` kit integration
3. Brand peer site (`/brand/`) + bridge linking + cross-site checks
4. Spec section-6 interoperability checklist (incl. private-context and failure-path demos)
5. Public HTTPS hosting on GitHub Pages (automatic CORS on public artifacts)
6. Community: list the site in the official Agentic Websites directory; publish the voice kit

## License

Apache-2.0 — Copyright 2026 Siddhant Kumar. See [LICENSE](LICENSE).

## Sponsor

If this project helps you, consider [sponsoring on GitHub](https://github.com/sponsors/sid200ok).
