'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  AttachmentBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { t } = require('./i18n');

const GHOST_BLUE = 0x3b82f6;
const GOLD = GHOST_BLUE;

const ICON_PATH = path.join(__dirname, '..', 'assets', 'ghost-icon.png');
const BANNER_PATH = path.join(__dirname, '..', 'assets', 'update-banner.png');

function releaseAttachments(includeBanner = true) {
  const files = [];
  if (fs.existsSync(ICON_PATH)) {
    files.push(new AttachmentBuilder(ICON_PATH, { name: 'ghost-icon.png' }));
  }
  if (includeBanner && fs.existsSync(BANNER_PATH)) {
    files.push(new AttachmentBuilder(BANNER_PATH, { name: 'update-banner.png' }));
  }
  return files;
}

async function fetchVersion(config) {
  const rawUrl = 'https://gitlab.com/ghostclient/ghostclient/-/raw/main/updates/version.json';
  const siteUrl = 'https://ghostclient.vercel.app/updates/version.json';
  const urls = [...new Set([rawUrl, config.links.version, siteUrl].filter(Boolean))];
  for (const base of urls) {
    try {
      const sep = base.includes('?') ? '&' : '?';
      const res = await fetch(`${base}${sep}t=${Date.now()}`, {
        headers: { 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      if (json && typeof json === 'object' && json.version) return json;
    } catch {
      // sonraki kaynaga gec
    }
  }
  return null;
}

function formatNotesAsBullets(raw, bullet = '✦') {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .trim()
    .replace(/^Ghost\s*Client(?:\s+(?:Mobil|Mobile|Android))?\s+v[\d.]+\s*:\s*/i, '');
  const parts = cleaned
    .split(/\r?\n|;\s+/)
    .map((item) => item.trim().replace(/^[•✦\-*]\s*/, ''))
    .filter(Boolean);
  if (!parts.length) return '';
  return parts
    .map((line) => {
      const cap = line.charAt(0).toUpperCase() + line.slice(1);
      const end = /[.!?]$/.test(cap) ? cap : `${cap}.`;
      return `${bullet} ${end}`;
    })
    .join('\n');
}

function downloadRow(config, version, lang = 'tr') {
  const isEn = lang === 'en';
  const buttons = [];

  const winUrl = version?.url || config.links.windows;
  if (winUrl) {
    buttons.push(
      new ButtonBuilder()
        .setLabel(isEn ? 'Windows (.exe)' : 'Windows İndir')
        .setEmoji('🖥️')
        .setStyle(ButtonStyle.Link)
        .setURL(winUrl),
    );
  }

  const androidUrl = version?.android_url || config.links.android;
  if (androidUrl) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Android (.apk)')
        .setEmoji('📱')
        .setStyle(ButtonStyle.Link)
        .setURL(androidUrl),
    );
  }

  const linuxUrl = version?.linux_url;
  if (linuxUrl && linuxUrl !== config.links.site) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Linux')
        .setEmoji('🐧')
        .setStyle(ButtonStyle.Link)
        .setURL(linuxUrl),
    );
  }

  if (config.links.site) {
    buttons.push(
      new ButtonBuilder()
        .setLabel(isEn ? 'Website' : 'Web Sitesi')
        .setEmoji('🌐')
        .setStyle(ButtonStyle.Link)
        .setURL(config.links.site),
    );
  }

  if (config.links.discord && buttons.length < 5) {
    buttons.push(
      new ButtonBuilder()
        .setLabel('Discord')
        .setEmoji('💬')
        .setStyle(ButtonStyle.Link)
        .setURL(config.links.discord),
    );
  }

  return new ActionRowBuilder().addComponents(...buttons.slice(0, 5));
}

