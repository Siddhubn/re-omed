# Portable bundles

A portable bundle is an optional directory for a single operating system and CPU architecture. Create it on the target platform after installing re-omed and running `re-omed setup`.

```sh
re-omed setup
re-omed bundle -o ./re-omed-portable
./re-omed-portable/re-omed --version
./re-omed-portable/re-omed demo --example ticket -o ./ticket.mp4
```

On Windows, run `re-omed-portable\re-omed.cmd` instead of `./re-omed-portable/re-omed`. Copy the whole directory to another machine with the same operating system and CPU architecture. Extracting and running the bundle needs no separate Node.js, npm, model download, or browser download. Browser-based workflows can still visit the application's URL. Rendering a local fixture can work entirely offline.

The bundle includes the current Node.js executable, npm package and dependencies, the pinned Kokoro speech model, and the matching Chromium installations used by Playwright. It also carries bundled FFmpeg and voice assets through the package dependencies. The package manifest and source licenses remain inside `node_modules/re-omed`; see `THIRD_PARTY.md` for license information.

The default bundle was about 1.8 GB on the Linux development machine. Actual size varies by platform and versions. The existing npm and Python installs remain much smaller and download large components during setup. Bundle creation needs npm and network access for a fresh dependency installation. Prepare a bundle on each platform and architecture you distribute. The operating system's normal system libraries and permissions still apply. Bundles are not universal binaries.

The command refuses to replace an existing destination. It verifies the speech model checksums and checks that Chromium launches before copying files. Its temporary directory is removed on failure. Keep a bundle in a trusted location because it includes executable software.
