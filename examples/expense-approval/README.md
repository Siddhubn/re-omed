# Expense approval walkthrough

This standalone fictional finance workspace demonstrates a requester submitting a receipt, a reviewer checking policy, and an audit trail confirming the decision. The workflow runs against the actual local HTML interface.

After installation, run `re-omed demo` or `re-omed demo --example expense -o expense.mp4` to recreate the featured demo. The shorter ticket and profile examples remain available.

From the repository root, install dependencies and set up the local engines once.

```bash
npm ci
node src/cli.js setup
node examples/expense-approval/render.mjs artifacts/expense-approval.mp4
```

The output includes a high-quality MP4 with local neural narration, visible captions, and an optional embedded caption track, plus a matching SRT file. The example adds visible captions in a local finishing pass. The renderer refuses to overwrite existing output. Choose a new filename for another run. No account or paid API is needed. The initial setup downloads the open-source model and Chromium.

The refreshed preview uses a softer British English neural voice, chapter cards, and focus guidance. It runs for approximately 2 minutes and 24 seconds at 1600 × 900.

Edit `workflow.json` to change the narration, voice, or actions. Open `index.html` to explore the fictional interface. The example is independent of any production system. The script supplies the local file URL automatically.