function releaseEmbed(version, config, heading, lang = 'tr', opts = {}) {
  const isEn = lang === 'en';
  const bilingual = Boolean(opts.bilingual);
  const hasIcon = fs.existsSync(ICON_PATH);
  const hasBanner = fs.existsSync(BANNER_PATH);

  const unixNow = Math.floor(Date.now() / 1000);
  const trBullets = formatNotesAsBullets(version.notes, '✦');
  const enBullets = formatNotesAsBullets(version.notes_en, '•');

  const descParts = [];
  if (bilingual) {
    descParts.push(
      `📦 **Sürüm / Version:** \`v${version.version}\`   •   🎮 **MC:** \`1.21 – 1.21.11\`   •   🕒 <t:${unixNow}:R>`,
    );
    if (trBullets) {
      descParts.push(`### 🇹🇷 Yenilikler & Düzeltmeler\n${trBullets}`);
    }
    if (enBullets) {
      descParts.push(`### 🇬🇧 What's New\n${enBullets}`);
    }
  } else {
    const metaLine = isEn
      ? `📦 **Version:** \`v${version.version}\`   •   🎮 **Minecraft:** \`1.21 – 1.21.11\`   •   🕒 <t:${unixNow}:R>`
      : `📦 **Sürüm:** \`v${version.version}\`   •   🎮 **Minecraft:** \`1.21 – 1.21.11\`   •   🕒 <t:${unixNow}:R>`;
    descParts.push(metaLine);
    const chosen = isEn ? (enBullets || trBullets) : (trBullets || enBullets);
    if (chosen) {
      descParts.push(`### ${isEn ? "✨ What's New" : '✨ Yenilikler & Düzeltmeler'}\n${chosen}`);
    }
  }

  const titleText =
    heading ||
    (bilingual
      ? `🚀  Ghost Client v${version.version} — Yeni Güncelleme`
      : isEn
        ? `🚀  Ghost Client v${version.version}`
        : `🚀  Ghost Client v${version.version}`);

  const embed = new EmbedBuilder()
    .setColor(GHOST_BLUE)
    .setAuthor({
      name: bilingual || !isEn ? 'GHOST CLIENT  •  RESMİ GÜNCELLEME' : 'GHOST CLIENT  •  OFFICIAL RELEASE',
      iconURL: hasIcon ? 'attachment://ghost-icon.png' : `${config.links.site}/icon.png`,
      url: config.links.site,
    })
    .setTitle(titleText)
    .setURL(config.links.site)
    .setDescription(descParts.join('\n\n'))
    .setTimestamp();

  if (hasIcon) {
    embed.setThumbnail('attachment://ghost-icon.png');
  }
  if (hasBanner && opts.includeBanner !== false) {
    embed.setImage('attachment://update-banner.png');
  }

  const fields = [];
  if (version.url) {
    fields.push({
      name: '🖥️ Windows (PC)',
      value: bilingual || !isEn
        ? `[Kurulum (.exe) İndir](${version.url})\n\`v${version.version}\` · Otomatik Güncelleme`
        : `[Download Setup (.exe)](${version.url})\n\`v${version.version}\` · Auto-Update`,
      inline: true,
    });
  }
  if (version.android_url) {
    const av = version.android_version || version.version;
    fields.push({
      name: bilingual || !isEn ? '📱 Android (Mobil)' : '📱 Android (Mobile)',
      value: bilingual || !isEn
        ? `[APK Paketi İndir](${version.android_url})\n\`v${av}\` · Fabric 1.21–1.21.11`
        : `[Download APK](${version.android_url})\n\`v${av}\` · Fabric 1.21–1.21.11`,
      inline: true,
    });
  }
  if (version.linux_url && version.linux_url !== config.links.site) {
    fields.push({
      name: '🐧 Linux',
      value: `[AppImage](${version.linux_url})${version.linux_deb ? ` · [.deb](${version.linux_deb})` : ''}`,
      inline: true,
    });
  }
  if (version.sha256 || version.android_sha256) {
    const hashLines = [];
    if (version.sha256) hashLines.push(`PC: \`${String(version.sha256).slice(0, 12)}…\``);
    if (version.android_sha256) hashLines.push(`APK: \`${String(version.android_sha256).slice(0, 12)}…\``);
    fields.push({
      name: '🔐 SHA-256',
      value: hashLines.join('\n'),
      inline: true,
    });
  }
  if (fields.length) embed.addFields(...fields);

  embed.setFooter({
    text:
      bilingual || !isEn
        ? 'Ghost Client • Launcher açıkken otomatik güncellenir • ghostclient.vercel.app'
        : 'Ghost Client • Auto-updates while launcher is open • ghostclient.vercel.app',
    iconURL: hasIcon ? 'attachment://ghost-icon.png' : undefined,
  });

  return embed;
}

function buildReleasePayload(version, config, opts = {}) {
  const lang = opts.lang || (config.language === 'en' ? 'en' : 'tr');
  const includeBanner = opts.includeBanner !== false;
  return {
    embeds: [releaseEmbed(version, config, opts.heading || null, lang, { ...opts, includeBanner })],
    components: [downloadRow(config, version, opts.bilingual ? 'tr' : lang)],
    files: releaseAttachments(includeBanner),
    allowedMentions: { parse: [] },
  };
}

function statusEmbed(data, config, lang = 'tr') {
  const fields = [
    { name: '💬 Discord', value: `**${data.discord ?? 0}** ${t(lang, 'durum.discord')}`, inline: true },
    { name: '🚀 Launcher', value: `**${data.launcher ?? 0}** ${t(lang, 'durum.active')}`, inline: true },
  ];
  const embed = new EmbedBuilder()
    .setColor(GHOST_BLUE)
    .setTitle(`⚡ ${t(lang, 'durum.title')}`)
    .addFields(...fields)
    .setFooter({
      text: t(lang, 'durum.updated', {
        time: new Date().toLocaleTimeString(lang === 'en' ? 'en-GB' : 'tr-TR'),
      }),
    });
  if (data.launcherDay != null || data.launcherTotal != null) {
    embed.setDescription(
      t(lang, 'durum.range', { day: data.launcherDay ?? 0, total: data.launcherTotal ?? 0 }),
    );
  }
  return embed;
}

function androidDownloadRow(config, version) {
  return downloadRow(config, version, 'tr');
}

function androidReleaseEmbed(version, config) {
  return releaseEmbed(version, config, null, 'tr', { includeBanner: false });
}

module.exports = {
  GOLD,
  GHOST_BLUE,
  fetchVersion,
  formatNotesAsBullets,
  releaseAttachments,
  downloadRow,
  releaseEmbed,
  buildReleasePayload,
  androidDownloadRow,
  androidReleaseEmbed,
  statusEmbed,
};
