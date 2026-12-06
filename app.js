// ============================================================
// Profile card data comes from our own API (/api/presence), which the Hellstars bot keeps
// up to date. No third-party service (Lanyard) is used anymore.
// Name shown while no live data is available.
const FALLBACK_NAME = "Hellstars";
// ============================================================

const TYPE_DELAY = 280;   // ms per letter
const FULL_PAUSE = 1500;  // ms to wait when the word is complete
const EMPTY_PAUSE = 500;  // ms to wait before typing again

const overlay = document.getElementById("overlay");
const music = document.getElementById("music");
const mute = document.getElementById("mute");
const typed = document.getElementById("typed");

// Enter screen: browsers only allow sound after a user click.
overlay.addEventListener("click", () => {
  overlay.classList.add("is-hidden");
  mute.hidden = false;
  // If assets/music.mp3 is missing or blocked, the site stays silent.
  music.play().catch(() => {});
});

mute.addEventListener("click", () => {
  music.muted = !music.muted;
  mute.setAttribute("aria-pressed", String(music.muted));
  mute.setAttribute("aria-label", music.muted ? "Unmute music" : "Mute music");
  if (!music.muted && music.paused) music.play().catch(() => {});
});

// Typewriter loop for the tab title and the heading.
// At least one letter is always kept: an empty title would show the page URL.
const WORD = "Hellstars";
let length = 1;
let step = 1;

function type() {
  const part = WORD.slice(0, length);
  document.title = part;
  typed.textContent = part;

  let delay = TYPE_DELAY;
  if (length === WORD.length) {
    step = -1;
    delay = FULL_PAUSE;
  } else if (length === 1 && step === -1) {
    step = 1;
    delay = EMPTY_PAUSE;
  }
  length += step;
  setTimeout(type, delay);
}

type();

// ---------- Discord profile card (own API: /api/presence) ----------

const REFRESH_DELAY = 5000;
const byId = (id) => document.getElementById(id);
const avatar = byId("user-avatar");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
let currentUser = null;

// Profile badge bits: https://docs.discord.com/developers/resources/user#user-flags
// Original SVGs are bundled from https://discord.com/assets/<filename>.
const BADGES = [
  [1 << 0, "Discord Staff", "48d5bdcffe9e7848067c2e187f1ef951.svg"],
  [1 << 1, "Partnered Server Owner", "34306011e46e87f8ef25f3415d3b99ca.svg"],
  [1 << 2, "HypeSquad Events", "e666a84a7a5ea2abbbfa73adf22e627b.svg"],
  [1 << 3, "Bug Hunter Level 1", "8353d89b529e13365c415aef08d1d1f4.svg"],
  [1 << 6, "HypeSquad Bravery", "efcc751513ec434ea4275ecda4f61136.svg"],
  [1 << 7, "HypeSquad Brilliance", "ec8e92568a7c8f19a052ef42f862ff18.svg"],
  [1 << 8, "HypeSquad Balance", "9f00b18e292e10fc0ae84ff5332e8b0b.svg"],
  [1 << 9, "Early Supporter", "b802e9af134ff492276d94220e36ec5c.svg"],
  [1 << 14, "Bug Hunter Level 2", "f599063762165e0d23e8b11b684765a8.svg"],
  [1 << 17, "Early Verified Bot Developer", "4441e07fe0f46b3cb41b79366236fca6.svg"],
  [1 << 18, "Moderator Programs Alumni", "c981e58b5ea4b7fedd3a643cf0c60564.svg"]
];
let displayedBadgeFlags = null;

// Hidden until loaded, so a broken image never shows over the fallback star.
avatar.addEventListener("load", () => { avatar.hidden = false; });
// Dropping src lets the next refresh retry a download that failed.
avatar.addEventListener("error", () => {
  avatar.hidden = true;
  avatar.removeAttribute("src");
});

