# Cancel and resume a render

Use a dedicated, empty work directory for a long walkthrough:

```sh
re-omed run workflow.json -o walkthrough.mp4 --work-dir .re-omed-work
```

Press Ctrl+C to stop. The partial MP4 and SRT output reservations are removed. Completed step clips and `progress.json` stay in the work directory. Resume with the same workflow and output path:

```sh
re-omed run workflow.json -o walkthrough.mp4 --work-dir .re-omed-work --resume
```

`generate brief.json` supports the same flags. `demo --example ticket` and `demo --example profile` also use the standard renderer. The featured expense demo adds a separate caption burn-in pass and does not support resume. Completed work directories are deleted after successful output. Without `--work-dir`, temporary files are cleaned after cancellation as before.

The renderer checks the workflow, each source screenshot, the pinned Kokoro model, and every saved clip before reusing work. A changed input or corrupted clip produces an error with the affected step. Start again with a fresh work directory in that case. Browser actions from completed steps run again to restore page state, but their screenshots, narration, and clips are reused. Use a demo account and avoid workflows where replaying an action would duplicate a real transaction. An application that changes independently between runs may also need a fresh render.

The Node API accepts `{ output, workDir, resume, signal }`. Pass an `AbortController.signal` to cancel. Cancellation stops FFmpeg subprocesses and closes the Playwright browser. In-process neural synthesis finishes the current inference call, then observes cancellation before writing its output. `workDir` and `resume` can also be passed through the Python JSON bridge as option keys. Work directories can contain screenshots, speech, clips, and browser-visible data while a render is in progress. Keep them private and delete abandoned directories yourself.
