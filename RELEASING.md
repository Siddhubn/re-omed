# Releasing re-omed

Maintainers release from a reviewed commit on `main`.

1. Update the version in `package.json`, regenerate `npm-shrinkwrap.json` with `npm install`, and update the changelog. Update pinned installation commands in the README and product website.
2. Run `npm ci`, `node src/cli.js setup`, `npm test`, `npm run test:e2e`, and `npm run test:site`. Inspect the GitHub CI matrix and state any unverified platforms in the release notes.
3. Run `npm pack`. Install the archive into a fresh directory and execute its demo. Inspect the package listing for unintended files or secrets.
4. Merge the release PR, tag the reviewed commit (`vX.Y.Z`), and push the tag. Create a GitHub release with the package archive and demonstration media that contains only fictional data.
5. Verify the release assets, GitHub Pages deployment, and public installation commands.

The Node.js package is published to npm. Publishing a new version requires release authentication. Verify registry availability after each release.

GitHub Pages deploys the static `docs/` folder from `main` using `.github/workflows/pages.yml`. The website has no runtime backend or build framework. Shared layout/style lineage: [Siddhubn/Depthsphere](https://github.com/Siddhubn/Depthsphere/tree/main/docs).

## Python releases

Keep `pyproject.toml`, `python/re_omed/__init__.py`, and `package.json` versions aligned. Run `python scripts/bundle_python_engine.py` to refresh the bundled npm archive after changes to the engine. Commit the archive with the source changes. Build with `python -m build` and check with `python -m twine check dist/*`.

To publish, configure this GitHub repository and `.github/workflows/publish-python.yml` as a trusted publisher on PyPI, with the `pypi` environment. For the first release, use PyPI's pending publisher setup if the project does not exist. Run the **Publish Python package** workflow from the intended release commit. The workflow uses short-lived OIDC credentials. Verify the public package and install it in a fresh virtual environment after publishing. The first release was uploaded with a PyPI API token using Twine. Keep tokens in local secret storage and never commit them.
