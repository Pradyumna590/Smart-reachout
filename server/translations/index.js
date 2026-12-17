import hi from './hi.js';
import te from './te.js';

const PACKS = { hi, te };

export const SUPPORTED_LANGS = ['en', 'hi', 'te'];

export function normalizeLang(raw) {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : 'en';
  return s === 'hi' || s === 'te' ? s : 'en';
}

export function getPack(lang) {
  return PACKS[normalizeLang(lang)] || null;
}

export function localizeWeatherCondition(enLabel, lang) {
  const pack = getPack(lang);
  return pack?.weatherConditions?.[enLabel] || enLabel;
}

export function localizeAdvisory(key, fallback, lang) {
  const pack = getPack(lang);
  return pack?.weatherAdvisories?.[key] || fallback;
}

const DOSE_PLACEHOLDER = {
  en: '[chemical/dose hidden pending agronomist review — consult your local KVK]',
  hi: '[रासायनिक मात्रा कृषि विशेषज्ञ की समीक्षा तक छिपाई गई — नजदीकी KVK से संपर्क करें]',
  te: '[రసాయన మోతాదు నిపుణుల సమీక్ష వరకు దాచబడింది — సమీప KVK ని సంప్రదించండి]',
};

// Matches specific pesticides, chemical treatments, and spray/application doses across EN/HI/TE.
// Applied by default to ALL text unless that exact language is approved in `item.doseReviews[lang]`.
const DOSE_PATTERNS = [
  /Azadirachtin\s+\d+\s*ppm(?:\s*(?:at\s+[\d.]+\s*ml\/(?:litre|liter|L)|\([^)]*\)))?/gi,
  /Azadirachtin/gi,
  /Bacillus thuringiensis\s*\([^)]*\)/gi,
  /\bBt\s*\([^)]*\)/gi,
  /Calcium Nitrate\s*\([^)]*\)/gi,
  /Tricyclazole(?:\/bio-agents)?/gi,
  /Trichoderma viride/gi,
  /spinosad(?:\s+or\s+emamectin benzoate)?/gi,
  /emamectin benzoate/gi,
  /imidacloprid/gi,
  /chlorpyrifos/gi,
  /mancozeb/gi,
  /carbendazim/gi,
  /acid\/chlorine treatment/gi,
  /एजाडिरेक्टिन\s+\d+\s*ppm(?:\s*[,(][^)]*\)?)?/g,
  /एजाडिरेक्टिन/g,
  /बैसिलस थुरिनजिएंसिस\s*\([^)]*\)/g,
  /कैल्शियम नाइट्रेट\s*\([^)]*\)/g,
  /ट्राईसाइक्लाजोल(?:\/जैव-एजेंट)?/g,
  /ट्राइकोडर्मा विरिडी/g,
  /एसिड\/क्लोरीन उपचार/g,
  /అజాడిరాక్టిన్\s+\d+\s*ppm(?:\s*[,(][^)]*\)?)?/g,
  /అజాడిరాక్టిన్/g,
  /కాల్షియం నైట్రేట్\s*\([^)]*\)/g,
  /ట్రైసైక్లాజోల్(?:\/జీవ నియంత్రకాలు)?/g,
  /ట్రైకోడెర్మా విరిడి/g,
  /యాసిడ్\/క్లోరిన్ శుద్ధి/g,
  /\b\d+(?:\.\d+)?\s*(?:ppm|ml\/(?:litre|liter|L)|g\/(?:litre|liter|L)|kg\/(?:acre|ha)|ml\b|mL\b)/gi,
  /\d+(?:\.\d+)?\s*(?:मिली\/लीटर|ग्राम\/लीटर|किग्रा\/एकड़|किग्रा\/हेक्टेयर|मिली\b)/g,
  /\d+(?:\.\d+)?\s*(?:మి\.లీ\/లీ|మి\.లీ|గ్రా\.\/లీ|కిలోలు\/ఎకరా|కిలోలు\/హెక్టారు)/g,
  /\b\d{1,2}:\d{1,2}:\d{1,2}\b/g,
];

export function redactDoseText(text, lang = 'en') {
  if (typeof text !== 'string' || !text) return { text, redacted: false };
  const placeholder = DOSE_PLACEHOLDER[normalizeLang(lang)] || DOSE_PLACEHOLDER.en;
  let out = text;
  let redacted = false;
  for (const re of DOSE_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(out)) {
      re.lastIndex = 0;
      out = out.replace(re, placeholder);
      redacted = true;
    }
  }
  return { text: out, redacted };
}

export function isDoseApprovedForLang(item, lang = 'en') {
  const code = normalizeLang(lang);
  return Boolean(item?.doseReviews?.[code]?.approved === true);
}

export function localizeResource(item, lang) {
  const code = normalizeLang(lang);
  const base = {
    status: item.status || 'approved',
    doseReviews: item.doseReviews || {},
    ...item,
    categoryKey: item.category,
    seasonKey: item.season,
  };
  const pack = getPack(code);
  const tr = pack?.resources?.[item.id] || {};
  let merged = {
    ...base,
    ...tr,
    category: pack?.categories?.[item.category] || item.category,
    season: pack?.seasons?.[item.season] || item.season,
    doseApproved: isDoseApprovedForLang(item, code),
  };
  if (!merged.doseApproved) {
    let any = false;
    const sum = redactDoseText(merged.summary, code);
    any = any || sum.redacted;
    const content = (merged.content || []).map((p) => {
      const r = redactDoseText(p, code);
      any = any || r.redacted;
      return r.text;
    });
    const takeaways = (merged.takeaways || []).map((t) => {
      const r = redactDoseText(t, code);
      any = any || r.redacted;
      return r.text;
    });
    merged = { ...merged, summary: sum.text, content, takeaways, hasHiddenDoses: any };
  } else {
    merged = { ...merged, hasHiddenDoses: false };
  }
  return merged;
}

