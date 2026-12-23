# Distribution checklist

The package is a candidate for the npm scope @ruvehq. GitHub repository access does not establish npm ownership. A public registry 404 does not establish availability or permission.

## Review from a clean checkout

Use Node 22.14+ and npm 11.5.1+ for release work. Start with a clean, reviewed commit.

```sh
npm ci --ignore-scripts
npm test
npm run test:install
npm pack
tar -tzf ruvehq-ruve-lens-0.1.0-alpha.1.tgz
sha256sum ruvehq-ruve-lens-0.1.0-alpha.1.tgz
```

The Linux install check builds a real tarball, verifies the complete file list, installs it with a temporary home and prefix offline, exercises npx, synthetic histories, and the quiet command with a fake browser opener. Review package metadata, license, README, framework, brand documentation and compiled JS. Never package reports or session files. Bump the version and lockfile together and refresh the tarball instructions in the README and skill for each new version.

## Owner gate

1. A Ruve npm owner must independently verify control of the organization and publishing rights for the scoped name, recheck the registry and confirm the reviewed SHA and package digest. Stop on conflicting ownership or an existing version. Use an authorized interactive npm session with 2FA on a trusted workstation. Never paste tokens into CI, issues or chat.
2. Only with explicit release approval, the owner can run `npm publish ./ruvehq-ruve-lens-0.1.0-alpha.1.tgz --access public --tag alpha` for the first release. This publishes the reviewed archive publicly. Do not move latest. Check `npm view @ruvehq/ruve-lens@alpha version dist.integrity` against the pack metadata. Verify `npx @ruvehq/ruve-lens@alpha demo` in an empty project before announcing availability and updating the installation text.
3. For subsequent releases set a [trusted publisher](https://docs.npmjs.com/trusted-publishers/) on the package for GitHub Actions, owner ruvehq, repository ruve-lens, workflow filename npm-release.yml and a protected environment with reviewer approval. Separately review that workflow before enabling trust. Use a GitHub-hosted runner, a manual reviewed ref and only contents read plus id-token write on the release job. Prefer staging with owner review where supported. The current read-only CI has no publishing job.

## Test the shared catalog locally

Use disposable client profiles. Replace the repository argument with the absolute checkout path to avoid fetching plugins. Both clients support the .claude-plugin catalog. Claude reads the nested manifest. Copilot reads the Agent Plugins 1.0 root manifest. The skill asks for explicit invocation and runs its own scripts/report.mjs with Node.js 22+ from the project directory. No global Lens installation is needed. Frontmatter support varies by host. Keep shell approval enabled and use only in trusted projects.

```sh
claude plugin validate .
claude plugin validate plugins/ruve-lens
claude plugin marketplace add "$PWD"
claude plugin install ruve-lens@ruvehq
claude plugin details ruve-lens@ruvehq
copilot plugin marketplace add "$PWD"
copilot plugin install ruve-lens@ruvehq
copilot skill list
```

After runtime changes run `npm run plugin:sync`, review and commit the compiled modules alongside the source. The tests compare each module with the npm build. From a clean checkout run `npm ci --ignore-scripts` and `npm test` on Windows or Linux. The plugin test stages a fresh install with spaces, uses an unrelated working directory and isolates HOME. It intercepts only browser launch to verify the exact private report URL. Windows also exercises PowerShell. To check host behavior manually, use a disposable account with Node 22+ and no global Lens command. Invoke `/lens-report` in Copilot or `/ruve-lens:lens-report` in Claude. Check the requested command points inside the installed skill, approve only that command and confirm the browser opens locally without printing findings.

Check for one lens-report skill and no hooks or servers. Bump both plugin manifests for plugin changes so installed copies can update. Directory listing submissions require a separate decision.

References: [npm npx](https://docs.npmjs.com/cli/v11/commands/npx/), [Claude plugins](https://code.claude.com/docs/en/plugins), [Claude marketplaces](https://code.claude.com/docs/en/plugin-marketplaces), [Claude installation](https://code.claude.com/docs/en/discover-plugins), [Copilot creation](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/plugins-creating), [Copilot reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference).
