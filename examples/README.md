# Example workflows

The renderer does not know what a ticket, profile, product, or article is. It follows the URL, selectors, actions, and narration in the supplied workflow. No source-code integration with the target application is required.

| File | Purpose | Try it |
| --- | --- | --- |
| `workflow.json` | Generic starting point; replace the URL, Settings selector, and narration | `re-omed init` |
| `expense-approval/` | Submit an expense, review policy, approve, and inspect the audit trail | `re-omed demo` |
| `ticket.json` + `tickets.html` | Create a ticket and change its status | `re-omed demo` |
| `profile.json` + `profile.html` | Update a display name, time zone, and notifications | `re-omed demo --example profile -o profile.mp4` |

The `demo` command sets each fixture's local file URL automatically. When using an example JSON file with `run`, first set its URL to your own application and update the selectors. Prefer recording your own UI with `re-omed record --url YOUR_URL` when possible.

The demonstration HTML files are standalone and use fictional data. The same engine can document other web applications with supported controls. See the README for the limits of V1's recorder and for authenticated sessions, waits, masking, and environment placeholders.
