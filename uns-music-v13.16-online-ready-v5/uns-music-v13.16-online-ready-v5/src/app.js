import { DISTRIBUTOR_TIERS } from "../config.js";
import {
  requireBossSession,
  signInWithEmail,
  signOutBoss,
  fetchPricingTiers,
  upsertPricingTier,
  fetchAuditLogs
} from "./admin-guard.js";

const DEFAULT_CATALOG = [
  { id: "uns-01", title: "Dar Night Singeli", artist: "Gentleboe", tag: "Beat", priceTzs: 3000, audioUrl: "./assets/sample-01.mp3" },
  { id: "uns-02", title: "Pwani Flow", artist: "UNS Collective", tag: "Master", priceTzs: 5000, audioUrl: "./assets/sample-02.mp3" },
  { id: "uns-03", title: "Coast Dub Pack", artist: "GENTLEBEATS", tag: "Pack", priceTzs: 8000, audioUrl: "./assets/sample-03.mp3" }
];

const state = {
  catalog: [...DEFAULT_CATALOG],
  cart: [],
  auditLocal: [],
  logoTaps: 0,
  isBoss: false,
  activeTrackId: null
};

function logLocal(action, detail = "") {
  const entry = {
    ts: new Date().toISOString().replace("T", " ").slice(0, 19),
    action,
    detail
  };
  state.auditLocal.unshift(entry);
  renderAudit();
}

function formatTzs(amount) {
  return `TZS ${Number(amount || 0).toLocaleString("en-US")}`;
}

export function renderCatalog() {
  const container = document.getElementById("catalogList");
  if (!container) return;

  container.innerHTML = state.catalog.map((track) => `
    <article class="track-row" data-id="${track.id}">
      <div class="track-meta">
        <div class="track-title">${track.title}</div>
        <div class="muted">${track.artist} · <span class="pill">${track.tag}</span></div>
      </div>
      <div class="track-actions">
        <strong class="price">${formatTzs(track.priceTzs)}</strong>
        <button type="button" class="btn-secondary play-btn" data-play="${track.id}">
          ${state.activeTrackId === track.id ? "Inacheza" : "Sikiliza"}
        </button>
        <button type="button" class="btn-primary add-btn" data-add="${track.id}">Kikapu</button>
      </div>
    </article>
  `).join("");

  container.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const track = state.catalog.find((t) => t.id === btn.dataset.add);
      if (!track) return;
      state.cart.push(track);
      renderCart();
      logLocal("CART_ADD", `${track.title} (${formatTzs(track.priceTzs)})`);
    });
  });

  container.querySelectorAll("[data-play]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const track = state.catalog.find((t) => t.id === btn.dataset.play);
      if (!track) return;
      state.activeTrackId = track.id;
      const audio = document.getElementById("audioPlayer");
      const nowPlaying = document.getElementById("nowPlaying");
      if (nowPlaying) nowPlaying.textContent = `${track.title} — ${track.artist}`;
      if (audio && track.audioUrl) {
        audio.src = track.audioUrl;
        audio.play().catch(() => {});
      }
      renderCatalog();
      logLocal("PLAYER_SELECT", track.title);
    });
  });
}

export function renderCart() {
  const countEl = document.getElementById("cartCount");
  const totalEl = document.getElementById("cartTotal");
  const itemsEl = document.getElementById("cartItems");

  const total = state.cart.reduce((sum, item) => sum + Number(item.priceTzs || 0), 0);
  if (countEl) countEl.textContent = String(state.cart.length);
  if (totalEl) totalEl.textContent = formatTzs(total);

  if (itemsEl) {
    itemsEl.innerHTML = state.cart.length
      ? state.cart.map((item, i) => `<li><span>${i + 1}. ${item.title}</span><strong>${formatTzs(item.priceTzs)}</strong></li>`).join("")
      : `<li class="muted">Kikapu hakina kitu bado.</li>`;
  }
}

export function renderTiers(tiers = DISTRIBUTOR_TIERS) {
  const box = document.getElementById("tiersList");
  if (!box) return;
  box.innerHTML = tiers.map((t) => `
    <div class="tier-card">
      <div class="tier-head">
        <strong>${t.name}</strong>
        <span>${formatTzs(t.priceTzs ?? t.price_tzs)}</span>
      </div>
      <div class="muted">Muda: miezi ${t.durationMonths ?? t.duration_months} · Quota: ${t.linkQuota ?? t.link_quota} viungo</div>
    </div>
  `).join("");
}

