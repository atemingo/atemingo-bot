'use strict';

const { Events, MessageFlags, EmbedBuilder, ActivityType } = require('discord.js');
const { GOLD, fetchVersion, buildReleasePayload, statusEmbed } = require('./ui');
const { t, resolveLang } = require('./i18n');
const stats = require('./stats');
const moderation = require('./moderation');
const presence = require('./presence');
const ticketauto = require('./ticketauto');
const faqauto = require('./faqauto');
const autorole = require('./autorole');

const WATCH_INTERVAL = 60 * 1000;

function isStaff(member, config) {
  if (!member) return false;
  if (member.permissions.has('Administrator')) return true;
  return (config.staffRoleIds || []).some((id) => member.roles.cache.has(id));
}

function attach(client, config, store) {
  moderation.attach(client, config, store);
  presence.attach(client, config, store);
  ticketauto.attach(client, config, store);
  faqauto.attach(client, config, store);
  autorole.attach(client, config, store);
  for (const command of client.commands?.values?.() || []) {
    if (typeof command.attach === 'function') command.attach(client, config, store);
  }

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const command = client.commands.get(interaction.commandName);
    if (!command) return;
    if (command.staffOnly && !isStaff(interaction.member, config)) {
      const lang = resolveLang(interaction, store, config);
      await interaction.reply({ content: t(lang, 'common.staffOnly'), flags: MessageFlags.Ephemeral }).catch(() => {});
      return;
    }
    try {
      await command.run(interaction, { client, config, store });
    } catch (error) {
      console.error(`[cmd] ${interaction.commandName}:`, error);
      const lang = resolveLang(interaction, store, config);
      const payload = { content: t(lang, 'common.error'), flags: MessageFlags.Ephemeral };
      if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
      else await interaction.reply(payload).catch(() => {});
    }
  });

  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      if (config.guildId && member.guild.id !== config.guildId) return;
      const autoIds = [...new Set([config.roles?.uye, ...(store.meta().autorole || [])].filter(Boolean))];
      for (const roleId of autoIds) {
        const role =
          member.guild.roles.cache.get(roleId) || (await member.guild.roles.fetch(roleId).catch(() => null));
        if (role && !role.managed) await member.roles.add(role, 'otorol').catch(() => {});
      }
      const welcomeDm = [
        `Welcome to **${member.guild.name}**, ${member.user.username}!`,
        '',
        'Ghost Client is free for Windows and Linux.',
        `Download: ${config.links.site}`,
        `Discord: ${config.links.discord}`,
        'Use `/download` for links and `/ip` for server addresses.',
      ].join('\n');
      await member.send({ content: welcomeDm }).catch(() => {});
      const channelId = config.channels?.hosgeldin;
      if (!channelId) return;
      const channel = await member.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) return;
      const lang = config.language === 'en' ? 'en' : 'tr';
      const embed = new EmbedBuilder()
        .setColor(GOLD)
        .setTitle(t(lang, 'hosgeldin.title', { user: member.user.username }))
        .setDescription(t(lang, 'hosgeldin.desc', { id: member.id, site: config.links.site }))
        .setThumbnail(member.user.displayAvatarURL());
      await channel.send({ embeds: [embed] }).catch(() => {});
    } catch (error) {
      console.error('[uye] karsilama hatasi:', error.message);
    }
  });
}