export function localizeCrop(item, lang) {
  const code = normalizeLang(lang);
  const base = { doseReviews: item.doseReviews || {}, ...item, seasonKey: item.season };
  const pack = getPack(code);
  const tr = pack?.crops?.[item.id] || {};
  const doseApproved = isDoseApprovedForLang(item, code);
  let merged = {
    ...base,
    ...tr,
    season: pack?.seasons?.[item.season] || item.season,
    doseApproved,
  };
  if (!doseApproved) {
    const rRemedy = redactDoseText(merged.remedy, code);
    const rWater = redactDoseText(merged.waterNeed, code);
    merged = {
      ...merged,
      remedy: rRemedy.text,
      waterNeed: rWater.text,
      hasHiddenDoses: rRemedy.redacted || rWater.redacted,
    };
  } else {
    merged = { ...merged, hasHiddenDoses: false };
  }
  return merged;
}

export function localizeMarket(item, lang) {
  const base = {
    sourceType: item.sourceType || 'Sample',
    sourceLabel: item.sourceLabel || item.reportedBy || 'Sample Data',
    ...item,
  };
  const pack = getPack(lang);
  if (!pack) return base;
  const tr = pack.market?.[item.id] || {};
  return { ...base, ...tr };
}

export function localizeScheme(item, lang) {
  const base = {
    sourceType: item.sourceType || 'Summary: check official portal',
    sourceLabel: item.sourceLabel || 'gov.in',
    lastUpdated: item.lastUpdated || '2026-12-01',
    ...item,
    categoryKey: item.category,
  };
  const pack = getPack(lang);
  if (!pack) return base;
  const tr = pack.schemes?.[item.id] || {};
  return { ...base, ...tr };
}

export function localizeForumPost(item, lang) {
  const code = normalizeLang(lang);
  const base = { doseReviews: item.doseReviews || {}, ...item, categoryKey: item.category };
  const pack = getPack(code);
  const tr = pack?.forum?.[item.id];
  const postApproved = isDoseApprovedForLang(item, code);

  let title = tr?.title || item.title;
  let body = tr?.body || item.body;
  let hasHiddenDoses = false;
  if (!postApproved) {
    const rt = redactDoseText(title, code);
    const rb = redactDoseText(body, code);
    title = rt.text;
    body = rb.text;
    hasHiddenDoses = rt.redacted || rb.redacted;
  }

  const replies = (item.replies || []).map((r) => {
    const rawBody = tr?.replies?.[r.id] || r.body;
    const repApproved = isDoseApprovedForLang(r, code);
    if (repApproved) return { ...r, body: rawBody, hasHiddenDoses: false };
    const rr = redactDoseText(rawBody, code);
    if (rr.redacted) hasHiddenDoses = true;
    return { ...r, body: rr.text, hasHiddenDoses: rr.redacted };
  });

  return {
    ...base,
    title,
    body,
    category: pack?.categories?.[item.category] || item.category,
    replies,
    doseApproved: postApproved,
    hasHiddenDoses,
  };
}

export function localizeQuestion(item, lang) {
  const code = normalizeLang(lang);
  const pack = getPack(code);
  const tr = pack?.questions?.[item.id] || {};

  let subject = tr.subject || item.subject;
  let details = tr.details || item.details;
  let hasHiddenDoses = false;

  if (!isDoseApprovedForLang(item, code)) {
    const rs = redactDoseText(subject, code);
    const rd = redactDoseText(details, code);
    subject = rs.text;
    details = rd.text;
    hasHiddenDoses = rs.redacted || rd.redacted;
  }

  let answer = null;
  if (item.answer) {
    const rawAnswerBody = tr.answer?.body || item.answer.body;
    const answerApproved = isDoseApprovedForLang(item.answer, code);
    if (answerApproved) {
      answer = {
        ...item.answer,
        doseReviews: item.answer.doseReviews || {},
        body: rawAnswerBody,
        specialty: tr.answer?.specialty || item.answer.specialty,
        doseApproved: true,
        hasHiddenDoses: false,
      };
    } else {
      const ra = redactDoseText(rawAnswerBody, code);
      if (ra.redacted) hasHiddenDoses = true;
      answer = {
        ...item.answer,
        doseReviews: item.answer.doseReviews || {},
        body: ra.text,
        specialty: tr.answer?.specialty || item.answer.specialty,
        doseApproved: false,
        hasHiddenDoses: ra.redacted,
      };
    }
  }

  return {
    ...item,
    doseReviews: item.doseReviews || {},
    crop: tr.crop || item.crop,
    subject,
    details,
    answer,
    hasHiddenDoses,
  };
}

export function localizeEvent(item, lang) {
  const base = {
    sourceType: item.sourceType || 'Sample',
    sourceLabel: item.sourceLabel || item.organizer || 'Community Notice',
    updatedAt: item.updatedAt || item.date,
    ...item,
    typeKey: item.type,
  };
  const pack = getPack(lang);
  if (!pack) return base;
  const tr = pack.events?.[item.id] || {};
  return {
    ...base,
    ...tr,
    type: pack.eventTypes?.[item.type] || item.type,
  };
}

export function localizeEquipment(item, lang) {
  const base = { ...item, categoryKey: item.category, availabilityKey: item.availability };
  const pack = getPack(lang);
  if (!pack) return base;
  const tr = pack.equipment?.[item.id] || {};
  return {
    ...base,
    ...tr,
    category: pack.categories?.[item.category] || item.category,
  };
}
