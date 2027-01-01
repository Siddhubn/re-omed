# Security policy

## Supported versions

Security fixes target the current release line. Older releases may require an upgrade. This is an early-stage project without a promised response time or commercial support agreement.

## Report a vulnerability privately

Use [GitHub private vulnerability reporting](https://github.com/Siddhubn/re-omed/security/advisories/new). Include the affected version, platform, a minimal reproduction using fictional data, expected behavior, and impact. Do not publish credentials, authentication state, private screenshots, or exploit details in a public issue.

## Trust boundaries

- A workflow runs real browser actions against its specified application. Review workflows from other people and model-generated drafts before executing them.
- Run against demonstration accounts with resettable data. This tool does not roll back application changes.
- Workflow values, narration, and resulting media can contain personal information. Password inputs are masked in screenshots, and the recorder replaces password values with environment placeholders. Other values need explicit review and masking.
- Authentication state files grant access to your application. Keep them out of version control and release assets.
- CLI and JSON bridge error messages redact URLs and common credential fields. Workflows retain their exact URLs for replay, so review them before sharing. Application-owned logs and debug output need their own protection.
- Setup downloads public browser and speech model files. The model files are checksum-verified. Image workflows require you to redact source screenshots before rendering.
- Cleanup handles successful rendering and ordinary failures. Forced termination can leave temporary files; ordinary deletion is not secure erasure.

Dependencies are pinned in `npm-shrinkwrap.json`. Review dependency updates and rerun the browser integration suite before releasing them.
