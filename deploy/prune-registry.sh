#!/usr/bin/env bash
# Runs on the GitHub runner after a successful production deployment.
set -euo pipefail

repository="${GITHUB_REPOSITORY:?}"
owner="${repository%/*}"
package="${repository#*/}"
package="packages/container/${package,,}/versions"

case "${PACKAGE_OWNER_TYPE:?}" in
  Organization)
    endpoint="orgs/$owner/$package"
    ;;
  User)
    endpoint="users/$owner/$package"
    ;;
  *)
    echo "Unknown package owner type: $PACKAGE_OWNER_TYPE" >&2
    exit 1
    ;;
esac

# Untagged platform manifests and attestations can belong to retained builds.
# Only consider versions carrying commit SHA tags, and preserve other tagged releases.
versions="$(gh api --paginate "$endpoint?per_page=100" | jq -sr '
  def is_sha: test("^[0-9a-f]{40}$");
  add
  | map(select(any(.metadata.container.tags[]; is_sha)))
  | sort_by(.created_at, .id) | reverse | .[10:]
  | .[] | select(all(.metadata.container.tags[]; is_sha)) | .id
')"
while IFS= read -r version; do
  if [[ -n "$version" ]]; then
    gh api --method DELETE "$endpoint/$version"
    echo "Removed old GHCR build (package version $version)"
  fi
done <<< "$versions"
