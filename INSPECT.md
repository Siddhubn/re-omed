# Draft a workflow from a local browser inspection

```sh
re-omed inspect --url http://localhost:3000 --goal "click Settings then click Save" -o draft.json
```

The inspector opens the page with Playwright, reads visible control labels, roles, and unique selectors, and saves an editable workflow. It does not click controls, read input values, use an AI service, or send page content to a remote model. The application itself may load its normal network resources. Use `--auth auth.json` for a Playwright storage state and `--headed` to see the inspected page.

The deterministic goal grammar supports `click`, `open`, `tap`, `press`, `choose`, `select`, or `go to` followed by an exact control label. Separate actions with `then` or `and`. Use `enter VALUE into FIELD` to draft a fill action. Its value is always `${RE_OMED_VALUE}` so the input value is not copied into the draft. Set that environment variable or edit the draft before rendering. The inspector prefers unique IDs, `data-testid`, or `name` attributes, then a unique role and accessible name. It reports hidden, missing, ambiguous, and selector-less matches under `draftReview.unresolved` rather than choosing one.

Review the JSON against your application. Add missing steps, edit selectors and narration, clear resolved entries from `draftReview.unresolved`, and set `draftReview.approved` to `true`. `re-omed run draft.json` refuses to execute an unapproved or unresolved draft. A draft with no matched steps needs at least one step before it passes `re-omed validate`. If the page redirects, the final URL and a navigation note are saved. If later controls appear only after clicking, inspect that page separately or add those steps manually. Use a demo account for replay because actions run against the real application.

Password fields, `data-sensitive` controls, and password autocomplete fields are omitted from selector drafting. Input and textarea values are never read. The output file is created privately and is never overwritten. Review labels, selectors, URLs, and any manually added values before sharing the file.

Node callers can use `inspectPage(page)`, `draftFromInspection({ url, goal, controls })`, or `inspectWorkflow({ url, goal, headed, storageState })` from `re-omed`.
