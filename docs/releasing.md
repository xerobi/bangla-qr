# Releasing

You need Bun, Node 24 and the GitHub CLI (`gh auth login`).

## First release

npm only lets you add a trusted publisher to a package that exists, so publish 0.1.0 by hand.

1. Create the public repository `xerobi/bangla-qr`.
2. Run `bun install`, then `bun run fix`, `bun run check`, `bun run typecheck`, `bun run test` and `bun run build`.
3. Commit everything including `bun.lock`, and push to `main`.
4. Check the name is free with `npm view bangla-qr` (a 404 error means it is).
5. Run `npm login`, then `npm publish`.
6. On npmjs.com, open the package settings and add a GitHub Actions trusted publisher: owner `xerobi`, repository `bangla-qr`, workflow `publish.yml`, environment `npm`, allowing `npm publish`.
7. On GitHub, create an environment named `npm`.
8. Run `bun run publish tag`. This creates the `v0.1.0` tag and release. The workflow skips npm, which already has 0.1.0, and publishes `@xerobi/bangla-qr` to GitHub Packages.
9. Within 2 days of step 6, run `bun run publish patch`. A new trusted publisher expires if it has not completed a publish in that time, and step 8 does not publish to npm.

## Later releases

```bash
bun run publish patch --dry-run
bun run publish patch
bun run publish minor
bun run publish major
bun run publish minor --tag beta
```

The last command releases a version such as `0.2.0-beta.0` on the `beta` dist-tag. `--dry-run` still runs the checks and the build.

Use `bun run publish`, not `bun publish`.

## Documentation site

In the repository settings, under Pages, set the source to "GitHub Actions". The `docs.yml` workflow then builds and deploys the site when `docs/` changes on `main`. You can also run it by hand from the Actions tab.

```bash
bun run docs:dev      # local preview with reload
bun run docs:build    # production build, fails on dead links
```
