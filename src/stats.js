'use strict';

const { matches } = require('./presence');

const DAY = 24 * 60 * 60 * 1000;

// Discord varlığından aktif launcher sayısı (Rich Presence açık PC kullanıcıları).
function launcherCounts(guild, config, store) {
  const cfg = config.launcherRole;
  let online = 0;
  if (guild && cfg?.activityMatch) {
    for (const presence of guild.presences.cache.values()) {
      if (presence.member?.user.bot) continue;
      if (matches(presence, cfg)) online += 1;
    }
  }
  const users = store?.meta?.().users || {};
  const now = Date.now();
  let day = 0;
  let total = 0;
  for (const record of Object.values(users)) {
    if (!record?.launcherAt) continue;
    total += 1;
    if (now - record.launcherAt < DAY) day += 1;
  }
  return { online, day, total };
}

// Sunucu canlı sayacı: PC + Mobil + Discord'da görünmeyen tüm aktif launcher kullanıcıları (/launcher/hello).
async function fetchServerStats(config) {
  const base = String(config?.stats?.serverUrl || config?.credits?.serverUrl || '').replace(/\/+$/, '');
  if (!base) return null;
  try {
    const res = await fetch(`${base}/stats`, {
      headers: { 'User-Agent': 'atemingo-bot' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || typeof json !== 'object') return null;
    return {
      online: Number(json.online) || 0,
      day: Number(json.day) || 0,
      total: Number(json.total) || 0,
    };
  } catch {
    return null;
  }
}

async function snapshot(config, guildCount, launcher) {
  const remote = await fetchServerStats(config);
  const discordOnline = launcher?.online ?? 0;
  const discordDay = launcher?.day ?? 0;
  const discordTotal = launcher?.total ?? 0;

  return {
    at: Date.now(),
    discord: guildCount ?? 0,
    launcher: Math.max(remote?.online ?? 0, discordOnline),
    launcherDay: Math.max(remote?.day ?? 0, discordDay),
    launcherTotal: Math.max(remote?.total ?? 0, discordTotal),
  };
}

// "Aktif" = şu an çevrimiçi/boşta/rahatsız etme durumundaki botsuz üyeler.
function activeMembers(guild) {
  if (!guild) return 0;
  let count = 0;
  for (const member of guild.members.cache.values()) {
    if (member.user.bot) continue;
    if (member.presence && member.presence.status !== 'offline') count += 1;
  }
  return count;
}

function presenceText(data) {
  return `DISCORD: ${data.discord ?? 0} • LAUNCHER: ${data.launcher ?? 0}`;
}

module.exports = { snapshot, presenceText, launcherCounts, activeMembers, fetchServerStats };
