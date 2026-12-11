# LET Subject Lottery — Starter App

## Included
- Mobile-first purple and white interface inspired by the supplied references
- 25-subject directory: 10 GenEd, 11 ProfEd, 4 Majorship/TLE
- Daily random subject draw saved by date
- No same subject on consecutive draws; subjects can repeat later
- Quiz interface with multiple-choice answers
- Post-answer clue breakdown using the exact phrase from the question and arrow-linked meaning
- Correct answer rationale and explanations for incorrect options
- Local browser storage for draw history and completed demo sessions

## Important content status
This is the working app foundation, NOT the complete 5,000-question bank.
The included five questions are labeled demonstrations. Each subject needs a verified 200-question pack before it can run a full daily challenge. Do not treat demo questions as a complete LET reviewer.

## Run
Upload the contents of this folder to the root of a GitHub Pages repository, preserving the `data` folder. Open `index.html` through GitHub Pages (not by previewing the raw file in GitHub).

## Adding question packs
Append question records to `data/demo-questions.json` or replace it with a consolidated question bank. Each question record needs:
- id, subjectId, topic, question
- options: four strings beginning A., B., C., D.
- answer: A/B/C/D
- explanation
- clues: array of `{phrase, meaning}` using exact phrases from the question
- wrongOptions: object with explanations for the three incorrect options

Subject IDs are S01–S25 in `data/subjects.json`.
