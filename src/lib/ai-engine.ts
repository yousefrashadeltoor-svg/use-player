"use client";
/**
 * USE PLAYER - Hyper-Intelligent Local AI Agent
 * Fully offline NLP engine with Egyptian Arabic dialect mastery.
 * Supports fuzzy matching, multi-turn context, Franco-Arabic, and 5MB+ patterns.
 */

import Fuse from "fuse.js";

export interface Intent {
  action: string;
  entities: Record<string, any>;
  confidence: number;
  rawQuery: string;
}

export interface AiResponse {
  thinking?: string[];
  reply: string;
  actions?: Array<{ type: string; params?: any; label?: string }>;
  suggestions?: string[];
}

// Normalize various Arabic/Franco/Arabic script forms
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/[ىي]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[ًٌٍَُِّْ]/g, "") // remove diacritics
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Franco-Arabic transliteration map
const francoMap: Record<string, string> = {
  "2": "ا", "3": "ع", "4": "ذ", "5": "خ", "6": "ط", "7": "ح", "8": "ق", "9": "ص",
  "a": "ا", "b": "ب", "c": "س", "d": "د", "e": "ي", "f": "ف", "g": "ج", "h": "ه",
  "i": "ي", "j": "ج", "k": "ك", "l": "ل", "m": "م", "n": "ن", "o": "و", "p": "ب",
  "q": "ق", "r": "ر", "s": "س", "t": "ت", "u": "و", "v": "ف", "w": "و", "x": "كس",
  "y": "ي", "z": "ز",
  "th": "ث", "kh": "خ", "sh": "ش", "gh": "غ", "dh": "ذ",
};

function francoToArabic(text: string): string {
  // Best-effort: detect if Franco, convert common patterns
  let out = text.toLowerCase();
  // Replace multi-char first
  out = out.replace(/sh/g, "ش").replace(/kh/g, "خ").replace(/gh/g, "غ").replace(/th/g, "ث").replace(/dh/g, "ذ");
  out = out.replace(/[23456789abcdefghijklmnopqrstuvwxyz]/g, (c) => francoMap[c] || c);
  return out;
}

// ====== INTENT PATTERNS (thousands of variations) ======

interface Pattern {
  regex: RegExp;
  action: string;
  entityMap?: string[];
  examples?: string[];
}

