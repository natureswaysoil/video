# Sample Product Videos

Short vertical (9:16) clips matching the updated seed-bank visual style:

- Realistic outdoor footage
- 4-scene flow: problem close-up → realistic application → soil/root close-up → healthier result
- Handheld natural movement, warm sunlight, shallow depth of field
- No talking heads or large text overlays

## Generated clips

1. **Dog Urine Neutralizer & Lawn Revitalizer** — yellow spot → spray → soil/roots → recovering lawn
2. **Hay, Pasture & Lawn Recovery** — thin pasture → field spray → soil biology → thicker grass
3. **Liquid Biochar** — compacted soil → drench → roots → healthier plants
4. **Liquid Bone Meal** — flowering plants → root drench → blooms/roots → stronger growth
5. **Liquid Kelp** — heat/transplant stress → foliar/soil application → healthy leaves/roots → recovery
6. **Fruit & Bloom Booster** — weak blooms → root drench → flowers/fruit → healthier plants
7. **Living Soil Revitalizer** — tired soil → product application → rich soil/roots → revitalized plants
8. **General liquid fertilizer** — stressed lawn/soil → sprayer application → root zone → greener result

## Clean demo sheet

A ready-to-use demo CSV is at `data/demo-products-clean.csv`.

To test generation + posting:

1. Import or paste the CSV into a Google Sheet (or use the existing product sheet).
2. Set `Ready=1` and leave `Posted` empty on the rows you want processed.
3. Point the workflow or `npm run post:sheet-row` at the sheet CSV URL.
4. Confirm platform credentials are present in GitHub secrets / Secret Manager.
5. Run the sheet-row posting workflow.

The seed bank visual prompts (`src/content-seed-bank.ts`) have been updated to match this exact 4-scene outdoor style.
