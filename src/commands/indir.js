'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { GHOST_BLUE, fetchVersion, downloadRow, releaseAttachments } = require('../ui');
const { t, addLangOption, resolveLang } = require('../i18n');

const builder = addLangOption(
  new SlashCommandBuilder()
    .setName('download')
    .setDescription('Ghost Client download links')
    .setDescriptionLocalizations({ tr: 'Ghost Client indirme bağlantıları' }),
);

module.exports = {
  data: builder,
  async run(interaction, { config, store }) {
    const lang = resolveLang(interaction, store, config);
    const isEn = lang === 'en';
    await interaction.deferReply();
    const version = await fetchVersion(config);
    const files = releaseAttachments(true);
    const hasIcon = files.some((f) => f.name === 'ghost-icon.png');
    const hasBanner = files.some((f) => f.name === 'update-banner.png');

    const winUrl = version?.url || config.links.windows;
    const androidUrl = version?.android_url || config.links.android;

    const embed = new EmbedBuilder()
      .setColor(GHOST_BLUE)
      .setAuthor({
        name: isEn ? 'GHOST CLIENT  •  DOWNLOAD CENTER' : 'GHOST CLIENT  •  İNDİRME MERKEZİ',
        iconURL: hasIcon ? 'attachment://ghost-icon.png' : undefined,
        url: config.links.site,
      })
      .setTitle(version ? `🚀  Ghost Client v${version.version}` : '🚀  Ghost Client')
      .setURL(config.links.site)
      .setDescription(t(lang, 'indir.desc'))
      .addFields(
        {
          name: '🖥️ Windows (PC)',
          value: `[${isEn ? 'Download Setup (.exe)' : 'Kurulum (.exe) İndir'}](${winUrl})`,
          inline: true,
        },
        {
          name: isEn ? '📱 Android (Mobile)' : '📱 Android (Mobil)',
          value: `[${isEn ? 'Download APK (.apk)' : 'APK Paketi İndir'}](${androidUrl})`,
          inline: true,
        },
        {
          name: '🌐 Web',
          value: `[ghostclient.vercel.app](${config.links.site})`,
          inline: true,
        },
      )
      .setFooter({
        text: t(lang, 'indir.footer'),
        iconURL: hasIcon ? 'attachment://ghost-icon.png' : undefined,
      })
      .setTimestamp();

    if (hasIcon) embed.setThumbnail('attachment://ghost-icon.png');
    if (hasBanner) embed.setImage('attachment://update-banner.png');

    await interaction.editReply({
      embeds: [embed],
      components: [downloadRow(config, version, lang)],
      files,
    });
  },
};
