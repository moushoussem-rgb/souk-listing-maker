/*
 * Souk Listing Maker — local template engine (engine #3, always works offline).
 * Generates a complete listing { title, description, price_dzd, hashtags }
 * in Arabic, French or English from category + condition + note + photo filename.
 * Works in the browser (window.SoukTemplates) and in Node (module.exports)
 * so the logic can be unit-tested from the command line.
 */
(function (root) {
  'use strict';

  /* ---------- deterministic pseudo-random from a string seed ---------- */
  function hashCode(str) {
    var h = 2166136261;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h >>> 0);
  }
  function mod(n, m) {
    return ((n % m) + m) % m;
  }
  function pick(seed, arr) {
    return arr[mod(seed, arr.length)];
  }

  /* ---------- price formatting ---------- */
  function formatPrice(n, lang) {
    var grouped = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return lang === 'ar' ? grouped + ' دج' : grouped + ' DA';
  }

  /* ---------- conditions ---------- */
  var CONDITIONS = {
    new:      { mult: 1.6,  label: { en: 'Brand new',   fr: 'Neuf',            ar: 'جديد' } },
    like_new: { mult: 1.25, label: { en: 'Like new',    fr: 'Comme neuf',      ar: 'شبه جديد' } },
    good:     { mult: 1.0,  label: { en: 'Good condition', fr: 'Bon état',     ar: 'حالة جيدة' } },
    for_parts:{ mult: 0.35, label: { en: 'For parts / to repair', fr: 'Pour pièces / à réparer', ar: 'للقطع / يحتاج تصليح' } }
  };

  /* ---------- categories ----------
   * base = typical "good condition" second-hand price in DZD on the Algerian market.
   */
  var CATEGORIES = {
    phones: {
      base: 28000,
      name: { en: 'Smartphone', fr: 'Smartphone', ar: 'هاتف ذكي' },
      features: {
        en: ['fast and smooth, no lag', 'battery holds the whole day', 'screen is clean, no scratches', 'camera takes sharp photos day and night', 'works with all Algerian networks'],
        fr: ['rapide et fluide, aucun ralentissement', 'batterie qui tient toute la journée', 'écran propre, sans rayures', 'appareil photo net de jour comme de nuit', 'compatible avec tous les réseaux algériens'],
        ar: ['سريع وسلس بدون أي بطء', 'البطارية تدوم طوال اليوم', 'الشاشة نظيفة بدون خدوش', 'الكاميرا تصور بوضوح في النهار والليل', 'يعمل مع كل الشبكات الجزائرية']
      },
      hashtags: {
        en: ['#Smartphone', '#PhoneForSale', '#Algeria', '#GoodDeal'],
        fr: ['#Smartphone', '#Téléphone', '#Algérie', '#BonPlan'],
        ar: ['#هاتف', '#هواتف_للبيع', '#الجزائر', '#فرصة']
      }
    },
    shoes: {
      base: 4500,
      name: { en: 'Shoes', fr: 'Chaussures', ar: 'حذاء' },
      features: {
        en: ['comfortable for all-day wear', 'sole in great shape', 'clean inside and out', 'quality stitching, no damage', 'light and durable'],
        fr: ['confortables pour toute la journée', 'semelle en très bon état', 'propres à l\u2019intérieur comme à l\u2019extérieur', 'coutures de qualité, aucun défaut', 'légères et résistantes'],
        ar: ['مريح للبس طوال اليوم', 'النعل في حالة ممتازة', 'نظيف من الداخل والخارج', 'خياطة ذات جودة بدون أي عيب', 'خفيف ومتين']
      },
      hashtags: {
        en: ['#Shoes', '#Sneakers', '#Algeria', '#ForSale'],
        fr: ['#Chaussures', '#Baskets', '#Algérie', '#Vente'],
        ar: ['#احذية', '#حذاء_للبيع', '#الجزائر', '#للبيع']
      }
    },
    clothes: {
      base: 2500,
      name: { en: 'Clothing item', fr: 'Vêtement', ar: 'قطعة ملابس' },
      features: {
        en: ['fabric feels premium', 'colour is still rich, no fading', 'no stains, no holes', 'comfortable fit', 'easy to match with anything'],
        fr: ['tissu de belle qualité', 'couleur encore vive, aucune décoloration', 'aucune tache, aucun trou', 'coupe confortable', 'facile à associer avec tout'],
        ar: ['قماش ذو جودة عالية', 'اللون ما زال زاهياً بدون بهتان', 'بدون بقع وبدون ثقوب', 'مقاس مريح', 'يتناسق بسهولة مع كل شيء']
      },
      hashtags: {
        en: ['#Fashion', '#Clothes', '#Algeria', '#Style'],
        fr: ['#Mode', '#Vêtements', '#Algérie', '#Style'],
        ar: ['#ملابس', '#موضة', '#الجزائر', '#للبيع']
      }
    },
    electronics: {
      base: 18000,
      name: { en: 'Electronic device', fr: 'Appareil électronique', ar: 'جهاز إلكتروني' },
      features: {
        en: ['tested and working perfectly', 'all buttons and ports work', 'no repairs, never opened', 'comes ready to use', 'clean and well kept'],
        fr: ['testé et fonctionne parfaitement', 'tous les boutons et ports fonctionnent', 'jamais ouvert, jamais réparé', 'prêt à l\u2019emploi', 'propre et bien entretenu'],
        ar: ['تمت تجربته ويعمل بشكل مثالي', 'كل الأزرار والمنافذ تعمل', 'لم يُفتح ولم يُصلَّح أبداً', 'جاهز للاستعمال مباشرة', 'نظيف ومحافظ عليه جيداً']
      },
      hashtags: {
        en: ['#Electronics', '#Tech', '#Algeria', '#GoodDeal'],
        fr: ['#Électronique', '#HighTech', '#Algérie', '#BonPlan'],
        ar: ['#الكترونيات', '#اجهزة', '#الجزائر', '#فرصة']
      }
    },
    furniture: {
      base: 22000,
      name: { en: 'Furniture piece', fr: 'Meuble', ar: 'قطعة أثاث' },
      features: {
        en: ['solid and sturdy, no wobble', 'wood in great condition', 'clean, from a smoke-free home', 'spacious and practical', 'classic style that fits any room'],
        fr: ['solide et stable, ne bouge pas', 'bois en très bon état', 'propre, maison non-fumeur', 'spacieux et pratique', 'style classique qui va avec tout'],
        ar: ['صلب وثابت لا يهتز', 'الخشب في حالة ممتازة', 'نظيف، من منزل بدون تدخين', 'واسع وعملي', 'طابع كلاسيكي يناسب كل الغرف']
      },
      hashtags: {
        en: ['#Furniture', '#Home', '#Algeria', '#ForSale'],
        fr: ['#Meuble', '#Maison', '#Algérie', '#Vente'],
        ar: ['#اثاث', '#أثاث_للبيع', '#الجزائر', '#للبيع']
      }
    },
    food: {
      base: 1200,
      name: { en: 'Local food product', fr: 'Produit alimentaire local', ar: 'منتج غذائي محلي' },
      features: {
        en: ['100% natural, no additives', 'homemade with care', 'rich, authentic taste', 'fresh batch, well packaged', 'straight from the producer'],
        fr: ['100% naturel, sans additifs', 'fait maison avec soin', 'goût authentique et riche', 'production fraîche, bien emballée', 'directement du producteur'],
        ar: ['طبيعي 100% بدون إضافات', 'صناعة منزلية بعناية', 'طعم أصيل وغني', 'إنتاج طازج ومعبأ جيداً', 'مباشرة من المنتج']
      },
      hashtags: {
        en: ['#Natural', '#Homemade', '#Algeria', '#LocalProduct'],
        fr: ['#Naturel', '#FaitMaison', '#Algérie', '#ProduitLocal'],
        ar: ['#طبيعي', '#صناعة_منزلية', '#الجزائر', '#منتج_محلي']
      }
    },
    other: {
      base: 5000,
      name: { en: 'Item for sale', fr: 'Article à vendre', ar: 'غرض للبيع' },
      features: {
        en: ['works exactly as it should', 'well looked after', 'no hidden defects', 'ready to use from day one', 'honest item, honest price'],
        fr: ['fonctionne exactement comme il faut', 'bien entretenu', 'aucun défaut caché', 'prêt à servir dès le premier jour', 'article honnête, prix honnête'],
        ar: ['يعمل كما يجب تماماً', 'محافظ عليه جيداً', 'بدون عيوب خفية', 'جاهز للاستعمال من أول يوم', 'غرض نقي وسعر عادل']
      },
      hashtags: {
        en: ['#ForSale', '#Algeria', '#GoodDeal', '#SecondHand'],
        fr: ['#Vente', '#Algérie', '#Occasion', '#BonPlan'],
        ar: ['#للبيع', '#الجزائر', '#مستعمل', '#فرصة']
      }
    }
  };

  /* ---------- text templates per language ---------- */
  var TEXT = {
    en: {
      titlePatterns: [
        '{item} — {cond}, great deal',
        '{item} for sale — {cond}',
        '{item} ({cond}) — don\u2019t miss it',
        '{item} — {cond}, priced to sell'
      ],
      openers: [
        'Selling my {itemLower} in {condLower}.',
        'Up for sale: {itemLower} in {condLower}.',
        'Available now — {itemLower}, {condLower}.'
      ],
      featureLead: ['What you get: ', 'Highlights: ', 'Good to know: '],
      noteLead: 'Seller\u2019s note: ',
      cta: [
        'Serious buyers only, please. Message me to arrange pickup or delivery.',
        'First come, first served. Send a message and we\u2019ll agree on the details.',
        'Delivery possible. Message me — I reply fast.'
      ],
      priceWord: 'Price'
    },
    fr: {
      titlePatterns: [
        '{item} — {cond}, très bon prix',
        '{item} à vendre — {cond}',
        '{item} ({cond}) — à ne pas rater',
        '{item} — {cond}, prix à discuter'
      ],
      openers: [
        'Je vends : {itemLower}, {condLower}.',
        'À vendre : {itemLower}, {condLower}.',
        'Disponible dès maintenant — {itemLower}, {condLower}.'
      ],
      featureLead: ['Points forts : ', 'À savoir : ', 'Détails : '],
      noteLead: 'Note du vendeur : ',
      cta: [
        'Personnes sérieuses uniquement, merci. Écrivez-moi pour convenir de la remise ou de la livraison.',
        'Premier arrivé, premier servi. Envoyez un message et on s\u2019arrange.',
        'Livraison possible. Écrivez-moi — je réponds vite.'
      ],
      priceWord: 'Prix'
    },
    ar: {
      titlePatterns: [
        '{item} — {cond}، سعر ممتاز',
        '{item} للبيع — {cond}',
        '{item} ({cond}) — فرصة لا تُفوَّت',
        '{item} — {cond}، السعر قابل للتفاوض البسيط'
      ],
      openers: [
        'أبيع {itemLower}، {condLabel}.',
        'للبيع: {itemLower}، {condLabel}.',
        'متوفر الآن — {itemLower}، {condLabel}.'
      ],
      featureLead: ['المميزات: ', 'تفاصيل مهمة: ', 'ما يميزه: '],
      noteLead: 'ملاحظة البائع: ',
      cta: [
        'للجادين فقط من فضلكم. راسلني للاتفاق على الاستلام أو التوصيل.',
        'الأولوية لمن يتصل أولاً. أرسل رسالة ونتفق على التفاصيل.',
        'التوصيل ممكن. راسلني — أرد بسرعة.'
      ],
      priceWord: 'السعر'
    }
  };

  /* Extract a usable hint word from the photo filename, e.g.
   * "red-nike-shoes.jpg" -> "Nike"; "IMG_2041.jpg" -> "" */
  function filenameHint(filename) {
    if (!filename) return '';
    var base = String(filename).replace(/\.[a-z0-9]+$/i, '');
    var junk = /^(img|image|photo|pic|dsc|pxl|wp|whatsapp|screenshot|screen|vid|mov|dcim|camera|file|download|fb|insta)/i;
    var words = base.split(/[\s_\-]+/).filter(function (w) {
      return w.length >= 3 && !/^\d+$/.test(w) && !junk.test(w);
    });
    if (!words.length) return '';
    var w = words[words.length > 3 ? 1 : 0];
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }

  function generateListing(input) {
    var category = CATEGORIES[input.category] ? input.category : 'other';
    var condition = CONDITIONS[input.condition] ? input.condition : 'good';
    var lang = TEXT[input.lang] ? input.lang : 'en';
    var cat = CATEGORIES[category];
    var cond = CONDITIONS[condition];
    var t = TEXT[lang];
    var seed = hashCode((input.filename || '') + '|' + category + '|' + condition + '|' + (input.note || ''));

    /* ----- price: category base x condition multiplier, +/-10% jitter, rounded ----- */
    var jitter = 0.9 + ((seed % 21) / 100); // 0.90 .. 1.10
    var raw = cat.base * cond.mult * jitter;
    var step = raw >= 10000 ? 500 : 100;
    var price = Math.max(step, Math.round(raw / step) * step);

    /* ----- title ----- */
    var itemName = cat.name[lang];
    var hint = filenameHint(input.filename);
    if (hint && lang !== 'ar') itemName = hint + ' ' + itemName.toLowerCase();
    var title = pick(seed >> 2, t.titlePatterns)
      .replace('{item}', itemName)
      .replace('{cond}', cond.label[lang]);

    /* ----- description ----- */
    var itemLower = cat.name[lang];
    if (lang !== 'ar') itemLower = itemLower.charAt(0).toLowerCase() + itemLower.slice(1);
    var opener = pick(seed >> 3, t.openers)
      .replace('{itemLower}', itemLower)
      .replace('{condLower}', lang === 'ar' ? '' : cond.label[lang].toLowerCase())
      .replace('{condLabel}', cond.label[lang])
      .replace(/\s+/g, ' ').trim();
    if (lang === 'en') opener = opener.replace(/\ba electronic/gi, 'an electronic');

    var feats = cat.features[lang];
    var f1 = feats[mod(seed, feats.length)];
    var f2 = feats[mod(seed >> 4, feats.length)];
    if (f2 === f1) f2 = feats[mod(seed + 1, feats.length)];
    var featureLine = pick(seed >> 5, t.featureLead) + f1 + (lang === 'ar' ? '، و' : ', ') + f2 + '.';
    featureLine = featureLine.charAt(0).toUpperCase() + featureLine.slice(1);

    var lines = [opener, featureLine];
    if (input.note && String(input.note).trim()) {
      lines.push(t.noteLead + String(input.note).trim());
    }
    lines.push(t.priceWord + ': ' + formatPrice(price, lang) + '.');
    lines.push(pick(seed >> 6, t.cta));

    return {
      title: title,
      description: lines.join('\n'),
      price_dzd: price,
      hashtags: cat.hashtags[lang].slice()
    };
  }

  var api = {
    generateListing: generateListing,
    formatPrice: formatPrice,
    filenameHint: filenameHint,
    CATEGORIES: CATEGORIES,
    CONDITIONS: CONDITIONS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SoukTemplates = api;
})(typeof window !== 'undefined' ? window : globalThis);
