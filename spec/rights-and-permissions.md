# Rights, permissions and takedown — OIML SMART vocabulary service

Status: draft baseline, 2026-12-29. The formal written permission record is
issued by the rights holders (OIML, JCGM/BIPM/ISO, CIE); this document is the
public record of ownership, permission status and the takedown channel.

## Ownership by dataset class

| Dataset class | Rights holder | Notes |
|---|---|---|
| OIML vocabulary (VIM, VIML, OIML Complete) | OIML / BIML; VIM/VIML text © JCGM/BIPM/ISO as applicable | Redistributed via API, exports and GCR packages |
| CIE ILV editions (cie-2011, cie-2020) | CIE (International Commission on Illumination) | Sourced from the `glossarist/cie-eilv` dataset |
| SI Reference / SI Units / SI Quantities | BIPM (checked against the SI Reference Point) | Demo crosswalk; BIPM data © BIPM |
| Units / quantities (unitsdb seed) | OIML SMART (unitsdb) | Owner determination recorded 2026-12-01 |
| IEV subset | IEC (International Electrotechnical Commission) | Prepared locally only — not on the serving deployment (licensing decision open) |
| Publications, resolutions, bulletin, certificates | OIML | Separate services on the OIML SMART estate |

Every dataset served by the deployment carries a machine-readable
`dct:rights` statement in `/dcat`:

> © OIML/BIML. Vocabulary content © OIML/BIML; VIM/VIML vocabulary text ©
> JCGM/BIPM/ISO as applicable.

## Permission record

- The rights statements above are the working record of ownership.
- **Formal written permission** from the rights holders (OIML, JCGM/BIPM/ISO)
  is a legal document only those bodies can issue. Its status is tracked
  transparently in the project's issue tracker
  (glossarist/docs#5); no permission letter is recorded here yet.
- Corrections to a rights statement can be requested through the takedown
  channel below; the record is updated in place and the change is visible in
  the repository history (Git is the single source of truth).

## Takedown and correction

A rights holder or any party may request removal or correction of content:

1. Open an issue at <https://github.com/glossarist/docs/issues> (or contact
   the maintainer named in the repository) describing the content and the
   requested action.
2. The request is recorded in the public issue tracker.
3. Content confirmed to require removal is withdrawn from the next serving
   build (the register is removed from the deployment's serving switch and
   its exports) and, where the content is also in a dataset repository, the
   dataset change is made in that repository's history so the change is
   attributable.
4. The issue records what was removed, when, and from which build.

## Coverage transparency

- Coverage of the standards mapping: `/conformance` on the deployment and
  `spec/conformance-19135.adoc` (machine report: `spec/conformance-matrix.json`).
- Lineage coverage (`lineage_coverage`) and the FAIR self-assessment
  (`fair-self-assessment.md`) are published alongside.
- W3C SKOS coverage is stated per register in the dataset descriptions.

## References

- `spec/identifier-policy.md` — how dataset and register identifiers are
  minted and persisted.
- `spec/preservation-policy.md` — artifact preservation and fixity.
- `/dcat` on the deployment — per-dataset `dct:rights` statements.
