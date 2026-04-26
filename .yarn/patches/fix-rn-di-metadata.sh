#!/bin/bash
ROOT="${INIT_CWD:-$(pwd)}"
APP="$ROOT/samples/app/node_modules"

# 1. Fix typeof guards in @credo-ts packages
find "$APP/@credo-ts" -path "*/build/*.mjs" 2>/dev/null | while read f; do
  if grep -q 'typeof (_ref' "$f" 2>/dev/null; then
    perl -i -pe 's/typeof \(_ref\d* = typeof (\w+) !== "undefined" && \1\) === "function" \? _ref\d* : Object/$1/g' "$f"
  fi
  if grep -q '"design:type", Record\|"design:type", Partial' "$f" 2>/dev/null; then
    sed -i '' 's/"design:type", Record)/"design:type", Object)/g' "$f" 2>/dev/null
    sed -i '' 's/"design:type", Partial)/"design:type", Object)/g' "$f" 2>/dev/null
  fi
done

# 2. Symlink duplicates to app copies (same class identity for DI)
for pkg in didcomm core anoncreds askar indy-vdr openid4vc react-native react-hooks question-answer webvh; do
  target="$APP/@credo-ts/$pkg"
  [ -d "$target" ] || continue
  for loc in "$ROOT/node_modules/@credo-ts/$pkg" "$ROOT/packages/core/node_modules/@credo-ts/$pkg"; do
    if [ -d "$loc" ] && [ ! -L "$loc" ]; then
      rm -rf "$loc"
      ln -sf "$target" "$loc"
    fi
  done
done
for loc in "$ROOT/node_modules/tsyringe" "$ROOT/packages/core/node_modules/tsyringe"; do
  if [ -d "$loc" ] && [ ! -L "$loc" ]; then
    rm -rf "$loc"
    ln -sf "$APP/tsyringe" "$loc"
  fi
done

echo "✓ Fixed DI metadata + symlinked duplicates"

# 3. Fix @credo-ts/react-hooks — record classes moved from core to didcomm in 0.6.x
HOOKS="$APP/@credo-ts/react-hooks/build"
if [ -d "$HOOKS" ]; then
  for f in "$HOOKS"/BasicMessageProvider.js "$HOOKS"/ConnectionProvider.js "$HOOKS"/CredentialProvider.js "$HOOKS"/CredentialFormatDataProvider.js "$HOOKS"/ProofProvider.js "$HOOKS"/ProofFormatDataProvider.js; do
    if [ -f "$f" ] && ! grep -q "didcomm_1" "$f"; then
      sed -i '' 's|const core_1 = require("@credo-ts/core");|const core_1 = require("@credo-ts/core"); const didcomm_1 = require("@credo-ts/didcomm"); if (!core_1.ConnectionRecord) core_1.ConnectionRecord = didcomm_1.DidCommConnectionRecord; if (!core_1.CredentialExchangeRecord) core_1.CredentialExchangeRecord = didcomm_1.DidCommCredentialExchangeRecord; if (!core_1.ProofExchangeRecord) core_1.ProofExchangeRecord = didcomm_1.DidCommProofExchangeRecord; if (!core_1.BasicMessageRecord) core_1.BasicMessageRecord = didcomm_1.DidCommBasicMessageRecord;|' "$f" 2>/dev/null
    fi
  done
fi
