'use strict';

const { Events, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { fetchVersion } = require('./ui');

const GHOST_PURPLE = 0x8b5cf6;
const VERSION_CACHE_MS = 10 * 60 * 1000;
const DEFAULT_COOLDOWN_MS = 15 * 1000;
const DEFAULT_MAX_LEN = 350;

const TR_CHARS = /[çğıöşüÇĞİÖŞÜ]/;
const TR_WORDS =
  /\b(nasil|nerede|nerde|nereden|nerden|indir|indirme|indiririm|indirilir|indirdim|varmi|var|yok|guvenli|guvenilir|virustu|viruslu|hile|kurulum|kurulur|kurarim|kurdum|yukledim|acilmiyor|calismiyor|calisiyor|cokuyor|hata|kasma|kasiyor|ucretsiz|bedava|parali|hesap|pelerin|kozmetik|surum|surumler|telefon|telefona|telefondan|mobil|mobilde|yardim|destek|merhaba|selam|hangi|nedir|neden|niye|lutfen|degil|icin|yer|yermiyim|miyim|muyum|mı|mi|mu|mü|siyah|ekran|acilir|tus|sag|artar|artirma|arttirma|calisir|acik|kaynak|calar|zarar|bilgisayar|uyari|uyarisi|verdi|veriyor|diyor|yapiyor|oluyor|oldu|girmiyor|baglanmiyor)\b/i;
const EN_WORDS =
  /\b(is|it|this|are|safe|virus|trojan|malware|keylogger|stealer|rat|how|to|do|can|where|download|install|get|link|free|paid|cracked|crack|offline|premium|account|ban|bannable|banned|cheat|cheats|hack|legit|open|menu|hud|mods|cape|cosmetic|cosmetics|right|shift|fps|boost|lag|lagging|sodium|vulkan|shader|shaders|version|versions|support|supported|android|mobile|ios|mac|linux|windows|crash|crashing|error|not|working|opening|wont|black|screen|help|smartscreen|defender|antivirus|source|code)\b/i;

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s.'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectLang(raw, defaultLang = 'tr') {
  const text = String(raw || '');
  if (TR_CHARS.test(text)) return 'tr';
  const norm = normalize(text);
  const hasTr = TR_WORDS.test(norm);
  const hasEn = EN_WORDS.test(norm);
  if (hasTr && !hasEn) return 'tr';
  if (hasEn && !hasTr) return 'en';
  if (hasTr && hasEn) {
    const trHits = (norm.match(new RegExp(TR_WORDS.source, 'gi')) || []).length;
    const enHits = (norm.match(new RegExp(EN_WORDS.source, 'gi')) || []).length;
    return trHits >= enHits ? 'tr' : 'en';
  }
  return defaultLang === 'en' ? 'en' : 'tr';
}