function setLine(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function setStatus(status) {
  byId("user-dot").dataset.status = status;
  byId("user-status").textContent = status === "dnd" ? "do not disturb" : status;
}

function avatarUrl(user) {
  const cdn = "https://cdn.discordapp.com/";
  if (user.avatar) {
    // Hashes starting with "a_" are animated; reduced motion gets the still frame.
    const type = user.avatar.startsWith("a_") && !motion.matches ? ".gif" : ".png";
    return cdn + "avatars/" + user.id + "/" + user.avatar + type + "?size=128";
  }
  // Default avatar: legacy accounts use the discriminator, newer ones the ID.
  const legacy = Number(user.discriminator) || 0;
  const index = legacy ? legacy % 5 : Number((BigInt(user.id) >> 22n) % 6n);
  return cdn + "embed/avatars/" + index + ".png";
}

function showAvatar(user) {
  const url = avatarUrl(user);
  if (avatar.getAttribute("src") !== url) avatar.src = url;
}

motion.addEventListener("change", () => {
  if (currentUser) showAvatar(currentUser);
});

function showBadges(flags) {
  const verifiedFlags = Number.isSafeInteger(flags) && flags >= 0 ? flags : 0;
  if (verifiedFlags === displayedBadgeFlags) return;
  displayedBadgeFlags = verifiedFlags;

  const list = byId("user-badges");
  const items = [];
  for (const [bit, name, filename] of BADGES) {
    if (!(verifiedFlags & bit)) continue;
    const item = document.createElement("li");
    const icon = document.createElement("img");
    icon.alt = name;
    icon.title = name;
    icon.addEventListener("error", () => { item.textContent = name; }, { once: true });
    icon.src = "assets/badges/" + filename;
    item.append(icon);
    items.push(item);
  }
  list.replaceChildren(...items);
  list.hidden = items.length === 0;
}

function showPresence(data) {
  const user = data.discord_user;
  byId("user-name").textContent = user.global_name || user.display_name || user.username;
  byId("user-handle").textContent = "@" + user.username;
  setStatus(data.discord_status || "offline");

  currentUser = user;
  showAvatar(user);
  showBadges(user.public_flags);

  const activities = data.activities || [];
  const custom = activities.find((a) => a.type === 4);
  // Server-specific custom emojis have an id and cannot be shown as text.
  const emoji = custom && custom.emoji && !custom.emoji.id ? custom.emoji.name : "";
  setLine("user-custom", custom ? [emoji, custom.state].filter(Boolean).join(" ") : "");

  // Spotify card (only while a track is playing).
  showSpotify(data.listening_to_spotify && data.spotify ? data.spotify : null);

  // Game or other activity. Spotify and custom status are skipped,
  // so both can be shown at the same time. Games (type 0) come first.
  const others = activities.filter((a) => a.type !== 4 && a.id !== "spotify:1");
  const game = others.find((a) => a.type === 0) || others[0];
  let gameText = "";
  if (game) {
    const verbs = ["\uD83C\uDFAE Playing", "Streaming", "Listening to", "Watching", "", "Competing in"];
    gameText = [(verbs[game.type] || "Playing") + " " + game.name, game.details, game.state]
      .filter(Boolean).join(" \u00B7 ");
  }
  setLine("user-game", gameText);
}


// ---------- Spotify now-playing card ----------
let spotifyTrack = null;
let spotifyTimer = null;
const fmtTime = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
};

function tickSpotify() {
  const track = spotifyTrack;
  if (!track || !track.start || !track.end) return;
  const length = track.end - track.start;
  const done = Math.min(Math.max(Date.now() - track.start, 0), length);
  byId("sp-fill").style.width = (length ? (done / length) * 100 : 0) + "%";
  byId("sp-cur").textContent = fmtTime(done);
  byId("sp-len").textContent = fmtTime(length);
}

function showSpotify(track) {
  const box = byId("user-spotify");
  if (!track) {
    spotifyTrack = null;
    clearInterval(spotifyTimer);
    spotifyTimer = null;
    box.hidden = true;
    return;
  }
  const changed = !spotifyTrack || spotifyTrack.song !== track.song || spotifyTrack.artist !== track.artist;
  spotifyTrack = track;
  const timed = Boolean(track.start && track.end);
  byId("sp-bar").hidden = !timed;
  byId("sp-time").hidden = !timed;
  if (changed) {
    byId("sp-song").textContent = track.song || "";
    byId("sp-artist").textContent = track.artist || "";
    const art = byId("sp-art");
    art.referrerPolicy = "no-referrer";
    art.onerror = () => { art.hidden = true; };
    if (track.art && /^https:\/\/i\.scdn\.co\//.test(track.art)) {
      art.src = track.art;
      art.hidden = false;
      box.style.setProperty("--sp-art", 'url("' + track.art + '")');
    } else {
      art.hidden = true;
      box.style.removeProperty("--sp-art");
    }
    // Long titles scroll: duplicate the text once and let CSS loop it.
    const wrap = box.querySelector(".sp-song");
    const inner = byId("sp-song");
    wrap.classList.remove("run");
    requestAnimationFrame(() => {
      if (inner.offsetWidth > wrap.clientWidth + 2 && !motion.matches) {
        inner.textContent = (track.song || "") + "\u2003\u2003\u2022\u2003\u2003" + (track.song || "") + "\u2003\u2003\u2022\u2003\u2003";
        wrap.classList.add("run");
      }
    });
  }
  box.hidden = false;
  tickSpotify();
  if (!spotifyTimer) spotifyTimer = setInterval(tickSpotify, 500);
}

