#!/bin/sh
set -eu
source_dir=${1:?Pass the local course silnik-przegladu directory}
target=$(dirname "$0")/course-engine
mkdir -p "$target"
cp "$source_dir/prototype.js" "$source_dir/prototype.css" "$target/"
sed 's/PROTOTYPE_ID/educational-core/g' "$source_dir/comments.js" > "$target/comments.js"
