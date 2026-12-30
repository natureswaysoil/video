# Sample Product Videos

These short vertical (9:16) sample clips were generated to match the product templates and visual direction in this repo:

- Realistic outdoor footage
- Problem → application → soil/root close-up → healthier result
- No talking heads or heavy text overlays
- Soil-first, practical tone

## Clips

1. **Dog Urine Neutralizer & Lawn Revitalizer**  
   Yellow spot → spray application → soil/roots → recovering lawn

2. **Hay, Pasture & Lawn Recovery (liquid biochar)**  
   Thin pasture → field spray → soil biology → thicker grass

3. **Liquid Biochar**  
   Compacted soil → soil drench → roots → healthier plants

4. **Liquid Bone Meal**  
   Flowering plants → root drench → blooms/roots → stronger growth

## How to use with this repo

The production system generates videos on demand from the Google Sheet (OpenAI scripts + D-ID or b-roll compositor) and posts via the `sheet-row-posting` workflow.

To post new videos:

1. Ensure the product row in your Google Sheet has Ready = true / 1 and Posted is empty.
2. Confirm platform credentials are set in GitHub secrets / Secret Manager.
3. Trigger the sheet-row posting workflow or run `npm run post:sheet-row`.

These sample clips can be used as style references or temporary assets while the automated pipeline runs.
