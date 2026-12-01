const https = require('https');
const fs = require('fs');
require('dotenv').config();

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;
const FORUM_CHANNEL_ID = '1501674400888520965';
const OUT_PATH = './src/data/scammers.json';
// Discord returns at most 100 messages per call; 100 keeps long
// investigations mostly intact instead of truncating at 20 (M6).
const MESSAGES_PER_THREAD = 100;

const options = {
  method: 'GET',
  headers: {
    'Authorization': `Bot ${BOT_TOKEN}`,
    'Content-Type': 'application/json'
  }
};

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`Status ${res.statusCode}: ${data}`));
        } else {
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(new Error(`Invalid JSON from ${url}: ${err.message}`));
          }
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

// Helper to extract text from a message (content or embed)
function getMsgText(m) {
  if (!m) return '';
  if (m.content) return m.content;
  if (m.embeds && m.embeds.length > 0) {
    return m.embeds[0].description || m.embeds[0].title || '';
  }
  return '';
}

async function fetchScammers() {
  // Active threads plus archived ones: closed investigations used to be
  // invisible to this refresh (M6).
  const [active, archived] = await Promise.all([
    fetchJSON(`https://discord.com/api/v10/guilds/${GUILD_ID}/threads/active`),
    fetchJSON(`https://discord.com/api/v10/channels/${FORUM_CHANNEL_ID}/threads/archived/public`),
  ]);
  const seen = new Set();
  const threads = [...(active.threads || []), ...(archived.threads || [])]
    .filter((t) => t.parent_id === FORUM_CHANNEL_ID)
    .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
  console.log(`Found ${threads.length} posts in forum (active + archived).`);

  // Incremental write (M6): the file is saved after every thread, so one
  // bad thread can no longer abort the whole refresh and lose the rest.
  const scammers = [];
  const save = () => fs.writeFileSync(OUT_PATH, JSON.stringify(scammers, null, 2));

  for (const thread of threads) {
    try {
      const messages = await fetchJSON(`https://discord.com/api/v10/channels/${thread.id}/messages?limit=${MESSAGES_PER_THREAD}`);

      // Discord returns newest first, reverse it for chronological order
      const chronological = [...messages].reverse();
      const originalPost = chronological[0];

      // Empty threads used to crash here (originalPost undefined) and the
      // outer catch swallowed the entire refresh (M6). Skip them instead.
      if (!originalPost) {
        console.warn(`Skipping empty thread ${thread.id} (${thread.name})`);
        continue;
      }

      scammers.push({
        id: thread.id,
        title: thread.name,
        description: getMsgText(originalPost) || 'View investigation for details.',
        author: originalPost.author ? originalPost.author.username : 'Unknown',
        timestamp: thread.thread_metadata ? thread.thread_metadata.create_timestamp : null,
        chat: chronological.map(m => ({
          author: m.author ? m.author.username : 'Unknown',
          content: getMsgText(m),
          timestamp: m.timestamp,
          attachments: (m.attachments || []).map(a => a.url)
        })),
        embeds: originalPost.embeds || [],
        images: messages.flatMap(m => (m.attachments || []).filter(a => a.content_type?.startsWith('image')).map(a => a.url))
      });
      save();
    } catch (err) {
      // One bad thread must not abort the refresh; keep what we have.
      console.error(`Thread ${thread.id} (${thread.name}) failed, continuing:`, err.message);
    }
  }

  save();
  console.log(`Saved ${scammers.length} cases to ${OUT_PATH}`);
}

fetchScammers().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
