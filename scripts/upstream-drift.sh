#!/usr/bin/env bash
# Prints one markdown line per pinned third-party plugin whose upstream has moved, and per fork that is behind its parent.
# Needs gh (authenticated) and node. Prints nothing when everything is current.
set -euo pipefail

node -e '
for (const p of require("./.claude-plugin/marketplace.json").plugins) {
  const s = p.source;
  if (typeof s !== "object") continue;
  const repo = s.repo || s.url.replace("https://github.com/", "").replace(/.git$/, "");
  console.log([p.name, repo, s.sha, s.path || "-"].join("	"));
}' |
while IFS=$'\t' read -r name repo sha path; do
  head=$(gh api "repos/$repo/commits/HEAD" --jq .sha)
  if [ "$head" != "$sha" ]; then
    changed=1
    # shortcut: compare lists at most 300 files, so a huge upstream jump can hide a change under the path; it still shows on the next run after any re-pin
    [ "$path" != "-" ] && changed=$(gh api "repos/$repo/compare/$sha...$head" --jq "[.files[]?.filename | select(startswith(\"$path/\"))] | length")
    [ "$changed" != "0" ] && echo "- \`$name\`: pinned at \`${sha:0:7}\`, \`$repo\` is now at \`${head:0:7}\`. Review https://github.com/$repo/compare/$sha...$head then update \`sha\` in \`.claude-plugin/marketplace.json\`."
  fi
  parent=$(gh api "repos/$repo" --jq '.parent.full_name // ""')
  if [ -n "$parent" ] && [ -z "${seen_fork:-}" ]; then
    seen_fork=1
    behind=$(gh api "repos/$repo/compare/HEAD...${parent%%/*}:HEAD" --jq .ahead_by)
    [ "$behind" != "0" ] && echo "- \`$name\`: the fork \`$repo\` is $behind commit(s) behind \`$parent\`. Use \"Sync fork\" on GitHub, then pin the new commit."
  fi
done
exit 0
