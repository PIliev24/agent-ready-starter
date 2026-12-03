#!/usr/bin/env bash
# shellcheck disable=SC2016

# Creates the Linear project and its first issues. Safe to rerun: it finds the
# project by name and skips issues whose title already exists in it.
#
#   infra/scripts/linear.sh --name "Acme" [--team ENG] [--issue "Title"]... [--issues FILE] [--dry-run]
#
# Key: LINEAR_API_KEY in .env.local (Linear > Settings > Security & access > Personal API keys).
# Without --issue or --issues it creates no issues; the setup skill passes the founder's list.
source "$(dirname "$0")/lib.sh"


NAME="" TEAM="" ISSUES=()
while [ $# -gt 0 ]; do
  case $1 in
    --name) NAME=$2; shift 2 ;;
    --team) TEAM=$2; shift 2 ;;
    --issue) ISSUES+=("$2"); shift 2 ;;
    --issues)
      [ -f "$2" ] || die "no such file: $2"
      while IFS= read -r line || [ -n "$line" ]; do
        [ -n "${line// /}" ] && ISSUES+=("$line")
      done <"$2"
      shift 2
      ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done
[ -n "$NAME" ] || { usage; die "--name is required"; }
need curl
need jq

KEY=$(require_env LINEAR_API_KEY "Create a personal API key in Linear > Settings > Security & access.")
URL=https://api.linear.app/graphql

# gql read|write QUERY VARIABLES_JSON: data, or exit with the first GraphQL error.
gql() {
  local body res
  body=$(jq -cn --arg q "$2" --argjson v "$3" '{query: $q, variables: $v}')
  res=$(api "$1" POST "$URL" "Authorization: $KEY" "$body")
  if [ "$(printf '%s' "$res" | jq 'has("errors")')" = true ]; then
    die "Linear: $(printf '%s' "$res" | jq -r '.errors[0].message')"
  fi
  printf '%s' "$res" | jq -c '.data // {}'
}

teams=$(gql read 'query { teams(first: 50) { nodes { id key name } } }' '{}')
if [ -n "$TEAM" ]; then
  team_id=$(printf '%s' "$teams" | jq -r --arg k "$TEAM" '.teams.nodes[] | select(.key == $k) | .id')
  [ -n "$team_id" ] || die "no Linear team with key $TEAM. Keys: $(printf '%s' "$teams" | jq -r '[.teams.nodes[].key] | join(", ")')"
else
  [ "$(printf '%s' "$teams" | jq '.teams.nodes | length')" = 1 ] ||
    die "pass --team KEY. Keys: $(printf '%s' "$teams" | jq -r '[.teams.nodes[].key] | join(", ")')"
  team_id=$(printf '%s' "$teams" | jq -r '.teams.nodes[0].id')
fi

project_id=$(gql read 'query($n: String!) { projects(filter: { name: { eq: $n } }) { nodes { id } } }' \
  "$(jq -cn --arg n "$NAME" '{n: $n}')" | jq -r '.projects.nodes[0].id // empty')

if [ -n "$project_id" ]; then
  echo "project \"$NAME\" exists"
else
  pending "create project \"$NAME\""
  project_id=$(gql write 'mutation($i: ProjectCreateInput!) { projectCreate(input: $i) { project { id url } } }' \
    "$(jq -cn --arg n "$NAME" --arg t "$team_id" '{i: {name: $n, teamIds: [$t]}}')" | jq -r '.projectCreate.project.id // empty')
  [ -n "$project_id" ] && echo "created project \"$NAME\""
fi

existing='[]'
if [ -n "$project_id" ]; then
  existing=$(gql read 'query($p: ID!) { issues(first: 250, filter: { project: { id: { eq: $p } } }) { nodes { title } } }' \
    "$(jq -cn --arg p "$project_id" '{p: $p}')" | jq -c '[.issues.nodes[].title]')
fi

for title in ${ISSUES[@]+"${ISSUES[@]}"}; do
  if [ "$(printf '%s' "$existing" | jq --arg t "$title" 'index($t) != null')" = true ]; then
    echo "issue \"$title\" exists"
    continue
  fi
  pending "create issue \"$title\""
  [ "$DRY_RUN" = 1 ] && continue
  id=$(gql write 'mutation($i: IssueCreateInput!) { issueCreate(input: $i) { issue { identifier } } }' \
    "$(jq -cn --arg t "$title" --arg team "$team_id" --arg p "$project_id" '{i: {title: $t, teamId: $team, projectId: $p}}')" |
    jq -r '.issueCreate.issue.identifier')
  echo "created $id \"$title\""
done

finish
