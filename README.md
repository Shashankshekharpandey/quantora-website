# Quantora Analytics

Static enterprise and Academy website. Serve the repository at the web root using a static server. The local preview used for this development session is http://127.0.0.1:4173/.

- Run `node scripts/verify-site.mjs` for static integrity and shared form tests.
- Run `node --check assets/js/academy.js` for Academy script syntax.
- Use `node scripts/sync-shell.mjs` after editing the shared corporate header or footer.
- Read [deployment](docs/DEPLOYMENT.md), [lead automation](docs/LEAD_AUTOMATION.md) and [owner actions](docs/OWNER_ACTIONS.md) before release.

The public site contains public samples and syllabi. The owner-review teaching pack is delivered separately from the hosting tree.

Build a public release with node scripts/build-public.mjs and serve or upload dist. The deployment targets no longer need to publish the source tree.
