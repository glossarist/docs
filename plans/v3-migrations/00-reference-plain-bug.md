# 00 - Fix Reference#plain? bug

**Status: DONE**

`Reference#plain?` required source+id+version to be "structured". Citations with source+id but no version (broader/narrower relations) serialized as empty `ref:`.

**Fix:** Changed `plain?` to `source.nil? && id.nil? && version.nil?` — any of source/id/version means structured.

**File:** `glossarist-ruby/lib/glossarist/reference.rb`
**Tests:** All 973 pass.