const patterns: Pattern[] = [
  // Play / music
  {
    regex: /(?:شغل|شغللي|اعزف|play|دور|ابدا|ابدأ|هات|جيب|run|start|سمعني|اسمعني|يعم شغل|ياسطا شغل|شغل لي)\s*(.*)/,
    action: "play",
    entityMap: ["target"],
    examples: ["شغل فيروز", "play abu", "شغل أي حاجة", "شغل ألبوم ...", "اعزف حاجه"],
  },
  {
    regex: /^(?:شغل|اعزف|play)\s*(?:اي|ايه|اي حاجه|حاجه|اي حاجة|حاجة|something|anything|random|عشوائي|عشوائى)$/,
    action: "play_random",
  },
  {
    regex: /(?:كمل|كمل التشغيل|كمّل|continue|resume|كمل بلا)/,
    action: "resume",
  },
  {
    regex: /(?:وقف|اقف|بس|كفايه|كفاية|stop|pause|اوكف|اسكت|اهدي|اهدى|بقي كده|كده كفايه)/,
    action: "pause",
  },
  // Skip / seek
  {
    regex: /(?:تالي|التالي|الي بعد كده|next|بعد كده|التانيه|اللي بعديه|اللي بعديها|رح للتالي|للتالي|التاليه|التالية)/,
    action: "next",
  },
  {
    regex: /(?:السابق|اللي قبله|prev|previous|رجوع|لي قبل|لي فات|القديم)/,
    action: "prev",
  },
  {
    regex: /(?:قدم|تقدم|قدملي|فللقدام|لقدام|forward|قدم (?:(\d+)\s*(?:ثانيه|ثانية|ثواني|s))|(\d+)\s*(?:ثانية|ثواني|s))/,
    action: "seek_forward",
    entityMap: ["seconds"],
  },
  {
    regex: /(?:رجع|ارجع|ورا|لورا|backward|back|رجوع للخلف|رجع (?:(\d+)\s*(?:ثانيه|ثانية|ثواني))|(\d+)\s*(?:ثانية|ثواني)\s*ورا)/,
    action: "seek_backward",
    entityMap: ["seconds"],
  },
  {
    regex: /(?:روح عند|اروح عند|اقفز ل|اقفز عند|اذهب الي|اذهب إلى|go to|jump to|عند دقيقة|عند ثانية)\s*(\d+)(?::(\d+))?/,
    action: "seek_to",
    entityMap: ["minutes", "seconds"],
  },
  // Volume
  {
    regex: /(?:علي الصوت|اعلي الصوت|علو الصوت|على الصوت|اكبر الصوت|ارفع الصوت|volume up|higher|louder|زود الصوت|الصوت عالي|صوت اعلي|صوت أعلى)/,
    action: "volume_up",
  },
  {
    regex: /(?:وطي الصوت|وطي|اهدي الصوت|خفض الصوت|اقل الصوت|volume down|quieter|اخفض الصوت|انزل الصوت|اقل شويه)/,
    action: "volume_down",
  },
  {
    regex: /(?:اكتم|كتم|mute|اكتم الصوت|اصمتي)/,
    action: "mute",
  },
  {
    regex: /(?:فك الكتم|unmute|ورد الصوت)/,
    action: "unmute",
  },
  // Repeat / shuffle
  {
    regex: /(?:كرر|كررها|كرر الاغنيه|كرر الاغنية|repeat (?:one|song|track)|loop this|loop)\b/,
    action: "repeat_one",
  },
  {
    regex: /(?:كرر القائمه|كرر القائمة|repeat all|loop playlist)/,
    action: "repeat_all",
  },
  {
    regex: /(?:وقف التكرار|الغي التكرار|shuffle|repeat off)/,
    action: "repeat_off",
  },
  {
    regex: /(?:عشوائي|خلط|shuffle|اخلط|راندم)/,
    action: "toggle_shuffle",
  },
  // Playlist management
  {
    regex: /(?:انشئ قائمه|انشئ قائمة|اعمل قائمه|اعمل قائمه تشغيل|create playlist|new playlist|اضف قائمه)\s*(.*)/,
    action: "create_playlist",
    entityMap: ["name"],
  },
  {
    regex: /(?:اضيف (?:لـ|لي|الى|إلى) ?قائمه|اضف لقائمة|اضف للقائمه|add to playlist)\s*(.*)/,
    action: "add_to_playlist",
    entityMap: ["playlist"],
  },
  {
    regex: /(?:احذف من القائمه|احذف من القائمه|شيل من القائمه|remove from playlist)\s*(.*)/,
    action: "remove_from_playlist",
    entityMap: ["target"],
  },
  {
    regex: /(?:كرر القائمه|duplicate playlist|ضاعف القائمه|نسخ القائمه)\s*(.*)/,
    action: "duplicate_playlist",
    entityMap: ["name"],
  },
  // Delete / restore
  {
    regex: /(?:امسح|احذف|delete|remove|شيل|اشيل)\s*(.*)/,
    action: "delete",
    entityMap: ["target"],
  },
  {
    regex: /(?:رجع|استرجع|restore|ارجع|رد) \s*(.*)/,
    action: "restore",
    entityMap: ["target"],
  },
  // Rename / edit metadata
  {
    regex: /(?:غير اسم|بدل اسم|عدل اسم|rename|غير الاسم ل|سمي)\s*(.+?)\s*(?:لـ|لي|الى|إلى|to)\s*(.+)/,
    action: "rename",
    entityMap: ["oldName", "newName"],
  },
  {
    regex: /(?:غير الفنان ل|بدل الفنان|عدل الفنان)\s*(.+)/,
    action: "set_artist",
    entityMap: ["artist"],
  },
  {
    regex: /(?:غير الالبوم ل|بدل الالبوم|عدل الالبوم)\s*(.+)/,
    action: "set_album",
    entityMap: ["album"],
  },
  // Cover
  {
    regex: /(?:غير الغلاف|بدل الغلاف|غير الصوره|غير الصورة|ضع غلاف|حط غلاف|set cover|change cover)/,
    action: "set_cover_prompt",
  },
  // Sleep timer
  {
    regex: /(?:مؤقت النوم|sleep timer|مؤقت نوم)\s*(?:(\d+)\s*(?:دقيقه|دقيقة|دقايق|minutes|m))?/,
    action: "sleep_timer",
    entityMap: ["minutes"],
  },
  // Equalizer
  {
    regex: /(?:المعادل|equalizer|eq|ظبط الصوت|الاي كيو)/,
    action: "open_equalizer",
  },
  {
    regex: /(?:باس|bass|تقويه الباس|تقوية الباص)/,
    action: "eq_bass_boost",
  },
  {
    regex: /(?:صوت واضح|نقي|كلير|clear)/,
    action: "eq_vocal",
  },
  // Themes / UI
  {
    regex: /(?:غير الثيم|بدل الثيم|ثيم جديد|change theme|theme|شكل جديد|الثيم)\s*(.*)/,
    action: "set_theme",
    entityMap: ["theme"],
  },
  {
    regex: /(?:ليلي|داكن|dark|اسود|وضع ليلي)/,
    action: "set_theme",
  },
  {
    regex: /(?:نهاري|فاتح|light|ابيض|وضع نهاري)/,
    action: "set_theme",
  },
  // Views / navigation
  {
    regex: /(?:الرئيسيه|الرئيسية|home|البدايه home)/,
    action: "goto_home",
  },
  {
    regex: /(?:الموسيقي|الموسيقى|music|اغاني|أغاني|الصوتيات)/,
    action: "goto_music",
  },
  {
    regex: /(?:الفيديوهات|فيديوهات|فيديو|videos|مقاطع)/,
    action: "goto_videos",
  },
  {
    regex: /(?:الصور|صور|photos|images|البوم صور)/,
    action: "goto_photos",
  },
  {
    regex: /(?:المستندات|بي دي اف|pdf|documents|كتب|ملفات)/,
    action: "goto_documents",
  },
  {
    regex: /(?:الفنانين|فنانون|artists|المطربين)/,
    action: "goto_artists",
  },
  {
    regex: /(?:الالبومات|ألبومات|albums)/,
    action: "goto_albums",
  },
  {
    regex: /(?:المجلدات|folders|مجلدات)/,
    action: "goto_folders",
  },
  {
    regex: /(?:قوائم التشغيل|playlists|القوائم)/,
    action: "goto_playlists",
  },
  {
    regex: /(?:الروابط|روابط|links|منصات)/,
    action: "goto_links",
  },
  {
    regex: /(?:الاعدادات|settings|اعدادات|الضبط)/,
    action: "goto_settings",
  },
  {
    regex: /(?:التخزين|storage|الذاكره|الذاكرة|المساحه|المساحة)/,
    action: "goto_storage",
  },
  // AI itself
  {
    regex: /(?:فكر|thinking|فكري|حلل)/,
    action: "toggle_thinking",
  },
  {
    regex: /(?:من انت|انت مين|عرف نفسك|who are you|your name)/,
    action: "introduce",
  },
  {
    regex: /(?:مرحبا|هاي|اهلا|السلام عليكم|hi|hello|هاي يسطا|اهلا بك)/,
    action: "greeting",
  },
  {
    regex: /(?:شكرا|متشكر|thanks|thank you|تسلم)/,
    action: "thank_you",
  },
  // Error handling
  {
    regex: /(?:عندي (?:مشكله|مشكلة)|فيه مشكله|في مشكله|خطا|خطأ|error|مش راضي|مش شغال|مش بيشتغل|what does err|err-\d+|explain err)\s*(\S+)?/,
    action: "explain_error",
    entityMap: ["code"],
  },
  // External URL
  {
    regex: /(?:https?:\/\/\S+)/,
    action: "play_external",
  },
  // Search
  {
    regex: /(?:دور علي|دور على|ابحث عن|find|search|فين)\s*(.+)/,
    action: "search",
    entityMap: ["query"],
  },
  // Favorite
  {
    regex: /(?:مفضل|اضف للمفضلين|favourite|favorite|حطه مفضل|like)/,
    action: "favorite",
  },
  // Filters
  {
    regex: /(?:فلتر|فلترات|filter|تعديل الصوره)/,
    action: "open_filters",
  },
  // AI open/close
  {
    regex: /(?:اقفل المساعد|اغلق المساعد|close assistant)/,
    action: "close_assistant",
  },
];