function shortDiscord(url) {
  return String(url || 'https://discord.gg/eq74zWZfkz')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

const RULES = [
  {
    id: 'security',
    patterns: [
      /\b(virus|viruslu|virustotal|virustotal|trojan|truva|rat|malware|keylog|keylogger|stealer|grabber|token\s*grabber|token\s*logger|token\s*stealer|backdoor|arka\s*kapi|ransomware|spyware|adware|miner|mining|malicious|scam|zararli|tehlikeli)\b/i,
      /\b(smart\s*screen|smartscreen|defender|antivirus|anti\s*virus|false\s*positive|uyari\s*veriyor|sertifika|bilgisayara\s*zarar)\b/i,
      /\b(guvenli\s*mi(dir)?|guvenilir\s*mi(dir)?|is\s*(it|this|ghost\s*client)?\s*safe|safe\s*to\s*(use|download)|legit\??)\b/i,
      /\b(hile\s*(mi|varmi|var|icerir|sayilir)|ban\s*(yer[a-z]*|riski|sebep|atar[a-z]*|yiy[a-z]*)|bannable|get\s*banned|is\s*it\s*a?\s*cheat|cheats?\s*in)\b/i,
      /\b(hesap\s*calar|sifre\s*calar|steal\s*(account|password|token)|acik\s*kaynak|open\s*source|kaynak\s*kodu|source\s*code)\b/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '🛡️ GhostClient — Security & Server Safety'
            : '🛡️ GhostClient — Güvenlik & Sunucu Kuralları',
        )
        .setDescription(
          lang === 'en'
            ? [
                '✅ **No Cheats:** GhostClient only provides FPS optimization (Sodium & Vulkan), visual HUD modules, and 3D cosmetics — completely legit and server-safe.',
                '✅ **Windows SmartScreen Warning:** Because we are an independent free project, Windows may show a certificate warning on first launch (*More info → Run anyway*).',
                '✅ **Transparent & Open Source:** All releases are published under **GNU GPL-3.0** directly on our official website and GitLab. Your account credentials never leave your device.',
              ].join('\n')
            : [
                '✅ **Hile İçermez:** GhostClient sadece FPS optimizasyonu (Sodium & Vulkan), görsel HUD modları ve 3D kozmetikler sunar; sunucularda yasaklanmaya sebep olacak hile içermez.',
                '✅ **Windows SmartScreen Uyarısı:** Bağımsız ve ücretsiz bir proje olduğumuz için Windows ilk açılışta sertifika uyarısı gösterebilir (*Ek bilgi → Yine de çalıştır* diyebilirsin).',
                '✅ **Şeffaf & Açık Kaynak:** Tüm sürümler **GNU GPL-3.0** açık kaynak lisansıyla doğrudan resmi web sitemiz ve GitLab üzerinden yayınlanır; şifre veya hesap bilgilerin cihazından dışarı çıkmaz.',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Official Website' : 'Resmi Web Sitesi')
          .setEmoji('🌐')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.site),
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Open Source (GitLab)' : 'Açık Kaynak (GitLab)')
          .setEmoji('📂')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.gitlab),
      );

      return { embeds: [embed], components: [row] };
    },
  },
  {
    id: 'download',
    patterns: [
      /\b(nasil\s*indir[a-z]*|nereden\s*indir[a-z]*|nerden\s*indir[a-z]*|indirme\s*link[a-z]*|indir\s*link[a-z]*|link\s*(at|ver|varmi|var\s*mi)|setup\s*link|exe\s*link|apk\s*link)\b/i,
      /\b(how\s*(to|do\s*i)\s*(download|install|get)|where\s*(to|can\s*i)\s*(download|get)|download\s*link|install\s*ghost|get\s*ghost\s*client)\b/i,
      /\b(nasil\s*(kurulur|kurarim|yuklenir|yuklerim)|kurulum\s*nasil|ghost\s*client\s*indir[a-z]*|ghostclient\s*indir[a-z]*|windows\s*indir[a-z]*|android\s*indir[a-z]*|mobil\s*indir[a-z]*|telefona\s*indir[a-z]*|telefondan\s*indir[a-z]*|linux\s*indir[a-z]*)\b/i,
      /^(indir|download|link|site\s*linki|kurulum)\??$/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '⬇️ GhostClient — How to Download?'
            : '⬇️ GhostClient — Nasıl İndirilir?',
        )
        .setDescription(
          lang === 'en'
            ? [
                'Download the official installer from the buttons below and jump in-game in seconds:',
                '',
                '1. Click the `Download Windows` or `Download Android` button.',
                '2. Run the installer and set up **GhostClient**.',
                '3. Sign in with a **Microsoft** or **offline account** and click **LAUNCH GAME**!',
              ].join('\n')
            : [
                'Aşağıdaki butonlardan resmi kurulum dosyasını indirip saniyeler içinde oyuna girebilirsin:',
                '',
                '1. `Windows İndir` veya `Android İndir` butonuna tıkla.',
                '2. Kurulum dosyasını çalıştırıp **GhostClient**\'ı kur.',
                '3. **Microsoft** veya **çevrimdışı hesapla** giriş yapıp **OYUNU BAŞLAT**\'a bas!',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      if (ctx.logoUrl) embed.setThumbnail(ctx.logoUrl);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Download Windows' : 'Windows İndir')
          .setEmoji('⬇️')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.windows),
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Download Android' : 'Android İndir')
          .setEmoji('📱')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.android),
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Official Website' : 'Resmi Web Sitesi')
          .setEmoji('🌐')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.site),
      );

      return { embeds: [embed], components: [row] };
    },
  },
  {
    id: 'account',
    patterns: [
      /\b(ucretsiz\s*mi|bedava\s*mi|parali\s*mi|ucretli\s*mi|is\s*(it|this|ghost\s*client)?\s*free|free\s*to\s*(use|play)|does\s*it\s*cost)\b/i,
      /\b(premium\s*(gerekli|lazim|sart|olmadan|varmi|var\s*mi)|orijinal\s*(hesap|minecraft)|crack|cracked|cevrimdisi\s*hesap|offline\s*account|no\s*premium|without\s*premium|microsoft\s*(hesabi|account))\b/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '👤 GhostClient — Free & Account Support'
            : '👤 GhostClient — Ücretsiz Kullanım & Hesaplar',
        )
        .setDescription(
          lang === 'en'
            ? [
                '✅ **100% Free & Ad-Free:** GhostClient is completely free with no hidden subscriptions.',
                '✅ **Microsoft & Offline Accounts:** You can sign in with your official Microsoft account or play with an offline account.',
                '✅ **Local Security:** Account data stays strictly on your own device.',
              ].join('\n')
            : [
                '✅ **%100 Ücretsiz & Reklamsız:** GhostClient tamamen ücretsizdir, gizli abonelik veya reklam içermez.',
                '✅ **Microsoft & Çevrimdışı Hesap:** İster orijinal Microsoft hesabınla ister çevrimdışı (offline) hesapla giriş yapabilirsin.',
                '✅ **Yerel Güvenlik:** Hesap bilgilerin yalnızca kendi cihazında saklanır.',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      return { embeds: [embed] };
    },
  },
  {
    id: 'hud',
    patterns: [
      /\b(menu\s*nasil\s*acilir|mod\s*menu|hud\s*(nasil|editor|ayar)|sag\s*shift|right\s*shift|hangi\s*tus|open\s*(the\s*)?(menu|hud|mods)|how\s*to\s*open\s*(menu|hud|mods))\b/i,
      /\b(pelerin\s*(nasil|nereden|nerden|degistir[a-z]*|ekle[a-z]*|al[a-z]*)|cape\s*(how|change|get|free)|how\s*to\s*(get|change)\s*cape|kozmetik|cosmetics?|keystrokes)\b/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '🎮 GhostClient — In-Game Menu, HUD & Capes'
            : '🎮 GhostClient — Oyun İçi Menü, HUD & Pelerinler',
        )
        .setDescription(
          lang === 'en'
            ? [
                '⌨️ **Open Menu:** Press **`Right Shift`** in-game to open **Ghost Settings**, 24 built-in modules (FPS, CPS, Keystrokes, Ping, Zoom, Full Bright, Auto Sprint), and the drag-and-resize **HUD Editor**.',
                '🧥 **Live Capes & Cosmetics:** Capes added in the launcher sync automatically to the in-game **Cosmetics** menu — switch live without restarting.',
                '👻 **TAB Badge:** Every GhostClient player shows the custom Ghost badge in the TAB list on all servers.',
              ].join('\n')
            : [
                '⌨️ **Menüyü Açma:** Oyun içindeyken **`Sağ Shift`** tuşuna basarak **Ghost Settings**, 24 dahili modül (FPS, CPS, Keystrokes, Ping, Zoom, Full Bright, Auto Sprint) ve sürükle-bırak **HUD Editor**\'ü açabilirsin.',
                '🧥 **Canlı Pelerin & Kozmetik:** Launcher\'dan eklediğin pelerinler oyun içi **Cosmetics** menüsüne anında gelir; oyunu kapatmadan tek tıkla değiştirebilirsin.',
                '👻 **TAB İkonu:** Hangi sunucuya girersen gir, GhostClient kullanan oyuncuların yanında özel Ghost logosu görünür.',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      return { embeds: [embed] };
    },
  },
  {
    id: 'fps',
    patterns: [
      /\b(sodium\s*(mu|or|vs)\s*vulkan|vulkan\s*(mu|or|vs)\s*sodium)\b/i,
      /\b(fps\s*(nasil\s*artar|artirma|arttirma|boost|dusuk|az)|cok\s*kasiyor|kasma\s*sorunu|low\s*fps|lagging|fps\s*drop)\b/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '⚡ GhostClient — FPS Optimization (Sodium vs Vulkan)'
            : '⚡ GhostClient — FPS Optimizasyonu (Sodium & Vulkan)',
        )
        .setDescription(
          lang === 'en'
            ? [
                '🔹 **Sodium Pack:** Best if you want **shaders** (Iris), high FPS, and maximum compatibility with all mods and servers.',
                '🔹 **Vulkan Pack:** Best for **maximum raw PvP FPS** and the lowest possible frame latency.',
                '🔹 **Auto G1GC Tuning:** GhostClient automatically optimizes JVM memory and uses zero launcher GPU while you are in-game.',
              ].join('\n')
            : [
                '🔹 **Sodium Paketi:** **Shader** (Iris) kullanacaksan veya tüm modlarla maksimum uyumluluk istiyorsan Sodium\'u seç.',
                '🔹 **Vulkan Paketi:** En yüksek ham **PvP FPS**\'i ve en düşük gecikme için Vulkan motorunu seç.',
                '🔹 **Otomatik G1GC:** GhostClient bellek ayarlarını otomatik optimize eder ve oyun açıkken arka planda GPU tüketmez.',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      return { embeds: [embed] };
    },
  },
  {
    id: 'versions',
    patterns: [
      /\b(hangi\s*surum[a-z]*|supported\s*version[a-z]*|which\s*version[a-z]*|what\s*version[a-z]*|desteklenen\s*surum[a-z]*)\b/i,
      /\b(android\s*(varmi|var\s*mi|destegi)|telefonda\s*calisir\s*mi|mobilde\s*(varmi|var\s*mi)|ios\s*(varmi|var\s*mi)|iphone|mac\s*(varmi|var\s*mi)|macos)\b/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '📦 GhostClient — Supported Platforms & Versions'
            : '📦 GhostClient — Desteklenen Sürümler & Platformlar',
        )
        .setDescription(
          lang === 'en'
            ? [
                '🖥️ **PC:** Windows 10/11 (x64) & Linux — built-in Ghost Mod & HUD Editor for **1.21 – 1.21.11** (plus custom profiles).',
                '📱 **Mobile:** **Android (.apk)** Liquid Glass edition with automatic Fabric FPS & Simple Voice Chat installer.',
                'ℹ️ iOS and macOS are not officially supported at this time.',
              ].join('\n')
            : [
                '🖥️ **PC:** Windows 10/11 (x64) ve Linux — **1.21 – 1.21.11** için dahili Ghost Mod & HUD Editor (ve özel profiller).',
                '📱 **Mobil:** **Android (.apk)** Liquid Glass sürümü, otomatik Fabric FPS ve Simple Voice Chat kurucusuyla birlikte.',
                'ℹ️ iOS ve macOS şu an için resmi olarak desteklenmemektedir.',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Download Windows' : 'Windows İndir')
          .setEmoji('⬇️')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.windows),
        new ButtonBuilder()
          .setLabel(lang === 'en' ? 'Download Android' : 'Android İndir')
          .setEmoji('📱')
          .setStyle(ButtonStyle.Link)
          .setURL(ctx.android),
      );

      return { embeds: [embed], components: [row] };
    },
  },
  {
    id: 'troubleshoot',
    patterns: [
      /\b(acilmiyor|oyun\s*acilmiyor|cokuyor|oyun\s*cokuyor|siyah\s*ekran|java\s*hatasi|hata\s*veriyor|calismiyor|kurulamiyor)\b/i,
      /\b(not\s*opening|won'?t\s*open|doesn'?t\s*open|not\s*working|game\s*crash|crashing|black\s*screen|java\s*error|can'?t\s*install)\b/i,
    ],
    build(lang, ctx) {
      const footer =
        lang === 'en'
          ? `GhostClient Auto Support · ${ctx.discordShort}`
          : `GhostClient Otomatik Destek · ${ctx.discordShort}`;
      const embed = new EmbedBuilder()
        .setColor(GHOST_PURPLE)
        .setTitle(
          lang === 'en'
            ? '🔧 GhostClient — Quick Troubleshooting'
            : '🔧 GhostClient — Hızlı Sorun Giderme',
        )
        .setDescription(
          lang === 'en'
            ? [
                '1. **SmartScreen / Antivirus:** Click *More info → Run anyway* or allow GhostClient in Windows Defender.',
                '2. **Vulkan Crash / Black Screen:** Update your GPU drivers or switch your profile engine to **Sodium**.',
                '3. **RAM Allocation:** Make sure you allocate at least **2–4 GB** RAM in launcher settings.',
                '4. Still stuck? Open a **Support Ticket** with a screenshot of the error so staff can help!',
              ].join('\n')
            : [
                '1. **SmartScreen / Antivirüs:** *Ek bilgi → Yine de çalıştır* de veya Windows Defender\'da GhostClient\'a izin ver.',
                '2. **Vulkan Çökmesi / Siyah Ekran:** Ekran kartı sürücünü güncelle veya profil motorunu **Sodium** olarak değiştir.',
                '3. **RAM Ayarı:** Launcher ayarlarından en az **2–4 GB** RAM ayrıldığından emin ol.',
                '4. Sorun devam ediyorsa hatanın ekran görüntüsüyle **Destek Talebi (Ticket)** açabilirsin!',
              ].join('\n'),
        )
        .setFooter({ text: footer });

      return { embeds: [embed] };
    },
  },
];

function matchRule(rawContent) {
  const norm = normalize(rawContent);
  if (!norm) return null;
  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(norm))) return rule;
  }
  return null;
}

