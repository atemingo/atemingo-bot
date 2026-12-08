'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'config.json');

const DEFAULTS = {
  language: 'tr',
  guildId: '',
  staffRoleIds: [],
  roles: { uye: '' },
  channels: { update: '', version: '', hosgeldin: '' },
  links: {
    site: 'https://ghostclient.vercel.app',
    version: 'https://gitlab.com/ghostclient/ghostclient/-/raw/main/updates/version.json',
    windows: 'https://gitlab.com/api/v4/projects/ghostclient%2Fghostclient/packages/generic/ghostclient/1.0.0/GhostClient-setup.exe',
    linux: 'https://gitlab.com/ghostclient/ghostclient',
    android: 'https://gitlab.com/api/v4/projects/ghostclient%2Fghostclient/packages/generic/ghostclient/1.0.0/GhostClient-v1.0.0.apk',
    github: 'https://gitlab.com/ghostclient/ghostclient',
    discord: 'https://discord.gg/eq74zWZfkz',
  },
  servers: [],
  stats: {
    refreshSeconds: 60,
    panelChannel: '',
  },
  credits: {
    serverUrl: 'https://atemingo-friends.vercel.app',
  },
  sponsors: [],
  moderation: {
    enabled: true,
    logChannel: '',
    timeoutsMinutes: [5, 30, 120, 720, 1440, 10080],
    resetAfterDays: 30,
    exemptRoleIds: [],
    keywords: [],
  },
  guard: {
    enabled: true,
    blockLinks: true,
    blockAttachments: true,
    allowDomains: ['ghostclient.vercel.app', 'gitlab.com'],
    skipBots: true,
    banOnLastStrike: true,
    raid: {
      joinsPerMinute: 8,
      lockMinutes: 30,
      minAccountAgeDays: 7,
      youngAction: 'kick',
      raidAction: 'ban',
    },
  },
  launcherRole: {
    enabled: true,
    roleId: '1571274984062451894',
    activityMatch: ['GHOST CLIENT'],
    expireDays: 7,
    sweepMinutes: 10,
  },
  ticketAuto: {
    enabled: true,
  },
  faqAuto: {
    enabled: true,
    cooldownSeconds: 15,
    maxMessageLength: 350,
  },
};

function merge(base, extra) {
  const out = { ...base };
  for (const [key, value] of Object.entries(extra || {})) {
    const isObject = value && typeof value === 'object' && !Array.isArray(value);
    out[key] = isObject && base[key] && typeof base[key] === 'object' ? merge(base[key], value) : value;
  }
  return out;
}

let config = DEFAULTS;
try {
  config = merge(DEFAULTS, JSON.parse(fs.readFileSync(FILE, 'utf8')));
} catch (error) {
  console.error('[config] config.json okunamadi, varsayilanlar kullaniliyor:', error.message);
}

module.exports = config;
