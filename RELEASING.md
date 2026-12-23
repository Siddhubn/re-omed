# Releasing re-omed

Maintainers release from a reviewed commit on `main`.

1. Update the version in `package.json`, regenerate `package-lock.json`, and update the changelog. Update pinned installation commands in the README and product website.
2. Run `npm ci`, `node src/cli.js setup`, `npm test`, `npm run test:e2e`, and `npm run test:site`. Inspect the GitHub CI matrix and state any unverified platforms in the release notes.
3. Run `npm pack`. Install the archive into a fresh directory and execute its demo. Inspect the package listing for unintended files or secrets.
4. Merge the release PR, tag the reviewed commit (`vX.Y.Z`), and push the tag. Create a GitHub release with the package archive and demonstration media that contains only fictional data.
5. Verify the release assets, GitHub Pages deployment, and public installation commands.

The package is currently distributed through GitHub and release tarballs. Publishing to the npm registry requires a maintainer-owned npm package and release authentication; do not claim registry availability before it is verified.

GitHub Pages deploys the static `docs/` folder from `main` using `.github/workflows/pages.yml`. The website has no runtime backend or build framework. Shared layout/style lineage: [Siddhubn/Depthsphere](https://github.com/Siddhubn/Depthsphere/tree/main/docs).
