# Contributing

Use Node.js 22 or newer. Run `npm ci`, `node src/cli.js setup`, `npm test`, and `npm run test:e2e` before opening a pull request. For website changes, also run `npm run test:site` and inspect the generated desktop/mobile screenshots in `artifacts/`. New workflow actions should include validation, actionable failure messages, and a regression test against a local fixture.

Keep the default execution path fully local. New hosted integrations must be optional and must never receive browser content or credentials implicitly. Do not commit authentication files, personal recordings, API keys, or generated media containing real user data.

Describe the user-visible behavior and test evidence in pull requests. Keep dependencies small and document their licenses. Contributions are licensed under GPL-3.0-or-later.

Follow the [Code of Conduct](CODE_OF_CONDUCT.md). Use [SUPPORT.md](SUPPORT.md) for questions and [SECURITY.md](SECURITY.md) for private vulnerability reports. The static product site lives in `docs/`; it intentionally shares the red/white/black showcase template used by the maintainer's Depthsphere repository. It needs no framework or build service.
