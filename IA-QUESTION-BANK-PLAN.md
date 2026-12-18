# Industrial Arts (IA) Question-Bank Build Plan

## Scope

The IA subject is one unified 200-question bank (one lottery subject, subject ID `S25`) covering all supplied Industrial Arts learning materials. Metalworks, Technical Drafting, and Refrigeration and Air-Conditioning are content divisions inside that one IA bank, not separate lottery subjects.

- Metalworks Complete Handout and Metalworks Slide Lesson
- Technical Drafting Complete Handout
- Refrigeration and Air-Conditioning (RAC) Complete Handout
- HVAC/R Tools and Vapor-Compression Cycle Guide image

The existing live website must remain unchanged while this work is developed on the `ia-visual-question-bank` branch.

## Target allocation (200 questions)

| Area | Target | Coverage |
|---|---:|---|
| Metalworks | 70 | Shop safety; metals and alloys; properties; measuring/layout; hand tools; power tools and machines; sheet metal; joining (welding, soldering, brazing); casting/forging; heat treatment; finishing; inspection and maintenance |
| Technical Drafting | 60 | Drawing types; instruments and materials; sheet layout and title blocks; scales and measurement; pencil grades and lettering; line conventions; geometric construction; dimensioning; orthographic, pictorial and sectional views; drawing interpretation |
| Refrigeration and Air-Conditioning | 70 | Safety; heat and basic principles; vapor-compression cycle; components; refrigerants and environmental care; tools and instruments; materials; electrical parts; unit types; installation, maintenance and troubleshooting |
| **Total** | **200** | **One complete IA subject bank** |

The unified file `ia-question-bank.json` now contains 70 RAC questions, tagged under the RAC content area (50 original questions plus 20 handout-based additions). The app's IA loader reads this unified file, with the old RAC file retained as a fallback. The RAC allocation target is now met. The IA bank is still in progress: 130 further questions are needed across Metalworks (70) and Technical Drafting (60). Existing questions will be audited and retained where sound; they will not be blindly duplicated.

## Mandatory question standard

Every item must be a situational multiple-choice question by default, with:
- a realistic workshop, drafting-room, installation, repair, or troubleshooting context;
- four plausible, competitive options and exactly one best answer;
- an explanation of why the best answer is correct;
- a clue breakdown identifying the exact wording that points to the answer;
- a reason each incorrect option is less suitable;
- varied contexts and wording, even when assessing the same competency;
- full terms on first use; avoid unexplained abbreviations;
- accurate technical and safety content checked against the supplied handouts and authoritative standards where needed.

## Visual standard — required for IA

Visuals are part of the learning content, not decoration.

- Add a question-specific visual whenever a tool, machine, material, component, symbol, technical drawing, schematic, process, or physical distinction is being tested and a visual would aid identification or understanding.
- If a question compares multiple identifiable items, show each item separately when possible.
- Prefer the user's original diagrams, drawings, slide visuals, and image guide when they accurately match the question.
- Do not reuse one unrelated atlas image as if it were a picture of every tool.
- For technical drawings and schematics, preserve legible labels, symbols, line types, connections, and annotations.
- Reveal question visuals only after the learner submits an answer, in the answer-review area.
- Each visual must have a meaningful alt text/caption and be matched to the exact question or learning card.
- If the supplied source has no suitable visual, mark the item for a verified supplementary image or a clearly labeled original instructional diagram. Never insert a misleading substitute.
- Conceptual questions do not need forced images.

## Implementation notes from the repository audit

- Subject ID for Industrial Arts is `S25`.
- The current app already supports post-answer learning cards through `tool-cards.json`.
- The current implementation points every RAC learning card to the same complete `rac-visual-atlas.png`. This is not sufficiently specific for the requested one-item-per-image standard and must be replaced with per-card image references/crops.
- Current unified IA bank: 70 RAC items across Safety (5), Heat and principles (5), Cycle and components (7), Refrigerants (7), Tools (20), Materials (7), Electrical parts (6), Air-conditioning units (6), Installation and service (3), Preventive maintenance (2), and Troubleshooting (2).
- No Metalworks or Drafting question-bank JSON file was found in the current repository tree. Their questions must be authored and appended to `ia-question-bank.json`, rather than creating separate lottery subjects or separate final subject banks.
- The current RAC atlas is available in the repository. The Drafting and Metalworks handouts provide substantial topic coverage; the supplied Metalworks slide lesson is an additional teaching reference. Their visual content must be inspected and extracted/matched before claiming every item has an original image.

## Safety and release procedure

1. Build only on `ia-visual-question-bank`.
2. Preserve `main`, the deployed GitHub Pages site, Firebase configuration/rules, and all learner records.
3. Validate question JSON, IDs, answer keys, choice format, topic coverage, image paths, and post-answer rendering.
4. Test the new IA questions and visuals in a preview before any production merge.
5. Do not merge or publish without the user's explicit approval.