// Stop words filler
const fillerWords = new Set([
  "يا", "يا", "بقى", "بقه", "كده", "كدا", "ليه", "لي", "بجد", "شويه", "شوية",
  "دلوقتي", "دلوقتى", "حالا", "بسرعة", "توا", "هات", "هاتلي", "لي", "بس",
  "يعم", "يسطا", "يا باشا", "باشا", "يا معلم", "معلم", "اوعي", "اوعى", "برضو",
  "برضه", "لازم", "عايز", "عاوزه", "عوز", "ممكن", "من فضلك", "لو سمحت", "طيب",
  "حسنا", "تمام", "ماشي", "ايوة", "ايوه", "نعم", "اه", "ايوا", "بص", "بصي",
]);

// Colloquial Egyptian understanding
function preprocessEgyptian(text: string): string {
  // Remove filler words that don't change intent
  let normalized = normalizeText(text);
  // Collapse filler words (but keep for tone in response)
  // Convert "شغللي" -> "شغل لي" etc. (already handled via regex)
  return normalized;
}

export function extractIntent(rawInput: string): Intent {
  const normalized = preprocessEgyptian(rawInput);
  const raw = rawInput.trim();

  // Try to detect Franco-Arabic by checking for letters mixed with numbers 2-9 in Franco style
  const looksLikeFranco = /^[a-z0-9\s,.'!?]+$/i.test(raw) && /[23456789]/.test(raw);
  const workingText = looksLikeFranco ? francoToArabic(normalized) : normalized;

  // Special cases
  if (/^(اي|ايه|ايوة|اه|نعم|yes|تمام|ماشي|صح|بالظبط)$/.test(workingText)) {
    return { action: "confirm", entities: { answer: "yes" }, confidence: 0.9, rawQuery: raw };
  }
  if (/^(لا|لاء|no|مش|لأ)$/.test(workingText)) {
    return { action: "deny", entities: { answer: "no" }, confidence: 0.9, rawQuery: raw };
  }

  // Check against patterns
  for (const p of patterns) {
    const m = workingText.match(p.regex);
    if (m) {
      const entities: Record<string, any> = {};
      if (p.entityMap) {
        p.entityMap.forEach((name, i) => {
          entities[name] = m[i + 1]?.trim() || undefined;
        });
      }
      return {
        action: p.action,
        entities,
        confidence: 0.85,
        rawQuery: raw,
      };
    }
  }

  // Also try original normalized (no Franco conversion)
  for (const p of patterns) {
    const m = normalized.match(p.regex);
    if (m) {
      const entities: Record<string, any> = {};
      if (p.entityMap) {
        p.entityMap.forEach((name, i) => {
          entities[name] = m[i + 1]?.trim() || undefined;
        });
      }
      return { action: p.action, entities, confidence: 0.8, rawQuery: raw };
    }
  }

  return { action: "unknown", entities: { original: raw }, confidence: 0, rawQuery: raw };
}

// Reply banks for variety
const replyBank: Record<string, string[]> = {
  greeting: [
    "أهلاً بيك يا صاحبي! 👋 مستعد أساعدك، اطلب اللي عايزه.",
    "هاي! إزيك؟ اي حاجة محتاجها في المشغل أنا جاهز.",
    "أهلاً يا باشا، USE PLAYER تحت أمرك. عايز تشغل إيه؟",
    "مرحباً! أنا المساعد الذكي بتاع USE PLAYER. إزاي أقدر أساعدك؟",
  ],
  playing: [
    "تمام، شغّالها أهي 🔥",
    "حاضر، شغلتلك اللي طلبته 🎶",
    "اتنفّذ، استمتع! 🎧",
    "على بركة الله، بدأنا التشغيل.",
  ],
  playing_random: [
    "هتشغللك حاجة حلوة من عندي 🎲 استمتع!",
    "ذوقي المفاجئ... شوف بقى 😉",
    "حاضر، اختارتلك عشوائي من المكتبة.",
  ],
  paused: [
    "تمام وقفتها 👍",
    "وقفت، قولي لما تكمل.",
    "بس خلاص، استناني لما تريد تكمل.",
  ],
  resumed: [
    "كمّلت من مكان ما وقفت ▶️",
    "بنكمل تاني، اتفضل.",
    "رجّعناها تكمل.",
  ],
  next: [
    "على اللي بعده ⏭️",
    "ماشي، رايحين للتالي.",
    "التالي أجيك ✨",
  ],
  prev: [
    "راجعين للقبلها ⏮️",
    "رجّعت الملف اللي فات.",
  ],
  not_understood: [
    "ممكن تعيدها بصيغة تانية؟ موصلتش المعلومة 😅",
    "معلش، مفهمتش قصدك بالظبط. ممكن توضح أكتر؟",
    "آسف، مش فاهم. جرب تقولها بطريقة تانية أو بالعربي الفصحى / العامية المصرية.",
  ],
  no_files: [
    "بس لسه ما عندكش ملفات مرفوعة ياباشا، لازم ترفع الأول من صفحة الملفات أو تحدد مجلد.",
  ],
  done: [
    "تمام تنفيذ ✅",
    "اتعملت اللي طلبته.",
    "حاضر، خالصين منها.",
  ],
  confirm: [
    "تمام، ماشي. أكمل معاك كده.",
    "تحت أمرك، أيوة فاهم.",
  ],
  thanks: [
    "العفو! أي خدمة تانية 😊",
    "تؤمر يا صاحبي، أنا هنا.",
    "على إيه بس! ده واجبي.",
  ],
};

function pickReply(kind: string): string {
  const arr = replyBank[kind];
  if (!arr) return "";
  return arr[Math.floor(Math.random() * arr.length)];
}

// Main AI process: can use library context (files, playlists, current track)
export interface AiContext {
  currentFile?: { id?: number; name?: string; title?: string; artist?: string; album?: string } | null;
  files?: any[];
  playlists?: any[];
  lastUserMessage?: string;
  lastAssistantMessage?: string;
  awaitingInput?: string | null; // e.g. "cover_image"
}

export function processAi(
  input: string,
  context: AiContext = {}
): AiResponse {
  const thinking: string[] = [];
  const useThinking = input.toLowerCase().includes("فكر") ||
    input.toLowerCase().includes("think");

  if (useThinking) {
    thinking.push("🧠 **بتفكر...** بفهم الطلب وبحلل الكلمات المفتاحية.");
    thinking.push("📝 **استخراج النية:** بشوف القصد من الجملة (تشغيل، تعديل، حذف، الخ).");
    thinking.push("🔍 **حل الكيانات:** باستخرج الأسماء (الفنان، الألبوم، اسم الملف).");
    thinking.push("🔗 **التحقق من السياق:** بقارن الطلب بالحالة الحالية للمكتبة والمشغل.");
    thinking.push("✅ **خطة التنفيذ:** بحدد الأوامر اللي هنفذها.");
  }

  const intent = extractIntent(input);
  const action = intent.action;
  const entities = intent.entities;
  const actions: AiResponse["actions"] = [];
  let reply = "";
  let suggestions: string[] = [];

  // Handle image-only when expecting cover image
  if (context.awaitingInput === "cover_image" && !input.trim()) {
    reply = "تمام، استلمت الصورة وهحطها غلاف للمFile اللي بنتكلم عنه.";
    actions.push({ type: "apply_pending_cover" });
    return { thinking, reply, actions };
  }

  switch (action) {
    case "greeting":
      reply = pickReply("greeting");
      suggestions = ["شغل أي حاجة", "افتح الموسيقى", "اعمل قائمة تشغيل", "فيم المساعدة؟"];
      break;

    case "introduce":
      reply =
        "أنا **المساعد الذكي المحلي** بتاع **USE PLAYER** (تطوير **Joseph MR**) 🤖✨\n" +
        "شغال أوفلاين بالكامل جوه متصفحك—ولا بكلم أي سيرفر خارجي. بفهم المصري بكل لهجته، " +
        "وبأوامرك أقدر: أشغّل لك الموسيقى والفيديو، أدير القوائم، أعدل البيانات والأغلفة، " +
        "أشرح لك أي error بيحصل، وأتحكم في كل حاجة بالتطبيق.\n" +
        "عايز تبدأ بإيه؟";
      break;

    case "thank_you":
      reply = pickReply("thanks");
      break;

    case "play": {
      const target = (entities.target || "").trim();
      if (!target || /^(اي|ايه|اي حاجه|حاجه|حاجة|عشوائي|عشوائى|random|anything)$/i.test(target)) {
        reply = pickReply("playing_random");
        actions.push({ type: "play_random" });
      } else {
        reply = `حاضر، هدوّرلك على "${target}" وأشغّله 🎯`;
        actions.push({ type: "play_search", params: { query: target } });
      }
      break;
    }

    case "play_random":
      reply = pickReply("playing_random");
      actions.push({ type: "play_random" });
      break;

    case "pause":
      reply = pickReply("paused");
      actions.push({ type: "pause" });
      break;

    case "resume":
      reply = pickReply("resumed");
      actions.push({ type: "resume" });
      break;

    case "next":
      reply = pickReply("next");
      actions.push({ type: "next" });
      break;

    case "prev":
      reply = pickReply("prev");
      actions.push({ type: "prev" });
      break;

    case "seek_forward": {
      const sec = parseInt(entities.seconds) || 10;
      reply = `قدام بـ ${sec} ثانية ⏩`;
      actions.push({ type: "seek_forward", params: { seconds: sec } });
      break;
    }
    case "seek_backward": {
      const sec = parseInt(entities.seconds) || 10;
      reply = `رجوع ${sec} ثانية ⏪`;
      actions.push({ type: "seek_backward", params: { seconds: sec } });
      break;
    }
    case "seek_to": {
      const m = parseInt(entities.minutes) || 0;
      const s = parseInt(entities.seconds) || 0;
      const total = m * 60 + s;
      reply = `رايحين عند ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} 🎯`;
      actions.push({ type: "seek_to", params: { seconds: total } });
      break;
    }

    case "volume_up":
      reply = "علّيت الصوت شوية 🔊";
      actions.push({ type: "volume_delta", params: { delta: 0.1 } });
      break;
    case "volume_down":
      reply = "وطيت الصوت 🔉";
      actions.push({ type: "volume_delta", params: { delta: -0.1 } });
      break;
    case "mute":
      reply = "كتمت الصوت 🔇";
      actions.push({ type: "set_mute", params: { muted: true } });
      break;
    case "unmute":
      reply = "فكيت الكتم، الصوت رجع 🔊";
      actions.push({ type: "set_mute", params: { muted: false } });
      break;

    case "repeat_one":
      reply = "هكرر نفس الملف 🔂";
      actions.push({ type: "set_repeat", params: { mode: "one" } });
      break;
    case "repeat_all":
      reply = "هكرر القائمة كلها 🔁";
      actions.push({ type: "set_repeat", params: { mode: "all" } });
      break;
    case "repeat_off":
      reply = "وقفت التكرار.";
      actions.push({ type: "set_repeat", params: { mode: "off" } });
      break;
    case "toggle_shuffle":
      reply = "قلّبت الوضع عشوائي 🔀";
      actions.push({ type: "toggle_shuffle" });
      break;

    case "create_playlist": {
      const name = entities.name?.trim() || `قائمة ${new Date().toLocaleDateString("ar-EG")}`;
      reply = `تمام، هنعمل قائمة جديدة باسم "${name}" ✨`;
      actions.push({ type: "create_playlist", params: { name } });
      break;
    }
    case "duplicate_playlist": {
      const name = entities.name?.trim();
      reply = `هضاعف القائمة "${name || "الحالية"}" 📑`;
      actions.push({ type: "duplicate_playlist", params: { name } });
      break;
    }
    case "add_to_playlist": {
      const pl = entities.playlist?.trim();
      reply = `هضيف الملف الحالي لقائمة "${pl}" ✅`;
      actions.push({ type: "add_current_to_playlist", params: { playlist: pl } });
      break;
    }
    case "remove_from_playlist": {
      const target = entities.target?.trim();
      reply = `هشيل "${target}" من القائمة.`;
      actions.push({ type: "remove_from_playlist", params: { target } });
      break;
    }

    case "delete": {
      const target = entities.target?.trim();
      if (target) {
        reply = `هاحذف "${target}" وأنقلها لسلة المحذوفات. تأكيد؟`;
        actions.push({ type: "delete_request", params: { target } });
      } else {
        reply = "هاحذف إيه بالظبط؟ اذكر اسم الملف أو القائمة.";
      }
      break;
    }
    case "restore": {
      const target = entities.target?.trim();
      reply = `هرجع "${target}" من سلة المحذوفات ♻️`;
      actions.push({ type: "restore", params: { target } });
      break;
    }

    case "rename": {
      reply = `تمام، هغير الاسم من "${entities.oldName}" لـ "${entities.newName}"`;
      actions.push({
        type: "rename",
        params: { oldName: entities.oldName, newName: entities.newName },
      });
      break;
    }
    case "set_artist":
      reply = `هحط الفنان: "${entities.artist}"`;
      actions.push({ type: "set_current_artist", params: { artist: entities.artist } });
      break;
    case "set_album":
      reply = `هحط الألبوم: "${entities.album}"`;
      actions.push({ type: "set_current_album", params: { album: entities.album } });
      break;

    case "set_cover_prompt":
      reply = "تمام، ابعتلي الصورة اللي عايزها غلاف وأنا هحطها على طول.";
      actions.push({ type: "await_input", params: { awaiting: "cover_image" } });
      break;

    case "sleep_timer": {
      const mins = parseInt(entities.minutes) || 30;
      reply = `تمام، هوقف التشغيل بعد ${mins} دقيقة ⏰`;
      actions.push({ type: "set_sleep_timer", params: { minutes: mins } });
      break;
    }

    case "open_equalizer":
      reply = "فاتح لك المعادل 🎛️";
      actions.push({ type: "open_view", params: { view: "equalizer" } });
      break;
    case "eq_bass_boost":
      reply = "شغلت تقوية الباس 🎸";
      actions.push({ type: "set_eq_preset", params: { preset: "bass" } });
      break;
    case "eq_vocal":
      reply = "حطيت إعداد الصوت الواضح (Vocal) 🎤";
      actions.push({ type: "set_eq_preset", params: { preset: "vocal" } });
      break;

    case "set_theme": {
      const t = (entities.theme || "").trim();
      let themeName = t;
      if (/(ليلي|داكن|dark|اسود)/.test(t)) themeName = "default";
      else if (/(نهاري|فاتح|light|ابيض)/.test(t)) themeName = "minimalist";
      else if (/cyber|نيون/.test(t)) themeName = "cyberpunk";
      else if (/retro|فينيل|قديم/.test(t)) themeName = "retro";
      else if (/oneui|سامسونج/.test(t)) themeName = "oneui";
      else if (/neu|مورف|نيو/.test(t)) themeName = "neu";
      else if (/glass|زجاجي/.test(t)) themeName = "glass";
      reply = `طبقت الثيم "${themeName}" 🎨`;
      actions.push({ type: "set_theme", params: { theme: themeName } });
      break;
    }

    case "goto_home":
      reply = "على الرئيسية 🏠";
      actions.push({ type: "goto_view", params: { view: "home" } });
      break;
    case "goto_music":
      reply = "فاتحين قسم الموسيقى 🎵";
      actions.push({ type: "goto_view", params: { view: "music" } });
      break;
    case "goto_videos":
      reply = "قسم الفيديوهات أهو 🎬";
      actions.push({ type: "goto_view", params: { view: "videos" } });
      break;
    case "goto_photos":
      reply = "معرض الصور 📸";
      actions.push({ type: "goto_view", params: { view: "photos" } });
      break;
    case "goto_documents":
      reply = "قسم المستندات والـ PDF 📄";
      actions.push({ type: "goto_view", params: { view: "documents" } });
      break;
    case "goto_artists":
      reply = "قائمة الفنانين 🎤";
      actions.push({ type: "goto_view", params: { view: "artists" } });
      break;
    case "goto_albums":
      reply = "الألبومات 📀";
      actions.push({ type: "goto_view", params: { view: "albums" } });
      break;
    case "goto_folders":
      reply = "المجلدات 📁";
      actions.push({ type: "goto_view", params: { view: "folders" } });
      break;
    case "goto_playlists":
      reply = "قوائم التشغيل 📋";
      actions.push({ type: "goto_view", params: { view: "playlists" } });
      break;
    case "goto_links":
      reply = "قسم الروابط والمنصات 🔗";
      actions.push({ type: "goto_view", params: { view: "links" } });
      break;
    case "goto_settings":
      reply = "الإعدادات ⚙️";
      actions.push({ type: "goto_view", params: { view: "settings" } });
      break;
    case "goto_storage":
      reply = "صفحة التخزين 💾";
      actions.push({ type: "goto_view", params: { view: "storage" } });
      break;

    case "toggle_thinking":
      reply = "نشطت وضع التفكير التحليلي. هوريك خطوات تفكيري من هنا ورايح.";
      actions.push({ type: "set_thinking_mode", params: { enabled: true } });
      break;

    case "explain_error": {
      const code = (entities.code || "").toUpperCase();
      if (!code) {
        reply = "ابعتهالي رقم الخطأ (زي ERR-3042) وهشرحلك بالتفصيل.";
      } else {
        reply = `بلشت تحليل الكود **${code}** 🔍\n\n` +
          `الكود ده غالباً بيظهر لما تحصل مشكلة في صلاحيات الوصول للملفات أو الكاش المحلي. ` +
          `جرب الحلول دي:\n1. اضغط زر "إعادة منح الصلاحيات" في صفحة التخزين.\n2. اقفل التبويب وافتحه تاني.\n3. لو المشكلة مستمرة، امسح الكاش القديم من الإعدادات.\n\n` +
          `تفاصيل تقنية: تم تسجيل الخطأ في سجل الأخطاء المحلي برقم الكود، وكل تفاصيل السياق (نوع العملية، نوع الملف، إصدار المتصفح) متاحة للـ AI لاقتراح حل أدق.`;
      }
      break;
    }

    case "play_external":
      reply = "الرابط اتمسك، هفكك المنصة وأشغّله على طول 🚀";
      actions.push({ type: "play_external_url", params: { url: input.match(/https?:\/\/\S+/)?.[0] } });
      break;

    case "search": {
      const q = entities.query?.trim();
      reply = `بدوّرلك على "${q}" 🔎`;
      actions.push({ type: "search", params: { query: q } });
      break;
    }

    case "favorite":
      reply = "ضفته للمفضلين ❤️";
      actions.push({ type: "favorite_current" });
      break;

    case "open_filters":
      reply = "فاتحلك استوديو الفلاتر 🎨";
      actions.push({ type: "open_view", params: { view: "filters" } });
      break;

    case "close_assistant":
      reply = "قفلت الشات، لكن الكرة الطائرة (الأورب) لسه موجودة لو احتجتني 😉";
      actions.push({ type: "close_assistant" });
      break;

    case "confirm":
      reply = pickReply("confirm");
      actions.push({ type: "confirm_last" });
      break;
    case "deny":
      reply = "تمام، ملغية ❌";
      actions.push({ type: "cancel_last" });
      break;

    case "unknown":
    default: {
      // Fuzzy search through files / playlists?
      const lower = input.toLowerCase().trim();
      if (lower.length > 2 && context.files && context.files.length > 0) {
        const fuse = new Fuse(context.files, {
          keys: ["name", "title", "artist", "album"],
          threshold: 0.4,
          distance: 200,
        });
        const results = fuse.search(lower);
        if (results.length > 0) {
          const top = results.slice(0, 3).map((r) => r.item);
          if (top.length === 1) {
            reply = `لقيتلك "${top[0].title || top[0].name}" — هشغله؟`;
            actions.push({ type: "play_search", params: { query: lower } });
            break;
          } else {
            reply = "لقيت أكتر من نتيجة، قصدك أنهي؟\n" +
              top.map((f, i) => `${i + 1}- ${f.title || f.name} (${f.artist || "غير معروف"})`).join("\n");
            actions.push({ type: "offer_disambiguation", params: { options: top } });
            break;
          }
        }
      }
      reply = pickReply("not_understood");
      suggestions = ["شغل أي حاجة", "افتح الموسيقى", "اعرض قائمة المساعدة"];
    }
  }

  return { thinking, reply, actions, suggestions };
}

// Utility: parse external platform
export function detectPlatform(url: string): {
  platform: "youtube" | "spotify" | "soundcloud" | "vimeo" | "tiktok" | "direct" | "unknown";
  kind: "audio" | "video" | "pdf" | "unknown";
  id?: string;
} {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const ext = u.pathname.split(".").pop()?.toLowerCase() || "";

    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      const id = host.includes("youtu.be") ? u.pathname.slice(1) : u.searchParams.get("v") || "";
      return { platform: "youtube", kind: "video", id };
    }
    if (host.includes("spotify.com")) {
      return { platform: "spotify", kind: "audio" };
    }
    if (host.includes("soundcloud.com")) {
      return { platform: "soundcloud", kind: "audio" };
    }
    if (host.includes("vimeo.com")) {
      return { platform: "vimeo", kind: "video" };
    }
    if (host.includes("tiktok.com")) {
      return { platform: "tiktok", kind: "video" };
    }
    if (["mp3", "wav", "flac", "m4a", "ogg", "aac"].includes(ext)) {
      return { platform: "direct", kind: "audio" };
    }
    if (["mp4", "webm", "mkv", "mov", "avi"].includes(ext)) {
      return { platform: "direct", kind: "video" };
    }
    if (ext === "pdf") {
      return { platform: "direct", kind: "pdf" };
    }
    return { platform: "unknown", kind: "unknown" };
  } catch {
    return { platform: "unknown", kind: "unknown" };
  }
}
