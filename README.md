# Open Pull Request for Orca

An [Orca](https://orca.dev) plugin that shows the focused workspace's pull request state in the status bar, and opens Source Control with one key press. macOS only.

## Use

- **Keyboard**: press ⌘⌥P.
- **Mouse**: click **PR** in the status bar.
- **Rebind**: find "Show this workspace's pull request in Source Control" under **Plugins** in Orca's keyboard shortcuts.

Either one opens Orca's Source Control sidebar, which shows the pull request.

The **PR** button's colour and icon show the pull request's state: the one Orca linked to the workspace, else the one `gh` finds for its branch. It updates when you switch workspaces and every minute.

| State           | Colour                                   | Icon   |
| --------------- | ---------------------------------------- | ------ |
| Open            | Green                                    | Branch |
| Draft           | Amber                                    | Pencil |
| Merged          | Your theme's accent (Orca has no purple) | ✓      |
| Closed          | Red                                      | ✕      |
| No pull request | Grey                                     | Minus  |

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

- **Full access (`trusted-worker`)**: the worker runs the `orca` CLI to read the workspace, and `gh` to find the pull request and its state.
- **`workspace:read`**: tells the worker which workspace is focused.
- **`workspace:write`**: opens the Source Control sidebar.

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
