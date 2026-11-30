/*
 * Souk Listing Maker — app logic.
 *
 * Generation chain (hybrid AI, in order):
 *   1. Firebase AI Logic (official JS SDK from the gstatic CDN) with hybrid
 *      inference mode PREFER_ON_DEVICE — on-device Gemini Nano in Chrome
 *      first, cloud Gemini fallback. Needs firebase-config.js filled in.
 *   2. Chrome's built-in on-device Prompt API (window.LanguageModel /
 *      window.ai.languageModel) — fully on-device, no key, no network.
 *   3. Local template engine (templates.js) — no network, always works.
 *
 * Any failure in step 1 or 2 falls through silently to the next engine.
 */
import { firebaseConfig } from './firebase-config.js';

/* ============================== i18n ============================== */
const I18N = {
  en: {
    tagline: 'Photo in. Ready-to-post listing out.',
    photoLabel: 'Photo of the item',
    photoTap: 'Tap to add a photo',
    category: 'Category',
    condition: 'Condition',
    note: 'Short note (optional)',
    notePlaceholder: 'e.g. bought last year, barely used, box included…',
    generate: 'Generate listing',
    generating: 'Generating…',
    resultTitle: 'Your listing',
    price: 'Suggested price',
    copy: 'Copy listing',
    copied: 'Copied!',
    engineFirebase: 'Cloud AI (Firebase)',
    engineOnDevice: 'On-device AI',
    engineOffline: 'Offline mode',
    categories: { phones: 'Phones', shoes: 'Shoes', clothes: 'Clothes', electronics: 'Electronics', furniture: 'Furniture', food: 'Food', other: 'Other' },
    conditions: { new: 'New', like_new: 'Like new', good: 'Good', for_parts: 'For parts' }
  },
  fr: {
    tagline: 'Une photo. Une annonce prête à poster.',
    photoLabel: 'Photo de l\u2019article',
    photoTap: 'Touchez pour ajouter une photo',
    category: 'Catégorie',
    condition: 'État',
    note: 'Petite note (optionnel)',
    notePlaceholder: 'ex. acheté l\u2019an dernier, très peu servi, boîte incluse…',
    generate: 'Générer l\u2019annonce',
    generating: 'Génération…',
    resultTitle: 'Votre annonce',
    price: 'Prix suggéré',
    copy: 'Copier l\u2019annonce',
    copied: 'Copié !',
    engineFirebase: 'IA cloud (Firebase)',
    engineOnDevice: 'IA sur l\u2019appareil',
    engineOffline: 'Mode hors-ligne',
    categories: { phones: 'Téléphones', shoes: 'Chaussures', clothes: 'Vêtements', electronics: 'Électronique', furniture: 'Meubles', food: 'Alimentation', other: 'Autre' },
    conditions: { new: 'Neuf', like_new: 'Comme neuf', good: 'Bon état', for_parts: 'Pour pièces' }
  },
  ar: {
    tagline: 'صورة واحدة. إعلان جاهز للنشر.',
    photoLabel: 'صورة الغرض',
    photoTap: 'اضغط لإضافة صورة',
    category: 'الفئة',
    condition: 'الحالة',
    note: 'ملاحظة قصيرة (اختياري)',
    notePlaceholder: 'مثال: اشتريته العام الماضي، استعمال خفيف، العلبة موجودة…',
    generate: 'إنشاء الإعلان',
    generating: 'جارٍ الإنشاء…',
    resultTitle: 'إعلانك',
    price: 'السعر المقترح',
    copy: 'نسخ الإعلان',
    copied: 'تم النسخ!',
    engineFirebase: 'ذكاء اصطناعي سحابي (Firebase)',
    engineOnDevice: 'ذكاء اصطناعي على الجهاز',
    engineOffline: 'وضع عدم الاتصال',
    categories: { phones: 'هواتف', shoes: 'أحذية', clothes: 'ملابس', electronics: 'إلكترونيات', furniture: 'أثاث', food: 'مواد غذائية', other: 'أخرى' },
    conditions: { new: 'جديد', like_new: 'شبه جديد', good: 'حالة جيدة', for_parts: 'للقطع' }
  }
};

