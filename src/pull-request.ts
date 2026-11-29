/** Runs the `orca` CLI with these arguments and resolves with its stdout. */
export type RunOrca = (args: string[]) => Promise<string>
/** The URL of the pull request `gh` finds for the branch checked out in this folder, or null when it finds none. */
export type FindPullRequest = (worktreePath: string) => Promise<string | null>

type LinkedItem = { provider: string; type: string; number: number; url: string }
type Worktree = { path: string; branch: string | null; linkedPR: number | null; linkedItems?: LinkedItem[] }

export const NO_WORKSPACE = 'No workspace is focused.'

export type Lookup = { url: string } | { problem: string }

/** The pull request of an Orca workspace (a worktree selector): the one Orca linked, else the one `gh` finds for its branch. */
export async function findPullRequest(workspaceId: string | undefined, runOrca: RunOrca, findByBranch: FindPullRequest): Promise<Lookup> {
  if (!workspaceId) return { problem: NO_WORKSPACE }
  const answer = JSON.parse(await runOrca(['worktree', 'show', '--worktree', workspaceId, '--json'])) as
    | { ok: true; result: { worktree: Worktree } }
    | { ok: false; error: { message: string } }
  if (!answer.ok) return { problem: answer.error.message }
  const { worktree } = answer.result
  // linkedItems also holds pull requests an agent only mentioned, so trust only the one linkedPR names.
  const linked = worktree.linkedItems?.find((item) => item.type === 'pr' && item.number === worktree.linkedPR)
  if (linked) return { url: linked.url }
  const url = await findByBranch(worktree.path)
  if (url) return { url }
  const branch = worktree.branch?.replace(/^refs\/heads\//, '')
  return { problem: branch ? `No pull request for ${branch}.` : 'This workspace has no branch.' }
}

export function orcaCliPath(execPath: string): string {
  const app = /^(.*?\.app)\/Contents\//.exec(execPath)?.[1]
  return app ? `${app}/Contents/Resources/bin/orca` : 'orca'
}