function showOffline() {
  showBadges(0);
  setStatus("offline");
  setLine("user-custom", "");
  showSpotify(null);
  setLine("user-game", "");
}

async function refreshPresence() {
  if (!document.hidden) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("/api/presence", { cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (response.ok && body.success && body.data?.discord_user?.id) showPresence(body.data);
      else showOffline();
    } catch (error) {
      showOffline();
    } finally {
      clearTimeout(timeout);
    }
  }
  setTimeout(refreshPresence, REFRESH_DELAY);
}

byId("user-name").textContent = FALLBACK_NAME;
refreshPresence();

// ---------- ASCII artwork ----------

const canvas = byId("ascii");
const context = canvas.getContext("2d");
const ROWS = ASCII.art.length;
const COLS = Math.max(...ASCII.art.map((line) => line.length));
const FLICKER_CHARS = "@#%*+=";
const isSmall = window.matchMedia("(max-width: 900px)");
const normalArt = document.createElement("canvas");
const hotArt = document.createElement("canvas");
let rowHeight;
let asciiFrame;
let lastAsciiPaint = -Infinity;

function cacheArt(layer, hot) {
  layer.width = canvas.width;
  layer.height = canvas.height;
  const paint = layer.getContext("2d");
  const fontSize = Math.min(rowHeight, (layer.width - 8) / (COLS * 0.62));
  paint.font = '700 ' + fontSize + 'px "JetBrains Mono", Consolas, monospace';
  paint.textBaseline = "middle";
  const cellWidth = paint.measureText("M").width;
  const left = (layer.width - COLS * cellWidth) / 2;

  // Lighter tints of the backdrop keep the glyphs legible across the diagonal.
  const diagonalGradient = (stops) => {
    const fill = paint.createLinearGradient(0, 0, layer.width, layer.height);
    stops.forEach((color, i) => fill.addColorStop(i / (stops.length - 1), color));
    return fill;
  };
  const accentFill = diagonalGradient(hot ? ["#dfaca4", "#cbbfc8", "#c2d5eb"] : ["#af716a", "#9d8e9c", "#92aac8"]);
  const baseFill = diagonalGradient(hot ? ["#f0d9d3", "#e2dce2", "#e5f0fc"] : ["#d6afa7", "#bfb3bc", "#bdcde1"]);

  ASCII.art.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const original = line[x];
      if (original === " ") continue;
      const red = ASCII.mask[y][x] === "r";
      const scramble = hot && Math.random() < (isSmall.matches ? 0.16 : 0.32);
      const char = scramble
        ? FLICKER_CHARS[Math.floor(Math.random() * FLICKER_CHARS.length)]
        : original;
      paint.fillStyle = red ? accentFill : baseFill;
      paint.fillText(char, left + x * cellWidth, (y + 1.5) * rowHeight);
    }
  });
}

function drawArt() {
  const ratio = Math.min(window.devicePixelRatio || 1, isSmall.matches ? 1.5 : 2);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  rowHeight = Math.max(1, Math.floor(canvas.clientHeight * ratio / (ROWS + 2)));
  canvas.height = rowHeight * (ROWS + 2);
  cacheArt(normalArt, false);
  if (!motion.matches) cacheArt(hotArt, true);
  context.drawImage(normalArt, 0, 0);
}

function animateAscii(time) {
  asciiFrame = requestAnimationFrame(animateAscii);
  if (isSmall.matches && time - lastAsciiPaint < 30) return;
  lastAsciiPaint = time;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(normalArt, 0, 0);
  const progress = (time % 1900) / 1900;
  const crest = ROWS + 8 - progress * (ROWS + 16);
  const flicker = 0.76 + 0.17 * Math.sin(time / 39) + 0.07 * Math.sin(time / 17);

  // Blend cached glyphs only in the rising heat band.
  for (let y = Math.max(0, Math.ceil(crest - 8)); y < ROWS && y < crest + 8; y++) {
    const heat = 1 - Math.abs(y - crest) / 8;
    context.globalAlpha = heat * heat * flicker;
    const top = (y + 1) * rowHeight;
    context.drawImage(hotArt, 0, top, canvas.width, rowHeight, 0, top, canvas.width, rowHeight);
  }
  context.globalAlpha = 1;
}

