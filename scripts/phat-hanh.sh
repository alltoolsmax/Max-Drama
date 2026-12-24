#!/usr/bin/env bash
# Đăng bản mới lên GitHub từ thư mục đã đóng gói: bash scripts/phat-hanh.sh dist-10213 ghi-chu.md
# Luôn kèm Max-Drama.zip (tên cố định) để link releases/latest/download/Max-Drama.zip ra bản mới nhất.
set -euo pipefail
v=$(node -p "require('./package.json').version")
notes=$(realpath "$2")
cd "$1"
setup="Max-Drama-$v-win-x64-setup.exe"; zip="Max-Drama-$v-win-x64.zip"
for f in "$setup" "$setup.blockmap" "$zip" latest.yml; do [ -f "$f" ] || { echo "Thiếu $f"; exit 1; }; done
grep -q "^version: $v$" latest.yml || { echo "latest.yml không đúng bản $v"; exit 1; }
grep -aq "portable.marker" "$zip" || { echo "Zip thiếu portable.marker, hãy đóng bằng scripts/make-zip.js"; exit 1; }
cp -f "$zip" Max-Drama.zip
sha256sum "$setup" "$zip" > SHA256SUMS.txt
gh release create "v$v" -R alltoolsmax/Max-Drama --target main -t "Max Drama $v" -F "$notes" \
  "$setup" "$setup.blockmap" "$zip" Max-Drama.zip latest.yml SHA256SUMS.txt
