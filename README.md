# Open Pull Request for Orca

An [Orca](https://orca.dev) plugin that opens the focused workspace's pull request in Orca's browser with one key press. macOS only.

## Use

- **Keyboard**: press ⌘⌥P.
- **Mouse**: click **PR** in the status bar.
- **Rebind**: find "Open this workspace's pull request in Orca's browser" under **Plugins** in Orca's keyboard shortcuts.

It opens the pull request Orca linked to the workspace, in a browser tab of that workspace. If Orca linked none, it asks `gh` for the pull request of the workspace's branch. When there is none, a notification says so.

The **PR** button's colour shows the pull request's state. It updates when you switch workspaces and every minute.

| State           | Colour                                                  |
| --------------- | ------------------------------------------------------- |
| Open            | Green                                                   |
| Draft           | Amber                                                   |
| Merged          | Your theme's accent, with a ✓ icon (Orca has no purple) |
| Closed          | Red                                                     |
| No pull request | Grey                                                    |

## Install

You need macOS, Orca with plugins turned on (Settings → Plugins), and the [GitHub CLI](https://cli.github.com) signed in for pull requests Orca hasn't linked.

1. Install the newest release:

   ```sh
   orca plugin install Fullchee/orca-open-pr
   ```

2. Orca stops and lists the access the plugin asks for (see [Access](#access)). If you agree, run the `--approve <fingerprint>` command it prints.
3. Check that **PR** appears in the status bar, or that `orca plugin list` shows `fullchee.open-pr` as `running`.

- **Update**: `orca plugin update fullchee.open-pr`
- **Remove**: `orca plugin uninstall fullchee.open-pr`

## Access

- **Full access (`trusted-worker`)**: the worker runs the `orca` CLI to read the workspace and open the browser tab, and `gh` to find the branch's pull request.
- **`workspace:read`**: tells the worker which workspace is focused.
- **`notifications:show`**: tells you when the workspace has no pull request.

## Develop

```sh
bun install
orca plugin types .        # refreshes the committed .orca/types after an Orca update
orca plugin dev watch .    # load into Orca, reload on save, stream logs
bun run lint               # oxfmt --check and oxlint; `bun run format` fixes style
bun run typecheck
bun run test
bun run plugin:install     # install the newest GitHub release into Orca
bun run release patch      # release committed work as a new version and install it (or: minor)
```

## License

[MIT](LICENSE)