function attach(client, config) {
  const cfg = config.faqAuto || {};
  if (cfg.enabled === false) return;
  if (client.isPrimary === false) return;

  const cooldownMs = Math.max(3, Number(cfg.cooldownSeconds) || DEFAULT_COOLDOWN_MS / 1000) * 1000;
  const maxLen = Math.max(50, Number(cfg.maxMessageLength) || DEFAULT_MAX_LEN);
  const cooldowns = new Map();

  let versionCache = { data: null, fetchedAt: 0 };
  async function getLatestVersion() {
    const now = Date.now();
    if (versionCache.data && now - versionCache.fetchedAt < VERSION_CACHE_MS) {
      return versionCache.data;
    }
    const fresh = await fetchVersion(config).catch(() => null);
    if (fresh) versionCache = { data: fresh, fetchedAt: now };
    return versionCache.data;
  }

  client.on(Events.MessageCreate, async (message) => {
    try {
      if (!message.inGuild() || message.author.bot) return;
      if (config.guildId && message.guild.id !== config.guildId) return;
      if (/^ticket:\d{15,20}/.test(message.channel?.topic || '')) return;

      const content = (message.content || '').trim();
      if (!content || content.length > maxLen) return;
      if (content.startsWith('/') || content.startsWith('!')) return;

      const rule = matchRule(content);
      if (!rule) return;

      const key = `${message.channelId}:${rule.id}`;
      const now = Date.now();
      const last = cooldowns.get(key) || 0;
      if (now - last < cooldownMs) return;
      cooldowns.set(key, now);

      const lang = detectLang(content, config.language);
      const version = rule.id === 'download' || rule.id === 'versions' ? await getLatestVersion() : null;
      const links = config.links || {};

      const ctx = {
        site: links.site || 'https://ghostclient.vercel.app',
        gitlab: links.github || 'https://gitlab.com/ghostclient/ghostclient',
        discord: links.discord || 'https://discord.gg/eq74zWZfkz',
        discordShort: shortDiscord(links.discord),
        windows: version?.url || links.windows || links.site,
        android: version?.android_url || links.android || links.site,
        linux: version?.linux_url || links.linux || links.site,
        logoUrl: client.user?.displayAvatarURL({ extension: 'png', size: 256 }) || 'https://ghostclient.vercel.app/logo.webp',
      };

      const payload = rule.build(lang, ctx);
      await message
        .reply({
          ...payload,
          allowedMentions: { repliedUser: false },
        })
        .catch(() => {});
    } catch (error) {
      console.error('[faqauto] hata:', error.message);
    }
  });
}

module.exports = { attach, matchRule, detectLang, normalize, RULES };