export function renderAudit(remoteLogs = []) {
  const box = document.getElementById("auditLogBox");
  if (!box) return;
  const combined = [
    ...remoteLogs.map((r) => `[DB ${r.created_at || ""}] ${r.action || "EVENT"} ${r.details || ""}`),
    ...state.auditLocal.map((l) => `[${l.ts}] ${l.action} ${l.detail}`)
  ];
  box.textContent = combined.length ? combined.join("
") : "Hakuna kumbukumbu bado.";
}

async function refreshAdminState(source = "check") {
  const panel = document.getElementById("adminPanel");
  const pill = document.getElementById("gatePill");
  const msg = document.getElementById("gateMessage");

  const check = await requireBossSession();
  state.isBoss = check.allowed;
  if (panel) panel.hidden = !check.allowed;

  if (pill) {
    pill.className = check.allowed ? "pill ok" : "pill bad";
    pill.textContent = check.allowed ? "Boss Session" : "Gate Locked";
  }
  if (msg) {
    const reasons = {
      missing_config: "config.js bado ina placeholders; weka funguo halisi za Supabase.",
      no_session: "Hakuna session ya kuingia. Ingia kupitia fomu ya Boss.",
      rpc_error: "RPC ya is_uns_boss() imerudisha kosa.",
      not_boss: "Akaunti haina ruhusa ya is_uns_boss().",
      boss_ok: "Uthibitisho wa Boss umekubaliwa."
    };
    msg.textContent = reasons[check.reason] || "Imefungwa.";
  }

  logLocal("ADMIN_GATE", `${source} -> ${check.reason}`);

  if (check.allowed) {
    const [tiers, logs] = await Promise.all([fetchPricingTiers(), fetchAuditLogs()]);
    renderTiers(tiers.length ? tiers : DISTRIBUTOR_TIERS);
    renderAudit(logs);
  }
}

export function initApp() {
  renderCatalog();
  renderCart();
  renderTiers(DISTRIBUTOR_TIERS);
  renderAudit();

  document.getElementById("clearCartBtn")?.addEventListener("click", () => {
    state.cart = [];
    renderCart();
    logLocal("CART_CLEAR", "Kikapu kimesafishwa");
  });

  document.getElementById("brandLogo")?.addEventListener("click", () => {
    state.logoTaps += 1;
    logLocal("LOGO_TAP", `${state.logoTaps}/5`);
    if (state.logoTaps >= 5) {
      state.logoTaps = 0;
      refreshAdminState("5-tap");
    }
  });

  document.getElementById("openAdminBtn")?.addEventListener("click", () => {
    location.hash = "#admin";
    refreshAdminState("hash-btn");
  });

  window.addEventListener("hashchange", () => {
    if (location.hash === "#admin") refreshAdminState("hashchange");
  });

  document.getElementById("bossLoginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("bossEmail")?.value.trim() || "";
    const password = document.getElementById("bossPassword")?.value || "";
    const res = await signInWithEmail(email, password);
    if (!res.ok) {
      logLocal("AUTH_FAIL", res.error);
      return;
    }
    logLocal("AUTH_OK", email);
    await refreshAdminState("login");
  });

  document.getElementById("bossLogoutBtn")?.addEventListener("click", async () => {
    await signOutBoss();
    state.isBoss = false;
    document.getElementById("adminPanel")?.setAttribute("hidden", "");
    logLocal("AUTH_LOGOUT", "Umetoka");
    await refreshAdminState("logout");
  });

  document.getElementById("saveTierForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.isBoss) {
      logLocal("TIER_BLOCKED", "Inahitaji Boss Session halali");
      return;
    }
    const payload = {
      id: document.getElementById("tierId")?.value.trim(),
      name: document.getElementById("tierName")?.value.trim(),
      duration_months: Number(document.getElementById("tierMonths")?.value || 3),
      link_quota: Number(document.getElementById("tierQuota")?.value || 5),
      price_tzs: Number(document.getElementById("tierPrice")?.value || 25000)
    };
    const res = await upsertPricingTier(payload);
    logLocal(res.ok ? "TIER_SAVED" : "TIER_ERR", res.error || payload.id);
    if (res.ok) refreshAdminState("tier-save");
  });

  if (location.hash === "#admin") {
    refreshAdminState("initial-hash");
  }
}