function updateAsciiMotion() {
  cancelAnimationFrame(asciiFrame);
  drawArt();
  if (!motion.matches) asciiFrame = requestAnimationFrame(animateAscii);
}

updateAsciiMotion();
motion.addEventListener("change", updateAsciiMotion);
if (document.fonts) document.fonts.load('700 10px "JetBrains Mono"').then(drawArt, () => {});

// ---------- Rising embers and card sparks ----------

const embers = byId("embers");
const emberContext = embers.getContext("2d");
const cards = Array.from(document.querySelectorAll(".card"));
const reducedMotion = motion.matches;
const fewerEmbers = window.matchMedia("(max-width: 700px)").matches;
const EMBER_COUNT = fewerEmbers ? 32 : 90;
const SPARKS_PER_CARD = fewerEmbers ? 7 : 16;
const particles = [];

// One pre-rendered glow, reused for every particle (much cheaper than shadowBlur)
const glow = document.createElement("canvas");
glow.width = glow.height = 32;
const glowContext = glow.getContext("2d");
const gradient = glowContext.createRadialGradient(16, 16, 0, 16, 16, 16);
gradient.addColorStop(0, "rgba(224, 230, 239, 1)");
gradient.addColorStop(0.25, "rgba(136, 147, 170, .9)");
gradient.addColorStop(1, "rgba(64, 50, 66, 0)");
glowContext.fillStyle = gradient;
glowContext.fillRect(0, 0, 32, 32);

// card is null for background embers, otherwise the card the spark rises from
function spawn(particle, card, anywhere) {
  const rect = card && card.getBoundingClientRect();
  particle.card = card;
  particle.x = rect ? rect.left + Math.random() * rect.width : Math.random() * window.innerWidth;
  particle.y = rect ? rect.bottom : anywhere ? Math.random() * window.innerHeight : window.innerHeight + 10;
  particle.size = rect ? 4 + Math.random() * 6 : 3 + Math.random() * 11;
  particle.speed = rect ? 25 + Math.random() * 55 : 30 + Math.random() * 90; // px per second
  particle.life = rect ? 0.5 + Math.random() * 1.2 : 3 + Math.random() * 7; // seconds
  particle.age = 0;
  particle.phase = Math.random() * Math.PI * 2;
  return particle;
}

for (let i = 0; i < EMBER_COUNT; i++) particles.push(spawn({}, null, true));
cards.forEach((card) => {
  for (let i = 0; i < SPARKS_PER_CARD; i++) particles.push(spawn({}, card));
});

function resizeEmbers() {
  // Particles are soft blobs, so one canvas pixel per CSS pixel is enough
  embers.width = window.innerWidth;
  embers.height = window.innerHeight;
}

let lastTime = 0;

function animateEmbers(time) {
  const delta = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  emberContext.clearRect(0, 0, embers.width, embers.height);
  emberContext.globalCompositeOperation = "lighter";
  const entered = overlay.classList.contains("is-hidden");

  for (const p of particles) {
    // Hovered cards flare up: their sparks fly faster
    const boost = p.card && p.card.matches(":hover") ? 2.2 : 1;
    p.age += delta;
    p.y -= p.speed * boost * delta;
    p.x += Math.sin(p.phase + p.age * 3) * 18 * delta;
    if (p.age > p.life || p.y < -20) spawn(p, p.card);
    if (p.card && !entered) continue;
    emberContext.globalAlpha = Math.max(0, 1 - p.age / p.life);
    emberContext.drawImage(glow, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  requestAnimationFrame(animateEmbers);
}

if (!reducedMotion) {
  resizeEmbers();
  requestAnimationFrame(animateEmbers);
}

// Resize the canvas backing stores to match their CSS sizes.
window.addEventListener("resize", () => {
  if (!reducedMotion) resizeEmbers();
  drawArt();
});

// ---------- Ribbons ----------

// Two identical halves make the -50% scroll loop seamless
document.querySelectorAll(".ribbon span").forEach((ribbon) => {
  ribbon.textContent = "HELLSTARS \u2605 ".repeat(40);
});