function startWatcher(client, config, store) {
  let busy = false;

  // Her sürüm kendi mesajı olarak gider; eski duyurular düzenlenmez.
  const post = async (channel, payload, label) => {
    const sent = await channel
      .send(payload)
      .catch((error) => {
        console.error(`[watcher] ${label} gonderilemedi:`, error.message);
        return null;
      });
    return Boolean(sent);
  };

  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const version = await fetchVersion(config);
      if (!version) return;
      const meta = store.meta();
      const updateChannelId = config.channels?.update;
      const pcChanged = Boolean(version.version && meta.version !== version.version);
      const androidChanged = Boolean(version.android_version && meta.androidVersion !== version.android_version);

      // Tek seferlik temizlik: kanalda daha önce @here ile atılmış son sürüm mesajı varsa @here yazısını silip yeni tasarıma yükselt
      if (updateChannelId && version.version && meta.styledCardVersion !== version.version && !pcChanged && !androidChanged) {
        const channel = await client.channels.fetch(updateChannelId).catch(() => null);
        if (channel?.isTextBased() && channel.messages?.fetch) {
          const recent = await channel.messages.fetch({ limit: 6 }).catch(() => null);
          const mine = recent?.find(
            (m) =>
              m.author?.id === client.user?.id &&
              (String(m.content || '').includes('@here') ||
                m.embeds?.some((e) => String(e.title || '').includes(version.version))),
          );
          if (mine) {
            const upgraded = buildReleasePayload(version, config, { bilingual: true });
            const ok = await mine.edit({ content: null, ...upgraded }).then(() => true).catch((err) => {
              console.error('[watcher] mevcut mesaj yenilenemedi:', err.message);
              return false;
            });
            if (ok) {
              console.log(`[watcher] v${version.version} duyuru mesaji @here olmadan yeni tasarima guncellendi`);
            }
          }
          meta.styledCardVersion = version.version;
          store.save();
        }
      }

      // PC ve Android (Mobil) sürüm duyurusunu yalnızca update kanalına, @here olmadan tek bir şık kart olarak at
      if (pcChanged || androidChanged) {
        const firstRun = !meta.version && !meta.androidVersion;
        let posted = true;
        if (!firstRun && updateChannelId) {
          const updatePayload = buildReleasePayload(version, config, { bilingual: true });
          const channel = await client.channels.fetch(updateChannelId).catch(() => null);
          if (!channel?.isTextBased()) {
            console.error(`[watcher] update kanali bulunamadi: ${updateChannelId}`);
            posted = false;
          } else if (!(await post(channel, updatePayload, 'update'))) {
            posted = false;
          }
        }
        if (posted) {
          if (version.version) meta.version = version.version;
          if (version.android_version) meta.androidVersion = version.android_version;
          meta.styledCardVersion = version.version || meta.styledCardVersion;
          meta.checkedAt = Date.now();
          store.save();
        }
      }
    } catch (error) {
      console.error('[watcher] hata:', error.message);
    } finally {
      busy = false;
    }
  };

  tick();
  setInterval(tick, WATCH_INTERVAL);
}

function startStats(clients, config, store) {
  const seconds = Math.max(30, Number(config.stats?.refreshSeconds) || 60);
  const primary = clients[0];
  let busy = false;

  const guildNow = () =>
    config.guildId ? primary.guilds.cache.get(config.guildId) : primary.guilds.cache.first();

  const updatePanel = async (data) => {
    const channelId = config.stats?.panelChannel;
    if (!channelId) return;
    const channel = await primary.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) return;
    const meta = store.meta();
    if (meta.panelMessage) {
      const message = await channel.messages.fetch(meta.panelMessage).catch(() => null);
      if (message) {
        await message.edit({ embeds: [statusEmbed(data, config, config.language === 'en' ? 'en' : 'tr')] }).catch(() => {});
        return;
      }
    }
    const sent = await channel
      .send({ embeds: [statusEmbed(data, config, config.language === 'en' ? 'en' : 'tr')] })
      .catch(() => null);
    if (sent) {
      meta.panelMessage = sent.id;
      store.save();
    }
  };

  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const data = await stats.snapshot(
        config,
        stats.activeMembers(guildNow()),
        stats.launcherCounts(guildNow(), config, store),
      );
      const text = stats.presenceText(data);
      for (const client of clients) {
        if (!client.user) continue;
        try {
          client.user.setPresence({
            status: 'dnd',
            activities: [{ name: text, state: text, type: ActivityType.Custom }],
          });
        } catch (error) {
          console.error('[stats] presence hatasi:', error.message);
        }
      }
      await updatePanel(data);
    } catch (error) {
      console.error('[stats] hata:', error.message);
    } finally {
      busy = false;
    }
  };

  tick();
  setInterval(tick, seconds * 1000);
}

module.exports = { attach, startWatcher, startStats, isStaff };
