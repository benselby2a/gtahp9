# Business names

Signs show each business's real name from the map (the user's choice, December 2026), for big chains and for any shopfront where there are shops about it. A building with several businesses gets several signs. A business run from a house is not named. Shops the map has no name for get a made-up one.
`tools/build_map.py` decides which names are carried (`NOT_A_SHOP`, `NO_SIGN`).

## Rules
- Signs are sloped fascias in each business's usual colours and style of lettering, without logos (`js/shopsigns.js`).
- Businesses the map names only on the building are listed in `BUSINESSES` in `js/text.js`.
- Schools and nurseries have no sign.
- No real business commits a crime, or is the victim of one, in a story.

## Made-up names for other small shops
Picked by the shared seed, matching the type of shop where it's known.
- **Hair:** Fringe Benefits, The Mane Complaint, Short Notice
- **Flowers and gifts:** Sorry Darling, Petal to the Metal, Thoughtful-ish
- **Clothes:** Gilets & Sons, Mostly Navy, The Linen Incident
- **Food and drink:** The Reluctant Scone, Brunch by Appointment, Curry Favour
- **Home:** Fifty Shades of Taupe, Cushions Etc. Etc., The Kitchen Island Nation
- **Property:** Offers In Excess, Deceptively Spacious
- **Anything else:** Closed Wednesdays, Back in Five Minutes, Formerly a Bank
