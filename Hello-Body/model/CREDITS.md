# Credits for the models of Hello Body

The files in this folder are adapted from the works below. The program around them is separate.

- `man-*.bin`, and the names of the man's parts in `bodies.json`: **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). If you share a changed version, share it under the same licence.
- `woman-*.bin`, and the names of the woman's parts: **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/).

**Changed for Hello Body, for both:** parts regrouped into layers, some left out (for the man: fasciae, bursae, tendon sheaths, muscle attachments, membranes around the brain and the organs, pubic hair, optional liver segments), parts that were inside out turned round, triangles reduced (up to 1 mm away from the source), positions rounded to 0.03 mm, some names cleaned up. Plain names and the lines of explanation were written for Hello Body, and no doctor has checked them.

The models are for learning, not for diagnosis or treatment.

## The man

From Svitylo 3D Anatomy Atlas, data release adult-male 1.2.0 (https://github.com/authorOd/3d-anatomy-atlas). Its own credits, without the part about Ukrainian names, which are not used here:

### Z-Anatomy — The libre 3D atlas of anatomy (models derived from BodyParts3D)

“Z-Anatomy — The libre 3D atlas of anatomy”, CC BY-SA 4.0, based on “BodyParts3D, © The Database Center for Life Science”, licensed under CC Attribution 4.0 International (CC BY-SA 2.1 Japan when Z-Anatomy adapted it). Adapted for Svitylo 3D Anatomy Atlas.

- Licence: [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/)
- Source: [Z-Anatomy/Models-of-human-anatomy (Z-Anatomy.zip → Startup.blend)](https://github.com/Z-Anatomy/Models-of-human-anatomy), commit e38ea5e6c7e22d229a975f3fde563a5aca52099e; Startup.blend dated 2023-05-02
- Changes: Modifiers evaluated in Blender (subdivision capped at level 1) and curves converted to their bevelled surfaces; declared geometry corrections (sources/geometry-fixes.json, listed in the coverage report and noted in the structure cards): the teaching window in the anterior wall of the stomach and its mucosa closed with a patch that continues the wall, the lower end of the oesophagus blended into the cardiac opening, the lower edge of the laryngopharynx laid onto the oesophagus, and the lower end of the small intestine blended onto the ascending colon; converted to +Y up, metres, origin on the floor between the heels; each structure simplified into two quality levels with meshoptimizer; merged into region chunks with quantisation and EXT_meshopt_compression; hierarchy and names moved into the manifest and dictionaries; display colours assigned by material name.
- Licence audit: pending

### Cranial nerves — Z-Anatomy, adapted in part from “Cranial Nerves and Foramina” (University of Dundee, CAHID)

“Z-Anatomy — The libre 3D atlas of anatomy”, CC BY-SA 4.0; may include material adapted from “Cranial Nerves and Foramina” by the University of Dundee, CAHID, CC BY 4.0. Adapted for Svitylo 3D Anatomy Atlas.

- Licence: [Creative Commons Attribution-ShareAlike 4.0 International (adapted material: CC BY 4.0)](https://creativecommons.org/licenses/by-sa/4.0/)
- Source: [Z-Anatomy/Models-of-human-anatomy (Startup.blend, group “Cranial nerves”)](https://github.com/Z-Anatomy/Models-of-human-anatomy), commit e38ea5e6c7e22d229a975f3fde563a5aca52099e
- Changes: As for the main Z-Anatomy record.
- Licence audit: pending

### Brain for Blender — cerebral cortex and white matter surfaces (Anderson M. Winkler, brainder.org), as adapted in Z-Anatomy

“Brain for Blender” by Anderson M. Winkler (https://brainder.org/research/brain-for-blender/), CC BY-SA 3.0, as adapted in “Z-Anatomy — The libre 3D atlas of anatomy”, CC BY-SA 4.0; cortical parcellation of Destrieux et al. (2010), computed with FreeSurfer. Adapted for Svitylo 3D Anatomy Atlas.

- Licence: [Creative Commons Attribution-ShareAlike 3.0 Unported (adaptations under CC BY-SA 4.0, Section 4(b))](https://creativecommons.org/licenses/by-sa/3.0/)
- Source: [Brain for Blender: the pial surfaces with the Destrieux parcellation and the white surface of one subject (FreeSurfer 5.2.0), as adapted in Z-Anatomy/Models-of-human-anatomy (Startup.blend)](https://brainder.org/research/brain-for-blender/), Z-Anatomy commit e38ea5e6c7e22d229a975f3fde563a5aca52099e; compared with the Brain for Blender files pial_Destrieux_obj and white_Full_obj (2017-09-06)
- Changes: In Z-Anatomy: the pial and white surfaces of the left hemisphere joined into one closed region per Destrieux label (gyri and sulci), simplified, deformed in places to fit the skull and mirrored for the right hemisphere; the white surface remeshed into quadrilaterals and mirrored the same way. In this atlas: converted to +Y up, metres, origin on the floor between the heels; each structure simplified into two quality levels with meshoptimizer; merged into region chunks with quantisation and EXT_meshopt_compression; names moved into the dictionaries; display colours assigned by material name.
- Licence audit: pending

### Latin and English structure names — Z-Anatomy object names and TA2.csv

Structure names from “Z-Anatomy — The libre 3D atlas of anatomy” (CC BY-SA 4.0), including its TA2.csv term list based on Terminologia Anatomica 2 (FIPAT).

- Licence: [Creative Commons Attribution-ShareAlike 4.0 International (as stated by the snapshot)](https://creativecommons.org/licenses/by-sa/4.0/)
- Source: [Z-Anatomy object names and TA2.csv of the pinned snapshot](https://github.com/Z-Anatomy/Models-of-human-anatomy), commit e38ea5e6c7e22d229a975f3fde563a5aca52099e; TA2.csv sha256 0f9092a3…
- Changes: English names taken from object names (side suffixes moved to a separate field); Latin names matched to English names through TA2.csv; no names were generated.
- Licence audit: pending

### 3D Reference Organs: Kidney v1.3 and Ureter v1.2, Visible Human Male, left and right (Human Reference Atlas)

Browne K., Schlehlein H., “3D Reference Organ for Kidney, Male, Left v1.3” (doi:10.48539/HBM759.JKKF.434) and “… Right v1.3” (doi:10.48539/HBM364.QTSC.334); “3D Reference Organ for Ureter, Male, Left v1.2” (doi:10.48539/HBM434.VLQJ.299) and “… Right v1.2” (doi:10.48539/HBM852.SVFJ.388); Human Reference Atlas, CC BY 4.0. Adapted for Svitylo 3D Anatomy Atlas.

- Licence: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
- Source: [HRA 3D Reference Object Library: kidney-male-left and kidney-male-right v1.3, ureter-male-left and ureter-male-right v1.2](https://humanatlas.io/3d-reference-library), kidney v1.3, ureter v1.2
- Changes: Placed into the Z-Anatomy body without rotation: one uniform scale for both kidneys and a shift for each, fitted to the Z-Anatomy renal vessels and ureters with the neighbouring organs, muscles and bones kept outside; where a neighbour would still enter a kidney, the kidney is given its impression (a smooth inward deformation of up to 6 mm); the fibrous capsule kept at least 0.5 mm outside the cortex (they nearly coincide in the source, which flickers when rendered); the pyramids, papillae and calices of each kidney merged into one structure each; duplicate vertices welded; normals recomputed; the HRA ureter not used; simplified to the atlas quality levels.
- Licence audit: pending

### OpenEar: temporal bone “Delta” (Visible Ear Simulator anatomy)

Sieber D. M., Andersen S. A. W., Sørensen M. S., Mikkelsen P. T., “OpenEar color example from Visible Ear Simulator anatomy Delta”, Zenodo, doi:10.5281/zenodo.4362584, CC BY 4.0; OpenEar library: Sieber D. et al., Scientific Data 6, 180297 (2019), doi:10.1038/sdata.2018.297. Adapted for Svitylo 3D Anatomy Atlas.

- Licence: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
- Source: [Zenodo record 4362584: ScalaVestibuli, ScalaTympani, Malleus, Incus, Stapes, TympanicMembrane](https://doi.org/10.5281/zenodo.4362584), record 4362584
- Changes: Millimetres converted to metres; placed into the Z-Anatomy body by a similarity transform fitted on the ossicles and the tympanic membrane (a right ear; mirrored for the left); the scala vestibuli split into its cochlear part, the vestibule, the three semicircular canals and the common bony limb along declared planes; normals recomputed; simplified to the atlas quality levels.
- Licence audit: pending


## The woman

From open-anatomy-3d 0.1.0 (https://github.com/MervinR07/open-anatomy-3d). Its own credits:

The models are adapted works. Anyone who displays or redistributes them must
keep these credits.

### Credit line

> Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0);
> female organs: Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0);
> female body: MakeHuman (CC0). Modified by open-anatomy-3d
> (https://github.com/MervinR07/open-anatomy-3d), CC BY 4.0.

The `open-anatomy-3d` package exports this as `ATTRIBUTION`.

### Sources

##### BodyParts3D 4.0 — both models

© The Database Center for Life Science (DBCLS), licensed under
**Creative Commons Attribution 4.0 International (CC BY 4.0)**.
Source: https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/
(`isa_BP3D_4.0_obj_99`, `partof_BP3D_4.0_obj_99`, `*_element_parts.txt`).

The dataset README (2025-02-27) states CC BY 4.0. The headers inside the 2013
OBJ files still carry the older "CC BY-SA 2.1 Japan" notice; the current
published terms are the ones applied here.

##### Human Reference Atlas — 3D Reference Organ Set, united female v1.10 — female model

HuBMAP / Cyberinfrastructure for Network Science Center, Indiana University,
licensed under **CC BY 4.0**.
Source: https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.10/
Used for the female-specific organs: breast (mammary glandular) tissue,
uterus, ovaries, fallopian tubes and vagina.

##### MakeHuman — female model

hm08 base mesh, female targets and default rig/weights, **CC0 1.0**
(https://github.com/makehumancommunity/makehuman). Used for the female skin
surface. No attribution is required; credited for transparency.

### What was changed

Generated by [`pipeline/`](pipeline):

- **Male model:** about 2,200 BodyParts3D meshes classified into 128 named
  structures by FMA part-of membership and English name; cavities, hair and
  a few tiny ligaments dropped. Each structure's meshes were merged and
  decimated with meshoptimizer (about 6.4M → 1.0M triangles), converted from
  millimetres/Z-up to metres/Y-up, then quantized and compressed with
  `EXT_meshopt_compression`.
- **Joint hotspots** (shoulder, elbow, wrist, hip, knee, ankle) are not
  meshes; their centres are computed from the adjoining bone ends and stored
  in the catalog.
- **Female model:** an average young adult MakeHuman female body, posed into
  the same relaxed anatomical pose as the male model and subdivided; the
  BodyParts3D anatomy fitted into it with a thin-plate-spline warp driven by
  about 600 matched landmarks; male-only structures dropped and the HRA female
  organs added (extracted, decimated and compressed).
