# 01 - Fix IEV exporter for complete v3 output

**Status: DONE (exporter fixed, pending re-export in 02)**

## Changes made

### 1. `status` at managed concept level (DONE)
- **File:** `iev/lib/iev/exporter.rb` — added `set_managed_status` method
- Derives from first localization's `entry_status`
- Sets `concept.status` on first localization added

### 2. Supersedes relations promoted to managed level (DONE)
- **File:** `iev/lib/iev/exporter.rb` — added `promote_supersession` method
- After `concept.add_l10n(term)`, moves `term.data.related` (supersedes) to `concept.related`
- Clears localized `related` after promotion
- Deduplicates (same type + same ref.id won't be added twice)

### 3. Reference#plain? bug (DONE — see 00)
- Citations with source+id but no version now serialize `ref: {source:, id:}` correctly
- Broader/narrower relations no longer produce empty `ref:`

## Not yet done (deferred)

### 4. `date_accepted` at managed level
- Dates are inside localized ConceptData; extracting to managed level requires post-processing
- Low priority: the data is there, just in the localized concept

### 5. Source `link:` fields
- Only available with `--relaton` flag (slow network calls)
- Deferred: functional without links

### 6. SI Brochure placeholder ref
- "BBIPM SI Brochure TEMP DISABLED DUE TO RELATON" — needs Relaton BIPM support
- Deferred: low impact

## Verification
- IEV test suite: 241 examples, 0 failures
- Sample output shows complete v3 structure with domains, related, status
