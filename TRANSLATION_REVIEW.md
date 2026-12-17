# Translation Review Checklist (Hindi & Telugu)

All seeded content in `server/translations/hi.js` and `server/translations/te.js` (8 resources, 8 crops, 10 mandi items, 7 schemes, 5 forum posts + 5 replies, 5 expert questions + 3 answers, 5 events/alerts, 4 equipment listings, and weather conditions/advisories) has been translated using AI-assisted agronomy terminology.

Before deploying to real farmers, please have native **Hindi** and **Telugu** agricultural speakers (e.g., KVK extension officers) review the following high-sensitivity items:

## 1. Safety-Critical Dosages, Pesticides & Bio-Agents
*Verify units, transliterations, and safety advice match official KVK/ICAR leaflets in each state:*
- `res_ipm_cotton` & `q_2` (answer): **Azadirachtin 1500 ppm** (3 ml/L vs 5 ml/L), **Bacillus thuringiensis (Bt)** (2 g/L), **spinosad / emamectin benzoate** note (verify Hindi/Telugu `q_2` answer also retains the KVK consultation warning if damage crosses 20%).
- `crop_paddy`: **Tricyclazole** (ट्राईसाइक्लाजोल / ట్రైసైక్లాజోల్) — note that some state export advisories restrict tricyclazole on basmati/export paddy; verify local recommendations.
- `crop_groundnut`: **Trichoderma viride** (ट्राइकोडर्मा विरिडी / ట్రైకోడెర్మా విరిడి).
- `q_1` (answer): **Calcium Nitrate (5 g/litre)** foliar spray instructions.
- `res_drip_fertigation`: **Acid/chlorine treatment** and water-soluble NPK ratios (`19:19:19`, `12:61:00`, `13:00:45`).

## 2. Regional Agronomic & Colloquial Terms
*Check whether farmers in your target districts use the chosen local word:*
- **Soil field capacity (`"vattar"`)** in `q_3` answer: translated as `"वत्तर"` (Hindi, widely used in North India) and `పదును ("వత్తర్")` (Telugu — confirm if `పదును` alone reads more naturally in AP/Telangana).
- **Crown Root Initiation (`CRI`)** in `crop_wheat` & `q_3`: Hindi uses `ताज मूल अवस्था (CRI)`; Telugu keeps `CRI దశ`.
- **Economic Threshold Level (`ETL`)** in `res_ipm_cotton`: Hindi `आर्थिक क्षति स्तर (ETL)`, Telugu `ఆర్థిక నష్ట స్థాయి (ETL)`.
- **Alternate Wetting and Drying (`AWD`)** in `res_sri_paddy`: Hindi `वैकल्पिक गीला और सूखा`, Telugu `ఆరుతడి (AWD)`.
- **Blossom End Rot (`BER`)** in `q_1` & `crop_tomato`: kept as transliterated `ब्लॉसम एंड रॉट` / `బ్లాసమ్ ఎండ్ రాట్` — add any familiar local symptom name if helpful.
- **Fall Armyworm (`FAW`)** in `crop_maize` & `q_2`: Hindi `फॉल आर्मीवर्म`, Telugu `కత్తెర పురుగు` (verify common regional name).
- **Brown Planthopper (`BPH`)** in `crop_paddy`: Telugu `సుడిదోమ` (widely used in AP/TS), Hindi `भूरा माहू`.
- **Black thrips / Anthracnose (die-back)** in `crop_chilli`: verify local Guntur/Warangal phrasing (`నల్ల తామర పురుగు`, `కొమ్మ ఎండు`).
- **Quartering method** in `res_soil_testing`: Hindi `चौथाई विधि`, Telugu `నాలుగు భాగాల పద్ధతి`.
- **PICS hermetic bags** in `res_postharvest_grain` & `post_2`: kept as `PICS` with local explanation.
- **Cono-weeder / Venturi injector / Knapsack sprayer / 9-tyne seed drill**: kept transliterated in both languages.

## 3. Government Scheme & Variety Names
- Official Hindi/Telugu spellings of `PM-KISAN`, `PMFBY`, `KCC`, `PMKSY`, `PM-KUSUM`, `Soil Health Card`, and `e-NAM` in `schemes.*` (verify against official `gov.in` state portals).
- Crop varieties and mandi names: `BPT-5204`, `Sharbati`, `Teja`, `HD-3226`, `DBW-187`, `Lasalgaon`, `Pedakakani`, `Davanagere`, `Alwar`, `Gulbarga`.

## 4. Untranslated / Dynamic Items
- **User-generated content** (new forum posts, replies, questions, resources, equipment listings, and price reports created after seeding) stays in the language the author typed it in.
- **UI filter pill labels** (e.g., `Soil Health`, `Kharif`, `Crop Issues`) remain in English for now while the cards, articles, and headings translate; filtering works cleanly across all 3 languages via canonical `*Key` fields.