const LANG_NAMES = { en: 'English', fr: 'Français', ar: 'العربية' };

/* ============================== state ============================== */
const state = {
  lang: 'en',
  photo: null // { base64, mimeType, blob, dataUrl, filename }
};

const $ = (id) => document.getElementById(id);
const els = {
  photoInput: $('photoInput'), photoPreview: $('photoPreview'), photoTap: $('photoTap'),
  category: $('category'), condition: $('condition'), note: $('note'),
  generate: $('generateBtn'), result: $('resultCard'),
  rTitle: $('rTitle'), rDesc: $('rDesc'), rPrice: $('rPrice'), rTags: $('rTags'),
  badge: $('engineBadge'), copy: $('copyBtn')
};

/* ============================== prompt ============================== */
function buildPrompt(lang) {
  const cat = I18N.en.categories[els.category.value];
  const cond = I18N.en.conditions[els.condition.value];
  const note = els.note.value.trim();
  return [
    'You write second-hand sales listings for the Algerian market (sites like Ouedkniss and Facebook Marketplace).',
    'Look at the photo and write a listing for this item.',
    'Category: ' + cat + '. Condition: ' + cond + '.' + (note ? ' Seller note: "' + note + '".' : ''),
    'Write everything in ' + LANG_NAMES[lang] + '.',
    'Price it realistically in Algerian dinars (DZD) for the Algerian second-hand market.',
    'Reply with ONLY a JSON object, no markdown, no extra text:',
    '{"title": "short catchy title", "description": "3-5 lines, honest and attractive, with a call to action", "price_dzd": 12345, "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4"]}'
  ].join('\n');
}

function parseAIJson(text) {
  if (!text) return null;
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const obj = JSON.parse(m[0]);
    if (!obj.title || !obj.description) return null;
    const price = parseInt(obj.price_dzd, 10);
    if (!price || isNaN(price)) return null;
    let tags = Array.isArray(obj.hashtags) ? obj.hashtags : [];
    tags = tags.map((t) => {
      t = String(t).trim();
      return t.startsWith('#') ? t : '#' + t.replace(/\s+/g, '');
    }).filter(Boolean).slice(0, 8);
    return { title: String(obj.title), description: String(obj.description), price_dzd: price, hashtags: tags };
  } catch (e) {
    return null;
  }
}

/* ============================== engine 1: Firebase AI Logic ============================== */
async function tryFirebase(prompt) {
  if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.projectId) return null;
  const CDN = 'https://www.gstatic.com/firebasejs/11.9.1/';
  const appMod = await import(/* @vite-ignore */ CDN + 'firebase-app.js');
  const aiMod = await import(/* @vite-ignore */ CDN + 'firebase-ai.js');
  const app = appMod.initializeApp(firebaseConfig);
  const ai = aiMod.getAI(app, { backend: new aiMod.GoogleAIBackend() });

  const modelOptions = { model: 'gemini-2.5-flash-lite' };
  // Hybrid inference: prefer the on-device model (Gemini Nano in Chrome),
  // fall back to the cloud model automatically. Guarded — older SDKs may
  // not expose InferenceMode.
  if (aiMod.InferenceMode && aiMod.InferenceMode.PREFER_ON_DEVICE) {
    modelOptions.mode = aiMod.InferenceMode.PREFER_ON_DEVICE;
  }
  const model = aiMod.getGenerativeModel(ai, modelOptions);

  const parts = [{ text: prompt }];
  if (state.photo) {
    parts.push({ inlineData: { data: state.photo.base64, mimeType: state.photo.mimeType } });
  }
  const result = await model.generateContent(parts);
  const text = result.response.text();
  return parseAIJson(text);
}

