#!/usr/bin/env bash
# Abre un issue por cada versión publicada del original (fosrl) que aún no esté fusionada en Mango.
# DRY_RUN=1 solo lo muestra.
set -euo pipefail
repo=${GITHUB_REPOSITORY:-MagnoDaza/mango}
owner=${repo%%/*}
work=$(mktemp -d)
for pair in pangolin:mango newt:mango-newt olm:mango-olm cli:mango-cli gerbil:mango-gerbil; do
  up=${pair%%:*}; ours=${pair#*:}
  tag=$(gh release view -R "fosrl/$up" --json tagName -q .tagName)
  git clone -q --filter=blob:none --no-checkout "https://github.com/$owner/$ours.git" "$work/$ours"
  git -C "$work/$ours" fetch -q --filter=blob:none "https://github.com/fosrl/$up.git" "refs/tags/$tag:refs/up"
  if git -C "$work/$ours" merge-base --is-ancestor refs/up HEAD; then
    echo "$up $tag: ya está en $ours"; continue
  fi
  title="Actualizar $up a $tag"
  if [ "$(gh issue list -R "$repo" --state open --search "\"$title\" in:title" --json number -q length)" != 0 ]; then
    echo "$up $tag: ya hay un issue abierto"; continue
  fi
  body="El original publicó [$up $tag](https://github.com/fosrl/$up/releases/tag/$tag) y aún no está en [$ours](https://github.com/$owner/$ours).

En local: \`tools/actualizar-desde-pangolin.sh $up $tag\`, prueba en e2e-local, push a main y etiqueta de versión."
  if [ "${DRY_RUN:-}" = 1 ]; then echo "$up $tag: se abriría «$title»"; else
    gh issue create -R "$repo" --title "$title" --body "$body" --assignee "$owner"; fi
done
