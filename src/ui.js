'use strict';

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { t } = require('./i18n');

const GOLD = 0xd4af37;

async function fetchVersion(config) {
  const siteUrl = 'https://ghostclient.vercel.app/updates/version.json';
  const rawUrl = 'https://gitlab.com/ghostclient/ghostclient/-/raw/main/updates/version.json';
  const urls = [...new Set([config.links.version, siteUrl, rawUrl].filter(Boolean))];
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

function downloadRow(config, version) {
  const buttons = [
    new ButtonBuilder().setLabel('Windows').setStyle(ButtonStyle.Link).setURL(version?.url || config.links.windows),
    new ButtonBuilder().setLabel('Linux').setStyle(ButtonStyle.Link).setURL(version?.linux_url || config.links.linux),
    new ButtonBuilder().setLabel('Android').setStyle(ButtonStyle.Link).setURL(version?.android_url || config.links.android || config.links.site),
    new ButtonBuilder().setLabel('Site').setStyle(ButtonStyle.Link).setURL(config.links.site),
    new ButtonBuilder().setLabel('Discord').setStyle(ButtonStyle.Link).setURL(config.links.discord),
  ];
  return new ActionRowBuilder().addComponents(...buttons);
}

function releaseEmbed(version, config, heading, lang = 'en') {
  const isEn = lang === 'en';
  const notes = isEn
    ? (version.notes_en || `Ghost Client v${version.version} is now available for Windows & Linux with performance, stability, and quality-of-life improvements.`)
    : (version.notes || version.notes_en || '');
  const embed = new EmbedBuilder()
    .setColor(GOLD)
    .setTitle(heading || t(lang, 'surum.title', { version: version.version }))
    .setURL(config.links.site)
    .setFooter({ text: 'ghostclient.vercel.app' });
  if (notes) embed.setDescription(notes);
  const platforms = [];
  if (version.url) platforms.push(`Windows: [Setup (.exe)](${version.url})`);
  if (version.linux_url) platforms.push(`Linux: [AppImage](${version.linux_url})`);
  if (version.linux_deb) platforms.push(`Debian/Ubuntu: [.deb](${version.linux_deb})`);
  if (version.android_url) platforms.push(`Android: [.apk (v${version.android_version || 'mobile'})](${version.android_url})`);
  if (platforms.length) embed.addFields({ name: isEn ? 'Downloads' : t(lang, 'surum.release'), value: platforms.join('\n') });
  return embed;
}

function statusEmbed(data, config, lang = 'tr') {
  const fields = [
    { name: 'Discord', value: `**${data.discord ?? 0}** ${t(lang, 'durum.discord')}`, inline: true },
    { name: 'Launcher', value: `**${data.launcher ?? 0}** ${t(lang, 'durum.active')}`, inline: true },
  ];
  const embed = new EmbedBuilder()
    .setColor(GOLD)
    .setTitle(t(lang, 'durum.title'))
    .addFields(...fields)
    .setFooter({ text: t(lang, 'durum.updated', { time: new Date().toLocaleTimeString(lang === 'en' ? 'en-GB' : 'tr-TR') }) });
  if (data.launcherDay != null || data.launcherTotal != null) {
    embed.setDescription(
      t(lang, 'durum.range', { day: data.launcherDay ?? 0, total: data.launcherTotal ?? 0 }),
    );
  }
  return embed;
}

function androidDownloadRow(config, version) {
  const buttons = [
    new ButtonBuilder().setLabel('Android (.apk)').setStyle(ButtonStyle.Link).setURL(version?.android_url || config.links.android || config.links.site),
    new ButtonBuilder().setLabel('Site').setStyle(ButtonStyle.Link).setURL(config.links.site),
    new ButtonBuilder().setLabel('Discord').setStyle(ButtonStyle.Link).setURL(config.links.discord),
  ];
  return new ActionRowBuilder().addComponents(...buttons);
}

function androidReleaseEmbed(version, config) {
  const notes =
    version.android_notes_en ||
    `Ghost Client Android v${version.android_version} is live with smooth 90+ FPS (MobileGlues OpenGL 4.0), automatic daily streak, Modrinth Discover, and Friends Chat.`;
  const embed = new EmbedBuilder()
    .setColor(0x34d399)
    .setTitle(`Ghost Client Android v${version.android_version}`)
    .setURL(version.android_url || config.links.site)
    .setDescription(notes)
    .setFooter({ text: 'Ghost Client Mobile · ghostclient.vercel.app' });
  if (version.android_url) {
    embed.addFields({ name: 'Download', value: `Android APK: [GhostClient-v${version.android_version}.apk](${version.android_url})` });
  }
  return embed;
}

module.exports = { GOLD, fetchVersion, downloadRow, releaseEmbed, androidDownloadRow, androidReleaseEmbed, statusEmbed };