/* ============================== engine 2: Chrome Prompt API (on-device) ============================== */
async function tryPromptAPI(prompt) {
  const LM = (typeof window !== 'undefined' && (window.LanguageModel || (window.ai && window.ai.languageModel))) || null;
  if (!LM) return null;

  if (typeof LM.availability === 'function') {
    const status = await LM.availability();
    if (status === 'unavailable' || status === 'no') return null;
  } else if (typeof LM.capabilities === 'function') {
    const caps = await LM.capabilities();
    if (caps && caps.available === 'no') return null;
  }

  const session = await LM.create({ initialPrompts: [{ role: 'system', content: 'You output only JSON.' }] });
  try {
    // Preferred: multimodal prompt with the photo.
    if (state.photo && state.photo.blob) {
      try {
        const out = await session.prompt([{
          role: 'user',
          content: [
            { type: 'text', value: prompt },
            { type: 'image', value: state.photo.blob }
          ]
        }]);
        const parsed = parseAIJson(out);
        if (parsed) return parsed;
      } catch (e) { /* image input not supported — retry text-only below */ }
    }
    const out = await session.prompt(prompt);
    return parseAIJson(out);
  } finally {
    if (typeof session.destroy === 'function') session.destroy();
  }
}

/* ============================== generation chain ============================== */
async function generate() {
  const t = I18N[state.lang];
  els.generate.disabled = true;
  els.generate.textContent = t.generating;
  const prompt = buildPrompt(state.lang);
  let listing = null;
  let engine = 'offline';

  try {
    listing = await tryFirebase(prompt);
    if (listing) engine = 'firebase';
  } catch (e) { /* fall through silently */ }

  if (!listing) {
    try {
      listing = await tryPromptAPI(prompt);
      if (listing) engine = 'ondevice';
    } catch (e) { /* fall through silently */ }
  }

  if (!listing) {
    listing = window.SoukTemplates.generateListing({
      category: els.category.value,
      condition: els.condition.value,
      note: els.note.value,
      filename: state.photo ? state.photo.filename : '',
      lang: state.lang
    });
    engine = 'offline';
  }

  renderListing(listing, engine);
  els.generate.disabled = false;
  els.generate.textContent = t.generate;
}

function renderListing(listing, engine) {
  const t = I18N[state.lang];
  els.rTitle.textContent = listing.title;
  els.rDesc.textContent = listing.description;
  els.rPrice.textContent = window.SoukTemplates.formatPrice(listing.price_dzd, state.lang);
  els.rTags.textContent = listing.hashtags.join(' ');
  els.badge.textContent =
    engine === 'firebase' ? t.engineFirebase :
    engine === 'ondevice' ? t.engineOnDevice : t.engineOffline;
  els.badge.dataset.engine = engine;
  els.result.hidden = false;
  els.result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  els.result.dataset.listingText = [
    listing.title, '',
    listing.description, '',
    t.price + ': ' + window.SoukTemplates.formatPrice(listing.price_dzd, state.lang), '',
    listing.hashtags.join(' ')
  ].join('\n');
}

/* ============================== UI wiring ============================== */
els.photoInput.addEventListener('change', () => {
  const file = els.photoInput.files && els.photoInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result);
    state.photo = {
      dataUrl,
      base64: dataUrl.split(',')[1] || '',
      mimeType: file.type || 'image/jpeg',
      blob: file,
      filename: file.name || ''
    };
    els.photoPreview.src = dataUrl;
    els.photoPreview.hidden = false;
    els.photoTap.hidden = true;
  };
  reader.readAsDataURL(file);
});

els.generate.addEventListener('click', generate);

els.copy.addEventListener('click', async () => {
  const text = els.result.dataset.listingText || '';
  const t = I18N[state.lang];
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  els.copy.textContent = t.copied;
  setTimeout(() => { els.copy.textContent = t.copy; }, 1600);
});

function setLang(lang) {
  state.lang = lang;
  const t = I18N[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (t[key]) el.textContent = t[key];
  });
  els.note.placeholder = t.notePlaceholder;
  // rebuild selects in the chosen language, keeping the current choice
  const catVal = els.category.value || 'phones';
  const condVal = els.condition.value || 'good';
  els.category.innerHTML = Object.keys(t.categories)
    .map((k) => '<option value="' + k + '">' + t.categories[k] + '</option>').join('');
  els.condition.innerHTML = Object.keys(t.conditions)
    .map((k) => '<option value="' + k + '">' + t.conditions[k] + '</option>').join('');
  els.category.value = catVal;
  els.condition.value = condVal;
  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });
}

document.querySelectorAll('.lang-btn').forEach((b) => {
  b.addEventListener('click', () => setLang(b.dataset.lang));
});

setLang('en');
