"use client";

import { useEffect, useState, useCallback } from "react";
import QRCode from "qrcode";

interface Pet {
  category: string;
  name?: string;
  rate: number;
  mutations?: string[];
  weight?: number;
  ready?: boolean;
  remainingSeconds?: number;
  rarity?: string;
  uid?: string;
  _equipped?: boolean;
  _bag?: boolean;
  _from?: string;
}

interface ToolItem {
  category?: string;
  name?: string;
  count?: number;
  itemType?: string;
}

interface Account {
  sourceAccount: string;
  money: number | null;
  speed: number | null;
  incomeAktif: number | null;
  incomePotensi: number | null;
  incomeEggBackpack: number | null;
  incomeEggSedangTumbuh: number | null;
  highValuePetTotal: number | null;
  kandangLevel: number | null;
  treadmillLevel: number | null;
  petsCount: number;
  stolenCount: number;
  bossToken?: number | null;
  mutationToken?: number | null;
  scrambleToken?: number | null;
  nitroToken?: number | null;
  spectralToken?: number | null;
  alienToken?: number | null;
  allMutationTokens?: Record<string, number> | null;
  maxTreadmillLevel?: number | null;
  maxKandangLevel?: number | null;
  trail?: string | null;
  growingEggCount?: number;
  backpackEggCount?: number;
  topPets: Pet[];
  online: boolean;
  forSale?: boolean;
  catalogPrice?: number;
  sold?: boolean;
  soldPrice?: number;
  soldAt?: number;
  detail?: {
    activePets?: Pet[];
    activeLimit?: number;
    allPets?: Pet[];
    growingEggs?: Pet[];
    backpackEggs?: Pet[];
    stolenItems?: Pet[];
    tools?: ToolItem[];
  };
}

function fmtMoney(v: number | null | undefined): string {
  if (v == null) return "-";
  const n = Number(v);
  const abs = Math.abs(n);
  if (abs >= 1e18) return "$" + (n / 1e18).toFixed(2) + "Qi";
  if (abs >= 1e15) return "$" + (n / 1e15).toFixed(2) + "Qa";
  if (abs >= 1e12) return "$" + (n / 1e12).toFixed(2) + "T";
  if (abs >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (abs >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (abs >= 1e3) return "$" + (n / 1e3).toFixed(2) + "K";
  return "$" + n.toFixed(0);
}

function fmtRate(v: number | null | undefined): string {
  return fmtMoney(v) + "/s";
}

function fmtCompact(v: number | null | undefined): string {
  if (v == null) return "-";
  const n = Number(v);
  const abs = Math.abs(n);
  if (abs >= 1e12) return (n / 1e12).toFixed(1) + "T+";
  if (abs >= 1e9) return (n / 1e9).toFixed(1) + "B+";
  if (abs >= 1e6) return (n / 1e6).toFixed(1) + "M+";
  if (abs >= 1e3) return (n / 1e3).toFixed(1) + "K+";
  return n.toLocaleString("en-US");
}

function fmtRupiah(v: number): string {
  return "Rp " + v.toLocaleString("id-ID");
}

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function accountNumber(name: string): number | null {
  const m = name.match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
}

function deviceBlockStart(num: number | null): number | null {
  if (num === null || isNaN(num)) return null;
  return Math.floor((num - 1) / 10) * 10 + 1;
}

function deviceLabel(name: string, devMap?: Record<string, string>): string | null {
  if (devMap && devMap[name]) return devMap[name];
  const start = deviceBlockStart(accountNumber(name));
  return start === null ? null : "SAE " + start;
}

function mutColor(mut: string): string {
  const m = mut.toLowerCase();
  if (m.includes("rainbow")) return "#9333ea";
  if (m.includes("golden")) return "#ca8a04";
  if (m.includes("diamond")) return "#2563eb";
  if (m.includes("titanium")) return "#64748b";
  return "#6366f1";
}

let iconIndex: Record<string, string> | null = null;
let iconIndexPromise: Promise<Record<string, string>> | null = null;
function loadIconIndex(): Promise<Record<string, string>> {
  if (iconIndex) return Promise.resolve(iconIndex);
  if (!iconIndexPromise) {
    iconIndexPromise = fetch("/icons/index.json")
      .then((r) => r.json())
      .then((data) => { iconIndex = data; return data; })
      .catch(() => { iconIndex = {}; return {}; });
  }
  return iconIndexPromise;
}
function petIconUrl(category: string, index: Record<string, string>): string | null {
  const filename = index[category];
  if (filename) return `/icons/normal/${encodeURIComponent(filename)}`;
  return null;
}
function petRarity(category: string, index: Record<string, string>): string | null {
  const filename = index[category];
  if (!filename) return null;
  const m = filename.match(/\[([^\]]+)\]/);
  return m ? m[1] : null;
}
function rarityColor(rarity: string | null): string {
  switch (rarity) {
    case "Divine": return "#e879f9";
    case "Eternal": return "#f97316";
    case "Secret": return "#ef4444";
    case "Cosmic": return "#22d3ee";
    case "Mythic": return "#a78bfa";
    case "Legendary": return "#fbbf24";
    case "Epic": return "#818cf8";
    case "Rare": return "#34d399";
    case "Uncommon": return "#94a3b8";
    default: return "var(--dim)";
  }
}
function mutationClass(name: string): string {
  const k = String(name || "").trim().toLowerCase();
  if (!k) return "pg-mutation mut-default";
  if (/^gold/.test(k)) return "pg-mutation mut-golden";
  if (/^silver/.test(k)) return "pg-mutation mut-silver";
  if (/^rainbow/.test(k)) return "pg-mutation mut-rainbow";
  if (/^fract/.test(k) || k === "boss fractured") return "pg-mutation mut-fractured";
  if (/^boss/.test(k)) return "pg-mutation mut-boss";
  if (/^sakura/.test(k)) return "pg-mutation mut-sakura";
  if (/^froz/.test(k) || k === "ice") return "pg-mutation mut-frozen";
  if (/^magma/.test(k) || k === "lava") return "pg-mutation mut-magma";
  if (/^candy/.test(k)) return "pg-mutation mut-candy";
  if (/^shock/.test(k)) return "pg-mutation mut-shocked";
  if (/^scare/.test(k)) return "pg-mutation mut-scared";
  if (/^alpha/.test(k)) return "pg-mutation mut-alpha";
  if (k === "2x" || /^double/.test(k)) return "pg-mutation mut-2x";
  if (/^nitro/.test(k)) return "pg-mutation mut-nitro";
  if (/^spectral/.test(k)) return "pg-mutation mut-spectral";
  if (/^enchant/.test(k)) return "pg-mutation mut-enchanted";
  if (/^scrambl/.test(k)) return "pg-mutation mut-scrambled";
  if (/^greatbloom/.test(k) || k === "spirit bloom") return "pg-mutation mut-spiritbloom";
  if (/^monstrous/.test(k) || k === "parasite") return "pg-mutation mut-parasite";
  return "pg-mutation mut-default";
}
function mutationLabel(name: string): string {
  const k = String(name || "").trim().toLowerCase();
  if (/^greatbloom/.test(k)) return "Spirit Bloom";
  if (/^monstrous/.test(k)) return "Parasite";
  return name;
}
function fmtCompactNum(v: number | null | undefined): string {
  if (v == null) return "-";
  const n = Number(v);
  const abs = Math.abs(n);
  if (abs >= 1e12) return (n / 1e12).toFixed(2) + "T";
  if (abs >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (abs >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (abs >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return n.toLocaleString("en-US");
}
function fmtEggTimer(secs: number): string {
  if (secs <= 0) return "0s";
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  const s = Math.floor(secs % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function PetIcon({ category, name, size = 32 }: { category: string; name: string; size?: number }) {
  const [index, setIndex] = useState<Record<string, string>>({});
  useEffect(() => { loadIconIndex().then(setIndex); }, []);
  const staticSrc = petIconUrl(category, index);
  const fallbackSrc = `/api/pet-icon?category=${encodeURIComponent(category)}`;
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setSrc(staticSrc); setFailed(false); }, [staticSrc]);
  if (!src || failed) {
    if (!staticSrc && !failed && category) {
      return <img src={fallbackSrc} alt={name} width={size} height={size} style={{ borderRadius: 6, objectFit: "contain", background: "#1c1c2b", flexShrink: 0 }} onError={() => setFailed(true)} />;
    }
    return <div style={{ width: size, height: size, borderRadius: 6, background: "#262640", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.35, color: "var(--dim)", flexShrink: 0 }}>{(name || "?")[0]}</div>;
  }
  return <img src={src} alt={name} width={size} height={size} style={{ borderRadius: 6, objectFit: "contain", background: "#1c1c2b", flexShrink: 0 }} onError={() => { if (staticSrc && !failed) setSrc(fallbackSrc); else setFailed(true); }} />;
}

function PetGrid({ pets, idx, showBadges = false }: { pets: Pet[]; idx: Record<string, string>; showBadges?: boolean }) {
  const sorted = [...(pets || [])].sort((a, b) => (b.rate || 0) - (a.rate || 0));
  if (sorted.length === 0) return <div className="detail-empty">Kosong.</div>;
  return (
    <div className="pet-grid">
      {sorted.map((p, i) => {
        const rar = petRarity(p.category, idx);
        const rc = rarityColor(rar);
        return (
          <div key={i} className="pg-card">
            {showBadges && (rar || p._equipped || p._bag) && (
              <div className="pg-badges">
                {rar && <span className="pg-badge-rarity" style={{ background: rc + "22", color: rc, border: `1px solid ${rc}66` }}>{rar.toUpperCase()}</span>}
                {p._equipped && <span className="pg-badge-role equipped">EQUIPPED</span>}
                {p._bag && !p._equipped && <span className="pg-badge-role bag">BAG</span>}
              </div>
            )}
            <PetIcon category={p.category} name={p.name || p.category} size={36} />
            <div className="pg-info">
              <div className="pg-name">{p.name || p.category}</div>
              <div className="pg-meta">
                <span className="pg-rate">{fmtRate(p.rate)}</span>
                {!showBadges && rar && <span className="pg-rarity" style={{ background: rc + "18", color: rc, border: `1px solid ${rc}33` }}>{rar}</span>}
                {p.weight != null && <span className="pg-weight-inline">{Number(p.weight).toLocaleString()} Kg</span>}
                {(Array.isArray(p.mutations) ? p.mutations : []).map((m, j) => <span key={j} className={mutationClass(m)}>{mutationLabel(m)}</span>)}
              </div>
              {showBadges && p.uid && <div className="pg-uid">UID: {String(p.uid).slice(0, 8)}</div>}
              {p._from && <div className="pg-from">{p._from}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function GrowingEggGrid({ eggs, idx }: { eggs: Pet[]; idx: Record<string, string> }) {
  if (!eggs || eggs.length === 0) return <div className="detail-empty">Tidak ada telur yang sedang tumbuh.</div>;
  const sorted = [...eggs].sort((a, b) => (a.remainingSeconds ?? 9999999) - (b.remainingSeconds ?? 9999999));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 10 }}>
      {sorted.map((egg, i) => {
        const isReady = egg.ready || (egg.remainingSeconds != null && egg.remainingSeconds <= 0);
        const remaining = egg.remainingSeconds ?? 0;
        const totalTime = 8 * 3600;
        const elapsed = totalTime - remaining;
        const pct = isReady ? 100 : Math.min(100, Math.max(0, Math.round((elapsed / totalTime) * 100)));
        const rar = petRarity(egg.category, idx);
        const rc = rarityColor(rar);
        const circumference = 2 * Math.PI * 17;
        const strokeDashoffset = circumference - (pct / 100) * circumference;
        const ringColor = isReady ? "var(--gold)" : "var(--green)";
        return (
          <div key={i} className={`egg-card ${isReady ? "ready" : ""}`}>
            <div className="egg-timer-ring">
              <svg width="44" height="44" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="17" fill="none" stroke="var(--card-border)" strokeWidth="3" />
                <circle cx="22" cy="22" r="17" fill="none" stroke={ringColor} strokeWidth="3" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} style={{ transition: "stroke-dashoffset .5s" }} />
              </svg>
              <span className="etr-text" style={{ color: ringColor }}>{pct}%</span>
            </div>
            <PetIcon category={egg.category} name={egg.name || egg.category} size={36} />
            <div className="egg-info">
              <div className="egg-name">{egg.name || egg.category}</div>
              <div className="egg-sub">
                <span className="egg-rate">{fmtRate(egg.rate)}</span>
                {rar && <span className="pg-rarity" style={{ background: rc + "18", color: rc, border: `1px solid ${rc}33` }}>{rar}</span>}
                {(Array.isArray(egg.mutations) ? egg.mutations : []).map((m, j) => <span key={j} className={mutationClass(m)}>{mutationLabel(m)}</span>)}
              </div>
              <div style={{ marginTop: 3, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                {isReady ? (
                  <span className="egg-ready-badge">SIAP MENETAS</span>
                ) : (
                  <span className="egg-time-label" style={{ color: "var(--green)" }}>{fmtEggTimer(remaining)} tersisa</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

type DetailTab = "pets" | "eggs" | "stolen" | "tools";

const POTENSI_EQUIP = 20;

function equipSlots(): number {
  return POTENSI_EQUIP;
}

function potensiEquip(a: Account): number {
  const d = a.detail;
  if (!d) return 0;
  const limit = POTENSI_EQUIP;
  const all = [
    ...(d.activePets || []),
    ...(d.allPets || []),
    ...(d.growingEggs || []),
    ...(d.backpackEggs || []),
  ];
  const seen = new Set<string>();
  const deduped: Pet[] = [];
  for (const p of all) {
    const k = `${p.category}|${(p.mutations || []).sort().join("+")}|${p.rate}`;
    if (!seen.has(k)) { seen.add(k); deduped.push(p); }
  }
  deduped.sort((a, b) => (b.rate || 0) - (a.rate || 0));
  let total = 0;
  for (let i = 0; i < Math.min(limit, deduped.length); i++) total += deduped[i].rate || 0;
  return total;
}

function calcAccountPrice(a: Account, rInc: number, rIncAktif: number, rSpd: number, rMutasi: number, rScramble: number, rNitro: number): number {
  const incB = potensiEquip(a) / 1e9;
  const incAktifB = (Number(a.incomeAktif) || 0) / 1e9;
  const spdB = (Number(a.speed) || 0) / 1e9;
  const mutasi = Number(a.mutationToken) || 0;
  const scramble = Number(a.scrambleToken) || 0;
  const nitro = Number(a.nitroToken) || 0;
  const priceValue = Math.round(
    incB * (rInc * 1000) +
    incAktifB * (rIncAktif * 1000) +
    spdB * (rSpd * 1000) +
    mutasi * (rMutasi * 1000) +
    scramble * (rScramble * 1000) +
    nitro * (rNitro * 1000)
  );
  return priceValue > 0 ? priceValue : 0;
}

type SortMode = "name" | "speed" | "income" | "money" | "pets" | "eggs" | "potensi" | "akun_baru" | "harga";
type TabMode = "catalog" | "sold";

export default function CatalogPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [soldAccounts, setSoldAccounts] = useState<Account[]>([]);
  const [deviceMap, setDeviceMap] = useState<Record<string, string>>({});
  const [sortMode, setSortMode] = useState<SortMode>("name");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [tabMode, setTabMode] = useState<TabMode>("catalog");
  const [actionMsg, setActionMsg] = useState<Record<string, string>>({});

  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [priceEditing, setPriceEditing] = useState<string | null>(null);
  const [priceInput, setPriceInput] = useState("");
  // Live rate inputs INSIDE the edit-price modal -- when set, the modal shows a
  // computed suggested price alongside the manual field so the operator can
  // apply the rate formula per-account (fills 0 if any rate is blank).
  const [editRateInc, setEditRateInc] = useState("");
  const [editRateIncAktif, setEditRateIncAktif] = useState("");
  const [editRateSpd, setEditRateSpd] = useState("");
  const [editRateMutasi, setEditRateMutasi] = useState("");
  const [editRateScramble, setEditRateScramble] = useState("");
  const [editRateNitro, setEditRateNitro] = useState("");
  const [priceSaving, setPriceSaving] = useState(false);
  const [soldModal, setSoldModal] = useState<string | null>(null);
  const [soldPrice, setSoldPrice] = useState("");
  const [soldLoading, setSoldLoading] = useState(false);
  const [soldError, setSoldError] = useState("");

  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateIncome, setRateIncome] = useState("0");
  const [rateIncomeAktif, setRateIncomeAktif] = useState("0");
  const [rateSpeed, setRateSpeed] = useState("0");
  const [rateMutasi, setRateMutasi] = useState("0");
  const [rateScramble, setRateScramble] = useState("0");
  const [rateNitro, setRateNitro] = useState("0");
  const [rateApplying, setRateApplying] = useState(false);

  async function unmarkForSale(account: string) {
    setActionMsg((prev) => ({ ...prev, [account]: "Memproses..." }));
    try {
      const res = await fetch("/api/mark-forsale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account, forSale: false }),
      });
      const body = await res.json();
      if (res.ok && body.ok) {
        setAccounts((prev) => prev.filter((a) => a.sourceAccount !== account));
      } else {
        setActionMsg((prev) => ({ ...prev, [account]: "Gagal: " + (body.error || "unknown") }));
      }
    } catch (e: any) {
      setActionMsg((prev) => ({ ...prev, [account]: "Gagal: " + e.message }));
    }
  }

  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; account: string } | null>(null);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [resettingPrices, setResettingPrices] = useState(false);
  // Multi-select for bulk set-harga on selected accounts. Keyed by
  // sourceAccount; toggled by the checkbox at the top-left of each card.
  const [selectedAccountIds, setSelectedAccountIds] = useState<Record<string, boolean>>({});
  const [selectedSoldIds, setSelectedSoldIds] = useState<Record<string, boolean>>({});
  const [selectionModalOpen, setSelectionModalOpen] = useState(false);
  const [selectionPriceInput, setSelectionPriceInput] = useState("");
  const [selectionSaving, setSelectionSaving] = useState(false);
  // Pre-generate filter modal for rangkuman.
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [summaryFilterPriced, setSummaryFilterPriced] = useState(false);
  const [summaryFilterMutation, setSummaryFilterMutation] = useState(false);
  type SummarySort = "nomor" | "speed_desc" | "income_desc" | "harga_asc" | "harga_desc";
  const [summarySort, setSummarySort] = useState<SummarySort>("nomor");

  const [detailOpen, setDetailOpen] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("pets");
  const [iconIdx, setIconIdx] = useState<Record<string, string>>({});
  const [rarityFilter, setRarityFilter] = useState<string>("ALL");
  useEffect(() => { loadIconIndex().then(setIconIdx); }, []);
  useEffect(() => { setRarityFilter("ALL"); }, [detailTab]);

  // Build + capture a single PNG that lists every catalog account (code | speed |
  // income potensi | total telur | mutasi | harga) with a police-line style
  // watermark and a QR to the seller's Facebook, then trigger download. The
  // whole thing is a temporary offscreen DOM node -- no react tree pollution.
  // Read the current filter+sort state and return the accounts to include in
  // the poster. Kept as a closure so both the modal preview count and the
  // actual capture share the exact same source of truth.
  function filteredSummaryRows(): Account[] {
    const filtered = accounts.filter((a) => {
      if (summaryFilterPriced && !(a.catalogPrice && a.catalogPrice > 0)) return false;
      if (summaryFilterMutation && !((a.mutationToken || 0) > 0)) return false;
      return true;
    });
    const sorted = filtered.slice();
    switch (summarySort) {
      case "speed_desc":
        sorted.sort((a, b) => (Number(b.speed) || 0) - (Number(a.speed) || 0));
        break;
      case "income_desc":
        sorted.sort((a, b) => potensiEquip(b) - potensiEquip(a));
        break;
      case "harga_asc":
        sorted.sort((a, b) => (a.catalogPrice || Infinity) - (b.catalogPrice || Infinity));
        break;
      case "harga_desc":
        sorted.sort((a, b) => (b.catalogPrice || 0) - (a.catalogPrice || 0));
        break;
      default: // nomor
        sorted.sort((a, b) => {
          const na = accountNumber(a.sourceAccount) ?? 0;
          const nb = accountNumber(b.sourceAccount) ?? 0;
          return na - nb;
        });
    }
    return sorted;
  }

  async function downloadSummary() {
    if (summaryBusy) return;
    const rows = filteredSummaryRows();
    if (rows.length === 0) {
      alert("Tidak ada akun yang cocok dengan filter.");
      return;
    }
    setSummaryModalOpen(false);
    setSummaryBusy(true);
    const totalHarga = rows.reduce((s, a) => s + (a.catalogPrice || 0), 0);

    let qrDataUrl = "";
    try {
      qrDataUrl = await QRCode.toDataURL("https://www.facebook.com/naruaho", {
        width: 220,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
    } catch {}

    let iconIdx: Record<string, string> = {};
    try {
      const idxRes = await fetch("/icons/index.json");
      iconIdx = await idxRes.json();
    } catch {}

    function isDivine(category: string): boolean {
      const filename = iconIdx[category];
      if (!filename) return false;
      const m = filename.match(/\[([^\]]+)\]/);
      return m ? m[1] === "Divine" : false;
    }

    function divineCount(a: Account): number {
      const pools: Pet[] = [];
      if (a.detail) {
        if (a.detail.activePets) pools.push(...a.detail.activePets);
        if (a.detail.allPets) pools.push(...a.detail.allPets);
        if (a.detail.growingEggs) pools.push(...a.detail.growingEggs);
        if (a.detail.backpackEggs) pools.push(...a.detail.backpackEggs);
      }
      if (a.topPets) pools.push(...a.topPets);
      const seen = new Set<string>();
      let count = 0;
      for (const p of pools) {
        const k = `${p.category}|${(p.mutations || []).sort().join("+")}|${p.rate}`;
        if (seen.has(k)) continue;
        seen.add(k);
        if (isDivine(p.category)) count++;
      }
      return count;
    }

    function eggTotal(a: Account): number {
      const d = a.detail;
      if (d) {
        const g = d.growingEggs?.length || 0;
        const b = d.backpackEggs?.length || 0;
        if (g + b > 0) return g + b;
      }
      return a.stolenCount || 0;
    }

    function accCode(name: string): string {
      const m = name.match(/(\d+)$/);
      const digits = m ? m[1] : "";
      const lettersPart = digits ? name.slice(0, name.length - digits.length) : name;
      let caps = "";
      for (const ch of lettersPart) {
        if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) caps += ch;
      }
      if (!caps) caps = lettersPart.slice(0, 2).toUpperCase();
      return caps + digits;
    }

    function topPetLabel(a: Account): { text: string; rate: string; muts: string[] } {
      const pools: Pet[] = [];
      if (a.topPets) pools.push(...a.topPets);
      if (a.detail) {
        if (a.detail.activePets) pools.push(...a.detail.activePets);
        if (a.detail.allPets) pools.push(...a.detail.allPets);
        if (a.detail.growingEggs) pools.push(...a.detail.growingEggs);
        if (a.detail.backpackEggs) pools.push(...a.detail.backpackEggs);
      }
      const best = pools.sort((x, y) => (y.rate || 0) - (x.rate || 0))[0];
      if (!best) return { text: "—", rate: "", muts: [] };
      const name = best.name || best.category || "?";
      const muts = (best.mutations || []).map((m: string) => m.toUpperCase());
      return { text: name, rate: fmtRate(best.rate || 0), muts };
    }
    function escHtml(s: string): string {
      return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    const COLS = 4;
    const CANVAS_W = 1080;
    const HEADER_H = 140;
    const FOOTER_H = 50;
    const CARD_GAP = 16;
    const SIDE_PAD = 40;
    const CARD_W = Math.floor((CANVAS_W - SIDE_PAD * 2 - CARD_GAP * (COLS - 1)) / COLS);
    const CARD_H = 340;
    const gridRows = Math.ceil(rows.length / COLS);
    const GRID_H = gridRows * CARD_H + (gridRows - 1) * CARD_GAP;
    const CANVAS_H = HEADER_H + 24 + GRID_H + 24 + FOOTER_H;

    const cards = rows.map((a) => {
      const tp = topPetLabel(a);
      const incAktif = a.incomeAktif != null ? fmtRate(a.incomeAktif) : "—";
      const incPotensi = fmtRate(potensiEquip(a));
      const tokenItems = [
        { label: "Boss", val: a.mutationToken || 0, color: "#a78bfa" },
        { label: "Scramble", val: a.scrambleToken || 0, color: "#34d399" },
        { label: "Nitro", val: a.nitroToken || 0, color: "#d97706" },
        { label: "Spectral", val: a.spectralToken || 0, color: "#6366f1" },
        { label: "Alien", val: a.alienToken || 0, color: "#22c55e" },
      ];
      const tokenHtml = tokenItems.map(t =>
        `<div class="tk-item"><span class="tk-label">${t.label}</span><span class="tk-val" style="color:${t.color}">${t.val > 0 ? t.val : "—"}</span></div>`
      ).join("");
      const mutBadges = tp.muts.length > 0
        ? `<div class="card-mut-row">${tp.muts.map(m => `<span class="card-mut" data-m="${escHtml(m)}">${escHtml(m)}</span>`).join("")}</div>`
        : "";
      const petVal = tp.text === "—"
        ? `<span style="color:#94a3b8">—</span>`
        : `<span class="pet-name">${escHtml(tp.text)}</span> <span class="pet-rate">${tp.rate}</span>`;
      return `
        <div class="rk-card">
          <div class="card-top">
            <span class="card-code">${accCode(a.sourceAccount)}</span>
            <span class="card-speed">&#x1F45F; ${fmtCompact(a.speed)}</span>
          </div>
          <div class="card-row"><span class="card-lbl">Income Aktif</span><span class="card-val cv-aktif">${incAktif}</span></div>
          <div class="card-row"><span class="card-lbl">Income Potensi</span><span class="card-val cv-potensi">${incPotensi}</span></div>
          <div class="card-row card-row-stack"><div class="card-row" style="border:none;padding:0;width:100%"><span class="card-lbl">Top Pet</span><span class="card-val cv-pet">${petVal}</span></div>${mutBadges}</div>
          <div class="card-row"><span class="card-lbl">Divine</span><span class="card-val cv-divine">${divineCount(a) || "—"}</span></div>
          <div class="card-row"><span class="card-lbl">Telur</span><span class="card-val">${eggTotal(a)}</span></div>
          <div class="card-tokens">${tokenHtml}</div>
          <div class="card-price">${a.catalogPrice ? fmtRupiah(a.catalogPrice) : "—"}</div>
        </div>
      `;
    }).join("");

    const container = document.createElement("div");
    container.style.cssText = `position:fixed;left:-9999px;top:0;width:${CANVAS_W}px;height:${CANVAS_H}px;background:#f8fafc;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;color:#0f172a;`;
    container.innerHTML = `
      <style>
        .rk-wrap { position: relative; width: ${CANVAS_W}px; min-height: ${CANVAS_H}px; overflow: hidden; display: flex; flex-direction: column; background: #f1f5f9; }
        .rk-wm {
          position: absolute; top: -300px; left: -300px; right: -300px; bottom: -300px;
          pointer-events: none; z-index: 20;
          display: flex; flex-direction: column; gap: 40px; padding: 30px 0;
          transform: rotate(-22deg);
        }
        .rk-wm-row { display: flex; gap: 70px; white-space: nowrap; }
        .rk-wm-row.stagger { padding-left: 140px; }
        .rk-wm span { color: rgba(120,130,155,0.13); font-weight: 900; font-size: 30px; letter-spacing: 4px; flex-shrink: 0; }

        .rk-header {
          background: linear-gradient(135deg,#0f172a,#1e293b);
          color: #fff; height: ${HEADER_H}px; padding: 18px ${SIDE_PAD}px; display: flex; align-items: center; gap: 18px;
          border-bottom: 4px solid #facc15; flex-shrink: 0; box-sizing: border-box;
        }
        .rk-header h1 { margin: 0; font-size: 28px; font-weight: 900; letter-spacing: 0.5px; }
        .rk-header .sub { color: #cbd5e1; font-size: 13px; margin-top: 6px; }
        .rk-header .qr { margin-left: auto; background: #fff; padding: 5px; border-radius: 8px; flex-shrink: 0; }
        .rk-header .qr img { display: block; width: 80px; height: 80px; }
        .rk-header .qr-info { color: #f8fafc; font-size: 12px; text-align: right; flex-shrink: 0; }
        .rk-header .qr-info .u { font-weight: 900; font-size: 15px; color: #facc15; }

        .rk-grid {
          display: grid; grid-template-columns: repeat(${COLS}, ${CARD_W}px);
          gap: ${CARD_GAP}px; padding: 24px ${SIDE_PAD}px;
          position: relative; z-index: 3; flex: 1;
        }
        .rk-card {
          background: #fff; border-radius: 12px; padding: 16px;
          border: 2px solid #e2e8f0; display: flex; flex-direction: column; gap: 6px;
          box-sizing: border-box; overflow: hidden;
        }
        .card-top { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
        .card-code { font-size: 22px; font-weight: 900; color: #1e40af; }
        .card-speed { font-size: 14px; font-weight: 800; color: #5b8dde; margin-left: auto; }
        .card-mut {
          display: inline-block; padding: 2px 8px; border-radius: 4px;
          font-size: 10px; font-weight: 900; letter-spacing: .5px;
          background: #e0e7ff; color: #3730a3; flex-shrink: 0;
        }
        .card-mut[data-m*="RAINBOW"] { background: linear-gradient(90deg,#fecaca,#fed7aa,#fef08a,#bbf7d0,#bae6fd,#c7d2fe,#e9d5ff); color: #4c1d95; }
        .card-mut[data-m*="GOLDEN"] { background: #fef3c7; color: #92400e; }
        .card-mut[data-m*="DIAMOND"] { background: #dbeafe; color: #1e40af; }
        .card-mut[data-m*="TITANIUM"] { background: #e2e8f0; color: #334155; }

        .card-row { display: flex; justify-content: space-between; align-items: center; font-size: 13px; padding: 3px 0; border-bottom: 1px solid #f1f5f9; }
        .card-row-stack { flex-direction: column; align-items: flex-start; gap: 2px; }
        .card-mut-row { display: flex; gap: 4px; flex-wrap: wrap; }
        .card-lbl { color: #64748b; font-weight: 600; }
        .card-val { font-weight: 800; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 60%; }
        .cv-aktif { color: #0f172a; }
        .cv-potensi { color: #d45f5f; }
        .cv-pet { color: #0f172a; font-size: 12px; }
        .cv-divine { color: #6d28d9; }
        .pet-name { font-weight: 800; }
        .pet-rate { color: #16a34a; font-weight: 800; font-size: 11px; }

        .card-tokens {
          display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
          margin-top: 4px; padding: 8px; background: #f8fafc; border-radius: 8px;
        }
        .tk-item { display: flex; justify-content: space-between; font-size: 11px; padding: 2px 4px; }
        .tk-label { color: #94a3b8; font-weight: 600; }
        .tk-val { font-weight: 900; }

        .card-price {
          margin-top: auto; padding-top: 8px; border-top: 2px solid #e2e8f0;
          font-size: 18px; font-weight: 900; color: #16a34a; text-align: center;
        }

        .rk-foot {
          height: ${FOOTER_H}px; padding: 12px ${SIDE_PAD}px; display: flex; align-items: center; justify-content: center;
          text-align: center; background: #0f172a; color: #cbd5e1; font-size: 13px;
          position: relative; z-index: 3; border-top: 2px solid #facc15;
          flex-shrink: 0; box-sizing: border-box;
        }
        .rk-foot strong { color: #facc15; }
      </style>
      <div class="rk-wrap">
        <div class="rk-header">
          <div>
            <h1>Katalog Akun Steal an Egg</h1>
            <div class="sub">Mas Naru — Jual Akun SAE Bergaransi Capcay</div>
          </div>
          <div class="qr">${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR" />` : ""}</div>
          <div class="qr-info">
            <div class="u">Mas Naru</div>
            <div>facebook.com/naruaho</div>
            <div style="margin-top:4px">Scan untuk hubungi</div>
          </div>
        </div>

        <div class="rk-grid">${cards}</div>

        <div class="rk-foot">
          Poster resmi dari <strong>Mas Naru</strong> — Kalau tidak ada QR / watermark, itu POSTER PALSU.
        </div>

        <div class="rk-wm">
          ${Array.from({ length: Math.ceil(CANVAS_H / 50) }).map((_, r) => `
            <div class="rk-wm-row ${r % 2 === 1 ? "stagger" : ""}">
              ${Array.from({ length: 12 }).map(() => "<span>MAS NARU</span>").join("")}
            </div>
          `).join("")}
        </div>
      </div>
    `;
    document.body.appendChild(container);

    try {
      // firstElementChild would be the <style> node (empty box -> broken PNG),
      // so grab the actual content wrapper by class instead.
      const target = container.querySelector<HTMLElement>(".rk-wrap");
      if (!target) throw new Error("rangkuman container tidak terbentuk");

      // Wait for the QR <img> (data URL) + first layout pass, then wait for
      // any pending image decodes so the capture never fires before render.
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const imgs = Array.from(target.querySelectorAll("img"));
      await Promise.all(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) return Promise.resolve();
          return new Promise<void>((res) => {
            img.addEventListener("load", () => res(), { once: true });
            img.addEventListener("error", () => res(), { once: true });
          });
        })
      );
      await new Promise((r) => setTimeout(r, 100));

      const isMobile = /Mobi|Android/i.test(navigator.userAgent || "");
      const scale = isMobile ? 1.5 : 2;

      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(target, {
        scale,
        backgroundColor: "#f8fafc",
        useCORS: true,
        width: target.offsetWidth,
        height: target.offsetHeight,
        windowWidth: target.offsetWidth,
      });
      if (!canvas.width || !canvas.height) throw new Error("hasil capture kosong");

      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `Rangkuman-Katalog-MasNaru-${dateStr}.png`;
      link.href = dataUrl;
      // Some Android browsers ignore programmatic download from an offscreen
      // link -- append it first so the click reaches a real handler.
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e: any) {
      alert("Gagal generate rangkuman: " + e.message);
    } finally {
      document.body.removeChild(container);
      setSummaryBusy(false);
    }
  }

  function downloadAllPosters(section: "full" | "top" | "bottom" = "full") {
    if (visible.length === 0) return;
    if (batchProgress) return;
    const withPrice = visible;
    setBatchProgress({ current: 0, total: withPrice.length, account: "" });
    const sectionSuffix = section === "full" ? "" : section === "top" ? "-Top" : "-Bottom";

    let idx = 0;
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1200px;height:2000px;border:none;opacity:0;pointer-events:none;";
    document.body.appendChild(iframe);

    function onMessage(ev: MessageEvent) {
      if (ev.data?.type === "poster-ready" || ev.data?.type === "poster-error") {
        if (ev.data.type === "poster-ready" && ev.data.dataUrl) {
          const link = document.createElement("a");
          const digits = (ev.data.account as string).match(/(\d+)$/)?.[1] || "";
          const price = Number(ev.data.price) || 0;
          const priceSuffix = price > 0 ? `-${Math.round(price / 1000)}k` : "";
          link.download = `Blekok-${digits}${priceSuffix}${sectionSuffix}.png`;
          link.href = ev.data.dataUrl;
          link.click();
        }
        idx++;
        if (idx < withPrice.length) {
          loadNext();
        } else {
          window.removeEventListener("message", onMessage);
          document.body.removeChild(iframe);
          setBatchProgress(null);
        }
      }
    }
    window.addEventListener("message", onMessage);

    function loadNext() {
      const a = withPrice[idx];
      setBatchProgress({ current: idx + 1, total: withPrice.length, account: a.sourceAccount });
      iframe.src = `/poster?account=${encodeURIComponent(a.sourceAccount)}&catalogPrice=${a.catalogPrice || 0}&autoDownload=1&section=${section}`;
    }
    loadNext();
  }

  async function resetAllPrices() {
    if (!window.confirm("Reset SEMUA harga akun di katalog ke Rp 0?\n\nAksi ini tidak bisa dibatalkan.")) return;
    setResettingPrices(true);
    try {
      const res = await fetch("/api/reset-catalog-prices", { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        setAccounts((prev) => prev.map((a) => ({ ...a, catalogPrice: 0 })));
        alert(`Reset selesai: ${data.updated} akun di-reset`);
      } else {
        alert("Gagal: " + data.error);
      }
    } catch (e: any) {
      alert("Gagal: " + e.message);
    }
    setResettingPrices(false);
  }

  async function saveCatalogPrice(account: string) {
    const val = Number(priceInput);
    if (isNaN(val) || val < 0) return;
    setPriceSaving(true);
    try {
      const res = await fetch("/api/set-catalog-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account, price: val }),
      });
      if (res.ok) {
        setAccounts((prev) =>
          prev.map((a) => a.sourceAccount === account ? { ...a, catalogPrice: val } : a)
        );
        setPriceEditing(null);
      }
    } catch {}
    setPriceSaving(false);
  }

  // Apply one flat price to every currently-selected account. Runs the writes
  // sequentially so a slow endpoint doesn't slam Redis, then closes the modal
  // and clears the selection.
  async function applySelectedPrice() {
    const price = Number(selectionPriceInput);
    if (!Number.isFinite(price) || price < 0) return;
    const targets = Object.entries(selectedAccountIds).filter(([, v]) => v).map(([k]) => k);
    if (targets.length === 0) return;
    setSelectionSaving(true);
    try {
      for (const account of targets) {
        await fetch("/api/set-catalog-price", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account, price }),
        });
      }
      setAccounts((prev) => prev.map((a) => (selectedAccountIds[a.sourceAccount] ? { ...a, catalogPrice: price } : a)));
      setSelectionModalOpen(false);
      setSelectedAccountIds({});
      setSelectionPriceInput("");
    } catch (e: any) {
      alert("Gagal simpan harga: " + e.message);
    } finally {
      setSelectionSaving(false);
    }
  }

  async function applyBulkRates() {
    const rInc = parseFloat(rateIncome) || 0;
    const rIncAkt = parseFloat(rateIncomeAktif) || 0;
    const rSpd = parseFloat(rateSpeed) || 0;
    const rMut = parseFloat(rateMutasi) || 0;
    const rScr = parseFloat(rateScramble) || 0;
    const rNit = parseFloat(rateNitro) || 0;
    if (rInc <= 0 && rIncAkt <= 0 && rSpd <= 0 && rMut <= 0 && rScr <= 0 && rNit <= 0) {
      alert("Isi minimal salah satu rate!");
      return;
    }
    setRateApplying(true);
    try {
      const updates: { account: string; price: number }[] = [];
      const updatedAccounts = accounts.map((a) => {
        const newPrice = calcAccountPrice(a, rInc, rIncAkt, rSpd, rMut, rScr, rNit);
        if (newPrice > 0) updates.push({ account: a.sourceAccount, price: newPrice });
        return { ...a, catalogPrice: newPrice > 0 ? newPrice : a.catalogPrice };
      });

      // Save each to Redis
      for (const u of updates) {
        await fetch("/api/set-catalog-price", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account: u.account, price: u.price }),
        });
      }
      setAccounts(updatedAccounts);
      setRateModalOpen(false);
    } catch (e: any) {
      alert("Error: " + e.message);
    } finally {
      setRateApplying(false);
    }
  }

  async function markSold() {
    if (!soldModal) return;
    const price = Number(soldPrice);
    if (isNaN(price) || price <= 0) {
      setSoldError("Masukkan harga yang valid.");
      return;
    }
    setSoldLoading(true);
    setSoldError("");
    try {
      const res = await fetch("/api/mark-sold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: soldModal, price }),
      });
      const body = await res.json();
      if (res.ok && body.ok) {
        setAccounts((prev) => prev.filter((a) => a.sourceAccount !== soldModal));
        setSoldModal(null);
        setSoldPrice("");
        fetchSoldAccounts();
      } else {
        setSoldError(body.error || "Gagal menandai terjual.");
      }
    } catch (e: any) {
      setSoldError(e.message);
    } finally {
      setSoldLoading(false);
    }
  }

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/catalog-accounts");
      const data = await res.json();
      setAccounts(data.accounts || []);
      if (data.deviceMap) setDeviceMap(data.deviceMap);
    } catch {}
  }, []);

  const fetchSoldAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/sold-accounts");
      const data = await res.json();
      setSoldAccounts(data.accounts || []);
    } catch {}
  }, []);

  useEffect(() => {
    fetchAccounts();
    fetchSoldAccounts();
    const id = setInterval(() => {
      fetchAccounts();
      fetchSoldAccounts();
    }, 10000);
    return () => clearInterval(id);
  }, [fetchAccounts, fetchSoldAccounts]);

  function filtered(): Account[] {
    let list = tabMode === "catalog" ? [...accounts] : [...soldAccounts];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (a) =>
          a.sourceAccount.toLowerCase().includes(q) ||
          (deviceLabel(a.sourceAccount, deviceMap) || "").toLowerCase().includes(q)
      );
    }
    const minP = Number(minPrice) * 1000;
    if (minP > 0) {
      if (tabMode === "catalog") {
        list = list.filter((a) => (a.catalogPrice || 0) >= minP);
      } else {
        list = list.filter((a) => (a.soldPrice || 0) >= minP);
      }
    }
    const maxP = Number(maxPrice) * 1000;
    if (maxP > 0) {
      if (tabMode === "catalog") {
        list = list.filter((a) => (a.catalogPrice || 0) > 0 && (a.catalogPrice || 0) <= maxP);
      } else {
        list = list.filter((a) => (a.soldPrice || 0) > 0 && (a.soldPrice || 0) <= maxP);
      }
    }
    if (tabMode === "sold") {
      list.sort((a, b) => (b.soldAt || 0) - (a.soldAt || 0));
      return list;
    }
    switch (sortMode) {
      case "speed":
        list.sort((a, b) => (Number(b.speed) || 0) - (Number(a.speed) || 0));
        break;
      case "income":
        list.sort((a, b) => (Number(b.incomeAktif) || 0) - (Number(a.incomeAktif) || 0));
        break;
      case "money":
        list.sort((a, b) => (Number(b.money) || 0) - (Number(a.money) || 0));
        break;
      case "pets":
        list.sort((a, b) => (b.petsCount || 0) - (a.petsCount || 0));
        break;
      case "eggs":
        list.sort((a, b) => (b.stolenCount || 0) - (a.stolenCount || 0));
        break;
      case "potensi":
        list.sort((a, b) => potensiEquip(b) - potensiEquip(a));
        break;
      case "akun_baru":
        list = list.filter((a) => (a.treadmillLevel ?? -1) === 1);
        list.sort((a, b) => potensiEquip(b) - potensiEquip(a));
        break;
      case "harga":
        list.sort((a, b) => (b.catalogPrice || 0) - (a.catalogPrice || 0));
        break;
      default:
        list.sort((a, b) => {
          const na = accountNumber(a.sourceAccount);
          const nb = accountNumber(b.sourceAccount);
          if (na !== null && nb !== null) return na - nb;
          return a.sourceAccount.localeCompare(b.sourceAccount);
        });
    }
    return list;
  }

  const visible = filtered();
  const activeList = tabMode === "catalog" ? accounts : soldAccounts;
  const onlineCount = activeList.filter((a) => a.online).length;
  const totalMoney = activeList.reduce((s, a) => s + (Number(a.money) || 0), 0);
  const totalSpeed = activeList.reduce((s, a) => s + (Number(a.speed) || 0), 0);
  const totalPets = activeList.reduce((s, a) => s + (a.petsCount || 0), 0);
  const totalStolen = activeList.reduce((s, a) => s + (a.stolenCount || 0), 0);
  const totalSoldRevenue = soldAccounts.reduce((s, a) => s + (a.soldPrice || 0), 0);
  const estimasiPendapatan = accounts.reduce((s, a) => s + (a.catalogPrice || 0), 0);

  const previewIncRate = parseFloat(rateIncome) || 0;
  const previewIncAktifRate = parseFloat(rateIncomeAktif) || 0;
  const previewSpeedRate = parseFloat(rateSpeed) || 0;
  const previewMutasiRate = parseFloat(rateMutasi) || 0;
  const previewScrambleRate = parseFloat(rateScramble) || 0;
  const previewNitroRate = parseFloat(rateNitro) || 0;
  const previewTotalRev = accounts.reduce((sum, a) => sum + calcAccountPrice(a, previewIncRate, previewIncAktifRate, previewSpeedRate, previewMutasiRate, previewScrambleRate, previewNitroRate), 0);
  const previewPricedCount = accounts.filter((a) => calcAccountPrice(a, previewIncRate, previewIncAktifRate, previewSpeedRate, previewMutasiRate, previewScrambleRate, previewNitroRate) > 0).length;

  return (
    <div>
      <style>{`
        :root {
          --bg: #0b0b12; --card: #14141f; --card-border: #262636;
          --ink: #e8e8f0; --dim: #8b8ba3; --accent: #a78bfa; --accent2: #22d3ee;
          --green: #34d399; --gold: #fbbf24; --red: #f87171;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: var(--bg); color: var(--ink); font-family: -apple-system, "Segoe UI", Roboto, sans-serif; }

        .topbar {
          background: var(--card); border-bottom: 1px solid var(--card-border);
          padding: 16px 28px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
          position: sticky; top: 0; z-index: 50;
        }
        .topbar h1 { font-size: 20px; color: var(--ink); }

        .tab-bar {
          display: flex; gap: 0; padding: 0 28px; margin-top: 12px;
        }
        .tab-btn {
          background: var(--card); color: var(--dim); border: 1px solid var(--card-border);
          border-bottom: none; border-radius: 10px 10px 0 0;
          padding: 10px 24px; font-size: 13px; font-weight: 700; cursor: pointer;
          transition: all .15s;
        }
        .tab-btn.active { background: var(--bg); color: var(--ink); border-color: var(--accent); border-bottom: 1px solid var(--bg); }
        .tab-btn .tab-badge {
          display: inline-block; background: var(--accent); color: #1a1030;
          font-size: 10px; font-weight: 800; border-radius: 8px; padding: 1px 7px; margin-left: 8px;
        }
        .tab-btn.sold-tab .tab-badge { background: var(--red); color: #fff; }

        .controls {
          padding: 16px 28px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
        }
        .controls label { color: var(--dim); font-size: 12px; font-weight: 700; }
        .controls select, .controls input {
          background: var(--card); color: var(--ink); border: 1px solid var(--card-border);
          border-radius: 8px; padding: 6px 10px; font-size: 12px; font-weight: 700;
        }
        .controls select:focus, .controls input:focus { outline: none; border-color: var(--accent); }
        .viewtoggle {
          margin-left: auto; display: flex; gap: 4px;
        }
        .viewtoggle button {
          background: var(--card); color: var(--dim); border: 1px solid var(--card-border);
          border-radius: 6px; padding: 5px 10px; font-size: 12px; font-weight: 700; cursor: pointer;
        }
        .viewtoggle button.active { background: var(--accent); color: #1a1030; border-color: var(--accent); }

        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; padding: 0 28px 16px; }
        .scard { background: var(--card); border: 1px solid var(--card-border); border-radius: 12px; padding: 12px 14px; }
        .scard .slabel { color: var(--dim); font-size: 10px; font-weight: 700; letter-spacing: .5px; }
        .scard .sval { font-size: 22px; font-weight: 800; margin-top: 4px; }

        .catalog-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 16px; padding: 0 28px 28px;
        }
        .catalog-card {
          background: var(--card); border: 1px solid var(--card-border); border-radius: 16px;
          padding: 20px; transition: border-color .15s; position: relative; overflow: hidden;
        }
        .catalog-card:hover { border-color: var(--accent); }
        .catalog-card.sold-card { opacity: 1; }
        .catalog-card.sold-card .sold-overlay {
          position: absolute; inset: 0; background: rgba(20, 20, 31, 0.75);
          display: flex; align-items: center; justify-content: center;
          z-index: 10; pointer-events: none;
        }
        .sold-watermark {
          border: 4px solid var(--red); border-radius: 12px; padding: 12px 32px;
          transform: rotate(-18deg);
        }
        .sold-watermark span {
          font-size: 36px; font-weight: 900; color: var(--red); letter-spacing: 6px;
          text-transform: uppercase;
        }
        .cc-head { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; }
        .cc-dot { width: 10px; height: 10px; border-radius: 50%; }
        .cc-dot.on { background: var(--green); box-shadow: 0 0 6px var(--green); }
        .cc-dot.off { background: #555; }
        .cc-name { font-size: 18px; font-weight: 800; }
        .cc-device { color: var(--accent2); font-size: 13px; font-weight: 700; }
        .cc-status { margin-left: auto; font-size: 11px; color: var(--dim); }

        .cc-stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 14px; }
        .cc-stat .cslabel { font-size: 10px; font-weight: 700; color: var(--dim); }
        .cc-stat .csval { font-size: 16px; font-weight: 700; }
        .cc-stat.speed .csval { color: var(--accent); }
        .cc-stat.money .csval { color: var(--gold); }
        .cc-stat.income .csval { color: var(--green); }
        .cc-stat.cc-mut { background: linear-gradient(135deg, #7c3aed, #a78bfa); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-mut .cslabel { color: #fff; }
        .cc-stat.cc-mut .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-scramble { background: linear-gradient(135deg, #059669, #34d399); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-scramble .cslabel { color: #fff; }
        .cc-stat.cc-scramble .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-nitro { background: linear-gradient(135deg, #d97706, #fbbf24); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-nitro .cslabel { color: #fff; }
        .cc-stat.cc-nitro .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-spectral { background: linear-gradient(135deg, #6366f1, #a5b4fc); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-spectral .cslabel { color: #fff; }
        .cc-stat.cc-spectral .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-alien { background: linear-gradient(135deg, #22c55e, #86efac); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-alien .cslabel { color: #fff; }
        .cc-stat.cc-alien .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-darkmatter { background: linear-gradient(135deg, #1e1b4b, #312e81); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-darkmatter .cslabel { color: #fff; }
        .cc-stat.cc-darkmatter .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-arctic { background: linear-gradient(135deg, #0c4a6e, #0ea5e9); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-arctic .cslabel { color: #fff; } .cc-stat.cc-arctic .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-aurora { background: linear-gradient(135deg, #064e3b, #10b981); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-aurora .cslabel { color: #fff; } .cc-stat.cc-aurora .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-maple { background: linear-gradient(135deg, #78350f, #f59e0b); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-maple .cslabel { color: #fff; } .cc-stat.cc-maple .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-frostbite { background: linear-gradient(135deg, #164e63, #22d3ee); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-frostbite .cslabel { color: #fff; } .cc-stat.cc-frostbite .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-greatbloom { background: linear-gradient(135deg, #701a75, #d946ef); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-greatbloom .cslabel { color: #fff; } .cc-stat.cc-greatbloom .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-blacklisted { background: linear-gradient(135deg, #450a0a, #991b1b); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-blacklisted .cslabel { color: #fff; } .cc-stat.cc-blacklisted .csval { color: #fff; font-weight: 800; }
        .cc-stat.cc-dynamic { background: linear-gradient(135deg, #475569, #94a3b8); border-radius: 8px; padding: 5px 8px; }
        .cc-stat.cc-dynamic .cslabel { color: #fff; }
        .cc-stat.cc-dynamic .csval { color: #fff; font-weight: 800; }

        .btn-download-all {
          background: #8b5cf6; color: #fff; border: none; border-radius: 10px;
          padding: 10px 24px; font-size: 13px; font-weight: 800; cursor: pointer;
        }
        .btn-download-all:hover { filter: brightness(1.1); }
        .btn-download-all:disabled { opacity: .6; cursor: not-allowed; }

        .cc-price-row {
          padding: 0 16px 8px;
        }
        .cc-price-btn {
          background: none; border: 1px dashed var(--card-border); border-radius: 8px;
          color: var(--accent); font-size: 13px; font-weight: 800; padding: 6px 12px;
          cursor: pointer; width: 100%; text-align: center;
        }
        .cc-price-btn:hover { border-color: var(--accent); background: rgba(250,204,21,0.05); }

        .cc-actions { display: flex; gap: 8px; }
        .cc-actions a, .cc-actions button {
          flex: 1; text-align: center; padding: 8px; border-radius: 8px;
          font-size: 12px; font-weight: 800; text-decoration: none; cursor: pointer;
          border: none;
        }
        .btn-poster { background: var(--accent); color: #1a1030; }
        .btn-poster:hover { filter: brightness(1.1); }
        .btn-detail { background: #262636; color: var(--ink); border: 1px solid var(--card-border) !important; }
        .btn-detail:hover { border-color: var(--accent2) !important; }
        .btn-sold { background: var(--red); color: #fff; }
        .btn-sold:hover { filter: brightness(1.1); }

        .sold-price-badge {
          position: absolute; top: 12px; right: 12px; z-index: 15;
          background: var(--red); color: #fff; font-size: 12px; font-weight: 800;
          padding: 4px 12px; border-radius: 8px;
        }
        .sold-date-badge {
          position: absolute; top: 12px; left: 12px; z-index: 15;
          background: rgba(30, 30, 50, 0.9); color: var(--dim); font-size: 10px; font-weight: 700;
          padding: 3px 10px; border-radius: 6px;
        }

        .catalog-table { width: 100%; border-collapse: collapse; margin: 0 28px 28px; max-width: calc(100% - 56px); }
        .catalog-table th {
          background: var(--card); color: var(--dim); font-size: 11px; font-weight: 700;
          text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--card-border);
          position: sticky; top: 56px;
        }
        .catalog-table td {
          padding: 10px 12px; border-bottom: 1px solid var(--card-border); font-size: 13px;
        }
        .catalog-table tr:hover td { background: rgba(167, 139, 250, .05); }
        .catalog-table .tname { font-weight: 800; }
        .catalog-table .tonline { color: var(--green); }
        .catalog-table .toffline { color: #555; }
        .catalog-table a { color: var(--accent); text-decoration: none; font-weight: 700; }
        .catalog-table a:hover { text-decoration: underline; }
        .catalog-table .tsold { color: var(--red); font-weight: 800; }

        .cc-stat.cc-potensi .csval { color: var(--green); }
        .cc-stat.cc-trail .csval { color: var(--accent2); font-size: 13px; }
        .catalog-card { cursor: pointer; }
        .catalog-card.sold-card { cursor: default; }

        .cc-pets { display: flex; gap: 6px; overflow-x: auto; margin-bottom: 14px; }
        .cc-pet {
          background: #1c1c2b; border: 1px solid var(--card-border); border-radius: 8px;
          padding: 4px 8px; display: flex; align-items: center; gap: 6px; min-width: 80px; flex-shrink: 0;
        }
        .cc-pet-info { min-width: 0; }
        .cc-pet .cpname { font-size: 10px; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 72px; }
        .cc-pet .cprate { font-size: 10px; color: var(--gold); font-weight: 700; }
        .cc-pet .cpmut { font-size: 8px; font-weight: 700; }

        .detail-modal {
          background: var(--card); border: 1px solid var(--card-border); border-radius: 16px;
          width: 90vw; max-width: 900px; max-height: 90vh; overflow-y: auto;
          padding: 0;
        }
        .dm-header {
          display: flex; align-items: center; gap: 10px; padding: 18px 24px;
          border-bottom: 1px solid var(--card-border); position: sticky; top: 0;
          background: var(--card); z-index: 10;
        }
        .dm-name { font-size: 20px; font-weight: 800; }
        .dm-stats {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
          gap: 8px; padding: 16px 24px;
        }
        .dms {
          background: #1c1c2b; border: 1px solid var(--card-border); border-radius: 10px;
          padding: 8px 12px;
        }
        .dms-label { font-size: 10px; color: var(--dim); font-weight: 700; letter-spacing: .5px; }
        .dms-val { font-size: 16px; font-weight: 800; margin-top: 2px; }
        .dm-tabs {
          display: flex; gap: 0; padding: 0 24px; border-bottom: 1px solid var(--card-border);
        }
        .dm-tab {
          background: none; border: none; color: var(--dim); font-size: 13px; font-weight: 700;
          padding: 12px 18px; cursor: pointer; border-bottom: 2px solid transparent;
          transition: all .15s;
        }
        .dm-tab.active { color: var(--accent); border-bottom-color: var(--accent); }
        .dm-tab:hover { color: var(--ink); }
        .dm-body { padding: 16px 24px; }

        .rarity-chips { display: flex; gap: 6px; padding: 12px 24px 0; flex-wrap: wrap; }
        .rchip {
          background: none; border: 1px solid var(--card-border); border-radius: 20px;
          color: var(--dim); font-size: 11px; font-weight: 700; padding: 4px 12px;
          cursor: pointer; transition: all .15s;
        }
        .rchip.active { font-weight: 800; }
        .rchip:hover { border-color: var(--accent); }
        .rchip-count { opacity: .6; margin-left: 3px; }
        .value-bar {
          padding: 6px 24px; font-size: 12px; color: var(--dim); font-weight: 700;
        }

        .pet-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 8px;
        }
        .pg-card {
          display: flex; align-items: center; gap: 10px; background: #1c1c2b;
          border: 1px solid var(--card-border); border-radius: 10px; padding: 8px 12px;
        }
        .pg-badges { display: flex; gap: 4px; margin-bottom: 2px; flex-wrap: wrap; }
        .pg-badge-rarity { font-size: 9px; font-weight: 800; padding: 1px 6px; border-radius: 4px; }
        .pg-badge-role { font-size: 9px; font-weight: 800; padding: 1px 6px; border-radius: 4px; }
        .pg-badge-role.equipped { background: rgba(52,211,153,.15); color: var(--green); border: 1px solid rgba(52,211,153,.4); }
        .pg-badge-role.bag { background: rgba(148,163,184,.1); color: var(--dim); border: 1px solid rgba(148,163,184,.3); }
        .pg-info { min-width: 0; flex: 1; }
        .pg-name { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pg-meta { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-top: 2px; }
        .pg-rate { font-size: 11px; color: var(--gold); font-weight: 700; }
        .pg-rarity { font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
        .pg-weight-inline { font-size: 10px; color: var(--dim); }
        .pg-uid { font-size: 9px; color: var(--dim); margin-top: 2px; font-family: monospace; }
        .pg-from { font-size: 10px; color: var(--accent2); margin-top: 2px; }

        .pg-mutation { font-size: 9px; font-weight: 800; padding: 1px 6px; border-radius: 4px; }
        .mut-default { background: rgba(139,92,246,.15); color: #a78bfa; }
        .mut-golden { background: rgba(202,138,4,.15); color: #ca8a04; }
        .mut-silver { background: rgba(148,163,184,.15); color: #94a3b8; }
        .mut-rainbow { background: rgba(147,51,234,.15); color: #9333ea; }
        .mut-fractured { background: rgba(239,68,68,.15); color: #ef4444; }
        .mut-boss { background: rgba(249,115,22,.15); color: #f97316; }
        .mut-sakura { background: rgba(244,114,182,.15); color: #f472b6; }
        .mut-frozen { background: rgba(56,189,248,.15); color: #38bdf8; }
        .mut-magma { background: rgba(239,68,68,.15); color: #dc2626; }
        .mut-candy { background: rgba(244,114,182,.15); color: #ec4899; }
        .mut-shocked { background: rgba(250,204,21,.15); color: #eab308; }
        .mut-scared { background: rgba(134,239,172,.15); color: #4ade80; }
        .mut-alpha { background: rgba(99,102,241,.15); color: #6366f1; }
        .mut-2x { background: rgba(251,191,36,.15); color: #f59e0b; }
        .mut-nitro { background: rgba(217,119,6,.15); color: #d97706; }
        .mut-spectral { background: rgba(6,182,212,.15); color: #06b6d4; }
        .mut-enchanted { background: rgba(16,185,129,.15); color: #10b981; }
        .mut-scrambled { background: rgba(20,184,166,.15); color: #14b8a6; }
        .mut-spiritbloom { background: rgba(139,92,246,.15); color: #8b5cf6; }
        .mut-parasite { background: rgba(153,27,27,.15); color: #991b1b; }

        .egg-card {
          display: flex; align-items: center; gap: 10px; background: #1c1c2b;
          border: 1px solid var(--card-border); border-radius: 10px; padding: 10px 14px;
        }
        .egg-card.ready { border-color: var(--gold); }
        .egg-timer-ring { position: relative; width: 44px; height: 44px; flex-shrink: 0; }
        .etr-text { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; }
        .egg-info { min-width: 0; flex: 1; }
        .egg-name { font-size: 13px; font-weight: 700; }
        .egg-sub { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-top: 2px; }
        .egg-rate { font-size: 11px; color: var(--gold); font-weight: 700; }
        .egg-ready-badge { font-size: 10px; font-weight: 800; color: var(--gold); background: rgba(251,191,36,.12); padding: 1px 8px; border-radius: 4px; }
        .egg-time-label { font-size: 10px; font-weight: 700; }

        .detail-empty { color: var(--dim); text-align: center; padding: 40px 20px; font-size: 13px; }

        .empty { color: var(--dim); text-align: center; padding: 60px 28px; font-size: 14px; }

        .modal-backdrop {
          position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 100;
          display: flex; align-items: center; justify-content: center;
        }
        .modal-box {
          background: var(--card); border: 1px solid var(--card-border); border-radius: 16px;
          padding: 28px; width: 400px; max-width: 90vw;
        }
        .modal-box h2 { font-size: 18px; margin-bottom: 6px; }
        .modal-box .modal-sub { color: var(--dim); font-size: 12px; margin-bottom: 20px; }
        .modal-box label { color: var(--dim); font-size: 12px; font-weight: 700; display: block; margin-bottom: 6px; }
        .modal-box input {
          width: 100%; background: var(--bg); color: var(--ink); border: 1px solid var(--card-border);
          border-radius: 8px; padding: 10px 14px; font-size: 16px; font-weight: 700;
          margin-bottom: 16px;
        }
        .modal-box input:focus { outline: none; border-color: var(--accent); }
        .modal-actions { display: flex; gap: 10px; }
        .modal-actions button {
          flex: 1; padding: 10px; border-radius: 8px; font-size: 13px; font-weight: 800;
          cursor: pointer; border: none;
        }
        .modal-actions .btn-confirm { background: var(--red); color: #fff; }
        .modal-actions .btn-confirm:hover { filter: brightness(1.1); }
        .modal-actions .btn-confirm:disabled { opacity: .5; cursor: not-allowed; }
        .modal-actions .btn-cancel { background: #262636; color: var(--ink); }
        .modal-error { color: var(--red); font-size: 12px; margin-bottom: 10px; }
      `}</style>

      <div className="topbar">
        <h1>Katalog Akun</h1>
        <div style={{ flex: 1 }} />
        <span style={{ color: "var(--dim)", fontSize: 12 }}>
          {tabMode === "catalog"
            ? `${accounts.length} akun (${onlineCount} online)`
            : `${soldAccounts.length} akun terjual`}
        </span>
      </div>

      <div className="tab-bar">
        <button
          className={`tab-btn ${tabMode === "catalog" ? "active" : ""}`}
          onClick={() => setTabMode("catalog")}
        >
          Katalog
          <span className="tab-badge">{accounts.length}</span>
        </button>
        <button
          className={`tab-btn sold-tab ${tabMode === "sold" ? "active" : ""}`}
          onClick={() => setTabMode("sold")}
        >
          Terjual
          <span className="tab-badge">{soldAccounts.length}</span>
        </button>
      </div>

      <div className="controls">
        {tabMode === "catalog" && (
          <>
            <label>Urutkan:</label>
            <select value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)}>
              <option value="name">Nama (Nomor)</option>
              <option value="speed">Speed Tertinggi</option>
              <option value="income">Income Tertinggi</option>
              <option value="money">Cash Terbanyak</option>
              <option value="pets">Pet Terbanyak</option>
              <option value="eggs">Egg Stolen Terbanyak</option>
              <option value="potensi">Potensi 18 Pet</option>
              <option value="akun_baru">Akun Baru (Kandang 0)</option>
              <option value="harga">Harga Tertinggi</option>
            </select>
          </>
        )}
        <label>Cari:</label>
        <input
          type="text"
          placeholder="Nama akun / device..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: 200 }}
        />
        <label>Harga {"≥"}:</label>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
          <input
            type="number"
            placeholder="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            style={{ width: 80 }}
          />
          <span style={{ color: "var(--dim)", fontSize: 11 }}>.000</span>
        </div>
        <label>Harga {"≤"}:</label>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
          <input
            type="number"
            placeholder="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            style={{ width: 80 }}
          />
          <span style={{ color: "var(--dim)", fontSize: 11 }}>.000</span>
        </div>
        <div className="viewtoggle">
          <button className={viewMode === "grid" ? "active" : ""} onClick={() => setViewMode("grid")}>
            Grid
          </button>
          <button className={viewMode === "table" ? "active" : ""} onClick={() => setViewMode("table")}>
            Tabel
          </button>
        </div>
      </div>

      {tabMode === "catalog" ? (
        <div className="summary">
          <div className="scard">
            <div className="slabel">TOTAL AKUN</div>
            <div className="sval">{visible.length}</div>
          </div>
          <div className="scard">
            <div className="slabel">ESTIMASI PENDAPATAN</div>
            <div className="sval" style={{ color: "var(--green)" }}>{fmtRupiah(estimasiPendapatan)}</div>
          </div>
          <div className="scard">
            <div className="slabel">SUDAH ADA HARGA</div>
            <div className="sval" style={{ color: "var(--accent)" }}>{accounts.filter((a) => a.catalogPrice && a.catalogPrice > 0).length}</div>
          </div>
        </div>
      ) : (
        <div className="summary">
          <div className="scard">
            <div className="slabel">AKUN TERJUAL</div>
            <div className="sval">{soldAccounts.length}</div>
          </div>
          <div className="scard">
            <div className="slabel">TOTAL PENDAPATAN</div>
            <div className="sval" style={{ color: "var(--green)" }}>{fmtRupiah(totalSoldRevenue)}</div>
          </div>
          <div className="scard">
            <div className="slabel">RATA-RATA HARGA</div>
            <div className="sval" style={{ color: "var(--gold)" }}>
              {soldAccounts.length > 0 ? fmtRupiah(Math.round(totalSoldRevenue / soldAccounts.length)) : "Rp 0"}
            </div>
          </div>
        </div>
      )}

      {tabMode === "catalog" && (
        <div style={{ padding: "0 28px 12px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {(() => {
            const selectedCount = Object.values(selectedAccountIds).filter(Boolean).length;
            const catalogUnsold = visible.filter((a) => !a.sold);
            const allSelected = catalogUnsold.length > 0 && catalogUnsold.every((a) => selectedAccountIds[a.sourceAccount]);
            return (
              <>
                <button
                  className="btn-download-all"
                  style={{ background: allSelected ? "#334155" : "#1c1c2b", color: "var(--ink)", border: "1px solid var(--card-border)" }}
                  onClick={() => {
                    if (allSelected) setSelectedAccountIds({});
                    else setSelectedAccountIds(Object.fromEntries(catalogUnsold.map((a) => [a.sourceAccount, true])));
                  }}
                >
                  {allSelected ? "☑ Unselect All" : `☐ Select All (${catalogUnsold.length})`}
                </button>
                {selectedCount > 0 && (
                  <button
                    className="btn-download-all"
                    style={{ background: "#22c55e", color: "#052e10", fontWeight: 800 }}
                    onClick={() => { setSelectionPriceInput(""); setSelectionModalOpen(true); }}
                    title="Kasih harga sekaligus ke akun yang dipilih"
                  >
                    💰 Set Harga Selected ({selectedCount})
                  </button>
                )}
              </>
            );
          })()}
          <button
            className="btn-download-all"
            style={{ background: "var(--accent)", color: "#1a1030" }}
            onClick={() => setRateModalOpen(true)}
          >
            ⚡ Set Rate & Hitung Harga Massal
          </button>
          <button
            className="btn-download-all"
            style={{ background: "#facc15", color: "#0f172a" }}
            onClick={() => setSummaryModalOpen(true)}
            disabled={summaryBusy || accounts.length === 0}
            title="Download PNG rangkuman akun (pilih filter dulu)"
          >
            {summaryBusy ? "Generating..." : `📋 Download Rangkuman (${accounts.length} akun)`}
          </button>
          <button
            className="btn-download-all"
            onClick={() => downloadAllPosters("full")}
            disabled={!!batchProgress || visible.length === 0}
          >
            {batchProgress
              ? `Generating ${batchProgress.current}/${batchProgress.total} — ${batchProgress.account}`
              : `Download All Poster (${visible.length} akun)`}
          </button>
          <button
            className="btn-download-all"
            style={{ background: "#1e3a5f", fontSize: "0.85rem" }}
            onClick={() => downloadAllPosters("top")}
            disabled={!!batchProgress || visible.length === 0}
          >
            Download All Top
          </button>
          <button
            className="btn-download-all"
            style={{ background: "#1e3a5f", fontSize: "0.85rem" }}
            onClick={() => downloadAllPosters("bottom")}
            disabled={!!batchProgress || visible.length === 0}
          >
            Download All Bottom
          </button>
          <button
            className="btn-download-all"
            style={{ background: "#1c1012", color: "#f87171", border: "1px solid #3b1c1c" }}
            onClick={resetAllPrices}
            disabled={resettingPrices}
          >
            {resettingPrices ? "Resetting..." : "🗑 Reset All Harga"}
          </button>
          {batchProgress && (
            <div style={{ flex: 1, maxWidth: 200, height: 6, background: "#262636", borderRadius: 3, overflow: "hidden" }}>
              <div style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%`, height: "100%", background: "#8b5cf6", borderRadius: 3, transition: "width .3s" }} />
            </div>
          )}
        </div>
      )}

      {tabMode === "sold" && soldAccounts.length > 0 && (
        <div style={{ padding: "0 28px 12px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {(() => {
            const selectedCount = Object.values(selectedSoldIds).filter(Boolean).length;
            const allSelected = visible.length > 0 && visible.every((a) => selectedSoldIds[a.sourceAccount]);
            return (
              <>
                <button
                  className="btn-download-all"
                  style={{ background: allSelected ? "#334155" : "#1c1c2b", color: "var(--ink)", border: "1px solid var(--card-border)" }}
                  onClick={() => {
                    if (allSelected) setSelectedSoldIds({});
                    else setSelectedSoldIds(Object.fromEntries(visible.map((a) => [a.sourceAccount, true])));
                  }}
                >
                  {allSelected ? "☑ Unselect All" : `☐ Select All (${visible.length})`}
                </button>
                {selectedCount > 0 && (
                  <button
                    className="btn-download-all"
                    style={{ background: "var(--red)", color: "#fff", fontWeight: 800 }}
                    onClick={() => {
                      const targets = soldAccounts.filter((a) => selectedSoldIds[a.sourceAccount]);
                      if (targets.length === 0) return;
                      if (batchProgress) return;
                      setBatchProgress({ current: 0, total: targets.length, account: "" });

                      let idx2 = 0;
                      const iframe = document.createElement("iframe");
                      iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1200px;height:2000px;border:none;opacity:0;pointer-events:none;";
                      document.body.appendChild(iframe);

                      function onMsg(ev: MessageEvent) {
                        if (ev.data?.type === "poster-ready" || ev.data?.type === "poster-error") {
                          if (ev.data.type === "poster-ready" && ev.data.dataUrl) {
                            const link = document.createElement("a");
                            const digits = (ev.data.account as string).match(/(\d+)$/)?.[1] || "";
                            const price = Number(ev.data.price) || 0;
                            const priceSuffix = price > 0 ? `-${Math.round(price / 1000)}k` : "";
                            link.download = `Blekok-${digits}${priceSuffix}.png`;
                            link.href = ev.data.dataUrl;
                            link.click();
                          }
                          idx2++;
                          if (idx2 < targets.length) {
                            loadNextSold();
                          } else {
                            window.removeEventListener("message", onMsg);
                            document.body.removeChild(iframe);
                            setBatchProgress(null);
                          }
                        }
                      }
                      window.addEventListener("message", onMsg);

                      function loadNextSold() {
                        const a = targets[idx2];
                        setBatchProgress({ current: idx2 + 1, total: targets.length, account: a.sourceAccount });
                        iframe.src = `/poster?account=${encodeURIComponent(a.sourceAccount)}&sold=1&soldPrice=${a.soldPrice || 0}&autoDownload=1`;
                      }
                      loadNextSold();
                    }}
                  >
                    Download Poster ({selectedCount} akun)
                  </button>
                )}
              </>
            );
          })()}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="empty">
          {tabMode === "catalog"
            ? accounts.length > 0
              ? "Ga ada akun yang cocok dengan pencarian."
              : "Belum ada akun di katalog."
            : soldAccounts.length > 0
              ? "Ga ada akun terjual yang cocok dengan pencarian."
              : "Belum ada akun yang terjual."}
        </div>
      ) : viewMode === "grid" ? (
        <div className="catalog-grid">
          {visible.map((a) => (
            <div key={a.sourceAccount} className={`catalog-card ${a.sold ? "sold-card" : ""}`} onClick={() => { if (!a.sold) { setDetailOpen(a.sourceAccount); setDetailTab("pets"); } }}>
              {a.sold && (
                <>
                  <div className="sold-overlay">
                    <div className="sold-watermark">
                      <span>TERJUAL</span>
                    </div>
                  </div>
                  <div className="sold-price-badge">{fmtRupiah(a.soldPrice || 0)}</div>
                  {a.soldAt && <div className="sold-date-badge">{fmtDate(a.soldAt)}</div>}
                </>
              )}

              <div className="cc-head">
                {!a.sold ? (
                  <input
                    type="checkbox"
                    className="cc-select"
                    checked={!!selectedAccountIds[a.sourceAccount]}
                    onChange={(e) => { e.stopPropagation(); setSelectedAccountIds((prev) => ({ ...prev, [a.sourceAccount]: e.target.checked })); }}
                    onClick={(e) => e.stopPropagation()}
                    title="Pilih untuk set harga massal"
                    style={{ width: 18, height: 18, accentColor: "var(--accent)", cursor: "pointer", marginRight: 2 }}
                  />
                ) : (
                  <input
                    type="checkbox"
                    className="cc-select"
                    checked={!!selectedSoldIds[a.sourceAccount]}
                    onChange={(e) => { e.stopPropagation(); setSelectedSoldIds((prev) => ({ ...prev, [a.sourceAccount]: e.target.checked })); }}
                    title="Pilih untuk download"
                    style={{ width: 18, height: 18, accentColor: "var(--red)", cursor: "pointer", marginRight: 2, position: "relative", zIndex: 20 }}
                  />
                )}
                <span className={`cc-dot ${a.online ? "on" : "off"}`} />
                <span className="cc-name">{a.sourceAccount}</span>
                {deviceLabel(a.sourceAccount, deviceMap) && (
                  <span className="cc-device">{deviceLabel(a.sourceAccount, deviceMap)}</span>
                )}
                <span className="cc-status">{a.online ? "Online" : "Offline"}</span>
              </div>

              <div className="cc-stats">
                <div className="cc-stat speed">
                  <div className="cslabel">SPEED</div>
                  <div className="csval">{fmtCompactNum(a.speed)}</div>
                </div>
                <div className="cc-stat money">
                  <div className="cslabel">CASH</div>
                  <div className="csval">{fmtMoney(a.money)}</div>
                </div>
                <div className="cc-stat income">
                  <div className="cslabel">INCOME AKTIF</div>
                  <div className="csval">{fmtMoney(a.incomeAktif)}/s</div>
                </div>
                <div className="cc-stat cc-potensi">
                  <div className="cslabel">INCOME POTENSI</div>
                  <div className="csval">{fmtMoney(a.incomePotensi || potensiEquip(a))}/s</div>
                </div>
                <div className="cc-stat">
                  <div className="cslabel">PEN &amp; TM</div>
                  <div className="csval">{(() => {
                    const k = a.kandangLevel;
                    const mk = a.maxKandangLevel;
                    const kStr = k != null ? (mk != null && k >= mk ? `Lv.${k} MAX` : mk != null ? `Lv.${k}/${mk}` : `Lv.${k}`) : "-";
                    const t = a.treadmillLevel;
                    const mt = a.maxTreadmillLevel;
                    const tStr = t != null ? (mt != null && t >= mt ? `Lv.${t} MAX` : mt != null ? `Lv.${t}/${mt}` : `Lv.${t}`) : "-";
                    return <>{kStr} &amp; {tStr}</>;
                  })()}</div>
                </div>
                <div className="cc-stat">
                  <div className="cslabel">TOTAL EGG</div>
                  <div className="csval">{(() => { const eg = (a.growingEggCount || 0) + (a.backpackEggCount || 0); const ed = (a.detail?.growingEggs?.length || 0) + (a.detail?.backpackEggs?.length || 0); return eg || ed || a.stolenCount || 0; })()}</div>
                </div>
                {a.trail && (
                  <div className="cc-stat cc-trail">
                    <div className="cslabel">TRAIL</div>
                    <div className="csval">{a.trail}</div>
                  </div>
                )}
                {a.mutationToken != null && a.mutationToken > 0 && (
                <div className="cc-stat cc-mut">
                  <div className="cslabel">&#x1F9EC; TOKEN MUTASI</div>
                  <div className="csval">{a.mutationToken}</div>
                </div>
                )}
                {a.scrambleToken != null && a.scrambleToken > 0 && (
                <div className="cc-stat cc-scramble">
                  <div className="cslabel">&#x1F500; TOKEN SCRAMBLE</div>
                  <div className="csval">{a.scrambleToken}</div>
                </div>
                )}
                {a.nitroToken != null && a.nitroToken > 0 && (
                <div className="cc-stat cc-nitro">
                  <div className="cslabel">&#x1F3CE;&#xFE0F; TOKEN NITRO</div>
                  <div className="csval">{a.nitroToken}</div>
                </div>
                )}
                {a.spectralToken != null && a.spectralToken > 0 && (
                <div className="cc-stat cc-spectral">
                  <div className="cslabel">&#x1F47B; TOKEN SPECTRAL</div>
                  <div className="csval">{a.spectralToken}</div>
                </div>
                )}
                {a.alienToken != null && a.alienToken > 0 && (
                <div className="cc-stat cc-alien">
                  <div className="cslabel">&#x1F47D; TOKEN ALIEN</div>
                  <div className="csval">{a.alienToken}</div>
                </div>
                )}
                {(() => {
                  const known = new Set(["Scrambled", "Boss", "Nitro", "Spectral", "Alien"]);
                  const tokens = a.allMutationTokens;
                  if (!tokens) return null;
                  return Object.entries(tokens).filter(([k, v]) => !known.has(k) && v > 0).map(([k, v]) => (
                    <div key={k} className={`cc-stat ${({"DarkMatter":"cc-darkmatter","Arctic":"cc-arctic","Aurora":"cc-aurora","Maple":"cc-maple","Frostbite":"cc-frostbite","Greatbloom":"cc-greatbloom","Blacklisted":"cc-blacklisted"} as Record<string,string>)[k] || "cc-dynamic"}`}>
                      <div className="cslabel">{({"DarkMatter":"\u{1F311}","Arctic":"\u{2744}\u{FE0F}","Aurora":"\u{1F30C}","Maple":"\u{1F341}","Frostbite":"\u{1F9CA}","Greatbloom":"\u{1F338}","Blacklisted":"\u{1F6AB}"} as Record<string,string>)[k] || "\u{2728}"} {k.toUpperCase()} TOKEN</div>
                      <div className="csval">{v}</div>
                    </div>
                  ));
                })()}
              </div>

              {(a.topPets || []).length > 0 && (
                <div className="cc-pets">
                  {a.topPets.slice(0, 5).map((p, i) => (
                    <div key={i} className="cc-pet">
                      <PetIcon category={p.category} name={p.name || p.category} size={24} />
                      <div className="cc-pet-info">
                        <div className="cpname">{p.name || p.category}</div>
                        <div className="cprate">{fmtRate(p.rate)}</div>
                        {p.mutations && p.mutations.length > 0 && (
                          <div className="cpmut" style={{ color: mutColor(p.mutations[0]) }}>
                            {p.mutations.map((m) => m.toUpperCase()).join("+")}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!a.sold && (
                <div className="cc-price-row">
                  <button
                    className="cc-price-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPriceEditing(a.sourceAccount);
                      setPriceInput(String(a.catalogPrice || ""));
                      // Seed rate fields from the last bulk-rate values so the
                      // per-account modal picks up where the operator left off.
                      setEditRateInc(rateIncome);
                      setEditRateIncAktif(rateIncomeAktif);
                      setEditRateSpd(rateSpeed);
                      setEditRateMutasi(rateMutasi);
                      setEditRateScramble(rateScramble);
                      setEditRateNitro(rateNitro);
                    }}
                  >
                    {a.catalogPrice ? fmtRupiah(a.catalogPrice) : "Set Harga"}
                  </button>
                </div>
              )}

              <div className="cc-actions" style={{ position: "relative", zIndex: 15 }} onClick={(e) => e.stopPropagation()}>
                <a
                  className="btn-poster"
                  href={`/poster?account=${encodeURIComponent(a.sourceAccount)}${a.sold ? `&sold=1&soldPrice=${a.soldPrice || 0}` : ""}${a.catalogPrice ? `&catalogPrice=${a.catalogPrice}` : ""}`}
                >
                  {a.sold ? "Poster Terjual" : "Generate Poster"}
                </a>
                {!a.sold ? (
                  <>
                    <button
                      className="btn-sold"
                      onClick={() => {
                        setSoldModal(a.sourceAccount);
                        setSoldPrice(String(a.catalogPrice || ""));
                        setSoldError("");
                      }}
                    >
                      Terjual
                    </button>
                    <button
                      className="btn-detail"
                      onClick={() => unmarkForSale(a.sourceAccount)}
                    >
                      Kembalikan
                    </button>
                  </>
                ) : (
                  <button
                    className="btn-detail"
                    onClick={async () => {
                      if (!confirm("Kembalikan akun ini ke katalog?")) return;
                      try {
                        const res = await fetch("/api/unsold", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ account: a.sourceAccount }),
                        });
                        const body = await res.json();
                        if (res.ok && body.ok) {
                          setSoldAccounts((prev) => prev.filter((s) => s.sourceAccount !== a.sourceAccount));
                          setAccounts((prev) => [...prev, { ...a, sold: false, soldPrice: 0, soldAt: undefined }]);
                        } else {
                          alert("Gagal: " + (body.error || "unknown"));
                        }
                      } catch (e: any) { alert("Gagal: " + e.message); }
                    }}
                  >
                    Kembalikan ke Katalog
                  </button>
                )}
              </div>
              {actionMsg[a.sourceAccount] && (
                <div style={{ fontSize: 11, color: "#f87171", marginTop: 6 }}>{actionMsg[a.sourceAccount]}</div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <table className="catalog-table">
          <thead>
            <tr>
              <th style={{ width: 30 }}>
                <input
                  type="checkbox"
                  checked={tabMode === "sold"
                    ? visible.length > 0 && visible.every((a) => selectedSoldIds[a.sourceAccount])
                    : visible.length > 0 && visible.filter((a) => !a.sold).every((a) => selectedAccountIds[a.sourceAccount])}
                  onChange={(e) => {
                    if (tabMode === "sold") {
                      const upd: Record<string, boolean> = {};
                      visible.forEach((a) => { upd[a.sourceAccount] = e.target.checked; });
                      setSelectedSoldIds((prev) => ({ ...prev, ...upd }));
                    } else {
                      const upd: Record<string, boolean> = {};
                      visible.filter((a) => !a.sold).forEach((a) => { upd[a.sourceAccount] = e.target.checked; });
                      setSelectedAccountIds((prev) => ({ ...prev, ...upd }));
                    }
                  }}
                  style={{ width: 16, height: 16, accentColor: tabMode === "sold" ? "var(--red)" : "var(--accent)", cursor: "pointer" }}
                />
              </th>
              <th>Status</th>
              <th>Akun</th>
              <th>Device</th>
              <th>Speed</th>
              <th>Cash</th>
              <th>Income Aktif</th>
              <th>Pets</th>
              <th>Stolen</th>
              <th>Top Pet</th>
              <th>Harga</th>
              {tabMode === "sold" && <th>Tanggal</th>}
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((a) => (
              <tr key={a.sourceAccount}>
                <td>
                  <input
                    type="checkbox"
                    checked={a.sold ? !!selectedSoldIds[a.sourceAccount] : !!selectedAccountIds[a.sourceAccount]}
                    onChange={(e) => {
                      if (a.sold) {
                        setSelectedSoldIds((prev) => ({ ...prev, [a.sourceAccount]: e.target.checked }));
                      } else {
                        setSelectedAccountIds((prev) => ({ ...prev, [a.sourceAccount]: e.target.checked }));
                      }
                    }}
                    style={{ width: 16, height: 16, accentColor: a.sold ? "var(--red)" : "var(--accent)", cursor: "pointer" }}
                  />
                </td>
                <td>
                  {a.sold ? (
                    <span className="tsold">TERJUAL</span>
                  ) : (
                    <span className={a.online ? "tonline" : "toffline"}>
                      {a.online ? "●" : "○"}
                    </span>
                  )}
                </td>
                <td className="tname">{a.sourceAccount}</td>
                <td style={{ color: "var(--accent2)", fontSize: 11 }}>
                  {deviceLabel(a.sourceAccount, deviceMap) || "-"}
                </td>
                <td style={{ color: "var(--accent)" }}>{fmtCompact(a.speed)}</td>
                <td style={{ color: "var(--gold)" }}>{fmtMoney(a.money)}</td>
                <td style={{ color: "var(--green)" }}>{fmtMoney(a.incomeAktif)}/s</td>
                <td>{a.petsCount}</td>
                <td>{a.stolenCount}</td>
                <td style={{ fontSize: 11 }}>
                  {a.topPets?.[0]
                    ? `${a.topPets[0].name || a.topPets[0].category} (${fmtRate(a.topPets[0].rate)})`
                    : "-"}
                </td>
                <td style={{ color: tabMode === "sold" ? "var(--red)" : "var(--accent)", fontWeight: 700, fontSize: 12 }}>
                  {tabMode === "sold"
                    ? fmtRupiah(a.soldPrice || 0)
                    : a.catalogPrice ? fmtRupiah(a.catalogPrice) : "-"}
                </td>
                {tabMode === "sold" && (
                  <td style={{ color: "var(--dim)", fontSize: 11 }}>
                    {a.soldAt ? fmtDate(a.soldAt) : "-"}
                  </td>
                )}
                <td style={{ display: "flex", gap: 8 }}>
                  {a.sold ? (
                    <a href={`/poster?account=${encodeURIComponent(a.sourceAccount)}&sold=1&soldPrice=${a.soldPrice || 0}`}>Poster</a>
                  ) : (
                    <>
                      <a href={`/poster?account=${encodeURIComponent(a.sourceAccount)}${a.catalogPrice ? `&catalogPrice=${a.catalogPrice}` : ""}`}>Poster</a>
                      <button
                        onClick={() => {
                          setSoldModal(a.sourceAccount);
                          setSoldPrice(String(a.catalogPrice || ""));
                          setSoldError("");
                        }}
                        style={{ background: "none", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 13, fontWeight: 700 }}
                      >
                        Terjual
                      </button>
                      <button
                        onClick={() => unmarkForSale(a.sourceAccount)}
                        style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontSize: 13, fontWeight: 700 }}
                      >
                        Kembalikan
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {summaryModalOpen && (() => {
        const previewCount = filteredSummaryRows().length;
        return (
          <div className="modal-backdrop" onClick={() => { if (!summaryBusy) setSummaryModalOpen(false); }}>
            <div className="modal-box" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
              <h2>Filter Rangkuman</h2>
              <div className="modal-sub">
                Pilih akun mana yang mau dimasukin ke poster rangkuman. Dari <strong>{accounts.length} akun</strong> di katalog, <strong style={{ color: "var(--accent)" }}>{previewCount} akun</strong> lolos filter.
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={summaryFilterPriced}
                  onChange={(e) => setSummaryFilterPriced(e.target.checked)}
                  style={{ width: 16, height: 16 }}
                />
                <span style={{ fontSize: 13, color: "var(--ink)", fontWeight: 700 }}>Cuma yang udah punya harga</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={summaryFilterMutation}
                  onChange={(e) => setSummaryFilterMutation(e.target.checked)}
                  style={{ width: 16, height: 16 }}
                />
                <span style={{ fontSize: 13, color: "var(--ink)", fontWeight: 700 }}>Cuma yang punya token mutasi</span>
              </label>

              <label>Urutkan</label>
              <select
                value={summarySort}
                onChange={(e) => setSummarySort(e.target.value as SummarySort)}
                style={{ width: "100%", background: "#1c1c2b", color: "var(--ink)", border: "1px solid var(--card-border)", borderRadius: 8, padding: "8px 10px", fontSize: 13, marginBottom: 16, fontWeight: 700 }}
              >
                <option value="nomor">Nomor akun (default)</option>
                <option value="speed_desc">Speed tertinggi</option>
                <option value="income_desc">Income potensi tertinggi</option>
                <option value="harga_asc">Harga termurah dulu</option>
                <option value="harga_desc">Harga termahal dulu</option>
              </select>

              <div className="modal-actions">
                <button
                  className="btn-cancel"
                  onClick={() => {
                    setSummaryFilterPriced(false);
                    setSummaryFilterMutation(false);
                    setSummarySort("nomor");
                  }}
                  disabled={summaryBusy}
                  style={{ background: "#262636" }}
                >
                  Reset
                </button>
                <button
                  className="btn-confirm"
                  style={{ background: "#facc15", color: "#0f172a" }}
                  onClick={downloadSummary}
                  disabled={summaryBusy || previewCount === 0}
                >
                  {summaryBusy ? "Generating..." : `Generate (${previewCount} akun)`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {rateModalOpen && (() => {
        const rInc = parseFloat(rateIncome) || 0;
        const rIncAkt = parseFloat(rateIncomeAktif) || 0;
        const rSpd = parseFloat(rateSpeed) || 0;
        const rMut = parseFloat(rateMutasi) || 0;
        const rScr = parseFloat(rateScramble) || 0;
        const rNit = parseFloat(rateNitro) || 0;
        const preview = accounts
          .slice()
          .sort((a, b) => {
            const na = accountNumber(a.sourceAccount) ?? 0;
            const nb = accountNumber(b.sourceAccount) ?? 0;
            return na - nb;
          })
          .map((a) => ({ acc: a, price: calcAccountPrice(a, rInc, rIncAkt, rSpd, rMut, rScr, rNit) }));
        const totalPreview = preview.reduce((s, p) => s + p.price, 0);
        const pricedCount = preview.filter((p) => p.price > 0).length;
        return (
          <div className="modal-backdrop" onClick={() => { if (!rateApplying) setRateModalOpen(false); }}>
            <div className="modal-box" style={{ width: 900, maxHeight: "88vh", display: "flex", flexDirection: "column" }} onClick={(e) => e.stopPropagation()}>
              <h2>Edit All Harga — Rate Calculator</h2>
              <div className="modal-sub">
                Set rate, langsung liat harga per akun di preview. Terapkan sekali klik ke <strong>{accounts.length} akun</strong>.
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label>Rate Income Potensi / 1B</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="5"
                      value={rateIncome}
                      onChange={(e) => setRateIncome(e.target.value)}
                      style={{ margin: 0 }}
                    />
                    <span style={{ color: "var(--dim)", fontSize: 11, fontWeight: 700 }}>k/1B</span>
                  </div>
                </div>

                <div>
                  <label>Rate Income Aktif / 1B</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="0"
                      value={rateIncomeAktif}
                      onChange={(e) => setRateIncomeAktif(e.target.value)}
                      style={{ margin: 0 }}
                    />
                    <span style={{ color: "var(--dim)", fontSize: 11, fontWeight: 700 }}>k/1B</span>
                  </div>
                </div>

                <div>
                  <label>Rate Speed / 1B</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="0"
                      value={rateSpeed}
                      onChange={(e) => setRateSpeed(e.target.value)}
                      style={{ margin: 0 }}
                    />
                    <span style={{ color: "var(--dim)", fontSize: 11, fontWeight: 700 }}>k/1B</span>
                  </div>
                </div>

                <div>
                  <label>Rate Token Mutasi / token</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="0"
                      value={rateMutasi}
                      onChange={(e) => setRateMutasi(e.target.value)}
                      style={{ margin: 0 }}
                    />
                    <span style={{ color: "var(--dim)", fontSize: 11, fontWeight: 700 }}>k/token</span>
                  </div>
                </div>

                <div>
                  <label>Rate Token Scramble / token</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="0"
                      value={rateScramble}
                      onChange={(e) => setRateScramble(e.target.value)}
                      style={{ margin: 0 }}
                    />
                    <span style={{ color: "var(--dim)", fontSize: 11, fontWeight: 700 }}>k/token</span>
                  </div>
                </div>

                <div>
                  <label>Rate Token Nitro / token</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--dim)", fontSize: 12, fontWeight: 700 }}>Rp</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="0"
                      value={rateNitro}
                      onChange={(e) => setRateNitro(e.target.value)}
                      style={{ margin: 0 }}
                    />
                    <span style={{ color: "var(--dim)", fontSize: 11, fontWeight: 700 }}>k/token</span>
                  </div>
                </div>
              </div>

              <div style={{ background: "#1c1c2b", border: "1px solid var(--card-border)", borderRadius: 10, padding: "10px 14px", marginBottom: 10, fontSize: 12, display: "flex", justifyContent: "space-between", gap: 20 }}>
                <div><span style={{ color: "var(--dim)" }}>Total: </span><strong style={{ color: "var(--green)" }}>{fmtRupiah(totalPreview)}</strong></div>
                <div><span style={{ color: "var(--dim)" }}>Akun dapat harga: </span><strong style={{ color: "var(--accent)" }}>{pricedCount}/{accounts.length}</strong></div>
              </div>

              <div style={{ flex: 1, overflow: "auto", border: "1px solid var(--card-border)", borderRadius: 10, background: "#0d0d15", marginBottom: 12 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead style={{ position: "sticky", top: 0, background: "#151521", zIndex: 1 }}>
                    <tr>
                      <th style={{ textAlign: "left", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>AKUN</th>
                      <th style={{ textAlign: "right", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>SPEED</th>
                      <th style={{ textAlign: "right", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>INCOME POTENSI</th>
                      <th style={{ textAlign: "right", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>INCOME AKTIF</th>
                      <th style={{ textAlign: "center", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>FRACTURE</th>
                      <th style={{ textAlign: "center", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>SCRAMBLE</th>
                      <th style={{ textAlign: "center", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>NITRO</th>
                      <th style={{ textAlign: "center", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>SPECTRAL</th>
                      <th style={{ textAlign: "center", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>ALIEN</th>
                      <th style={{ textAlign: "right", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>SEBELUM</th>
                      <th style={{ textAlign: "right", padding: "8px 10px", color: "var(--dim)", fontSize: 10, letterSpacing: 1, borderBottom: "1px solid var(--card-border)" }}>SESUDAH</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map(({ acc, price }) => {
                      const changed = (acc.catalogPrice || 0) !== price && price > 0;
                      return (
                        <tr key={acc.sourceAccount} style={{ borderBottom: "1px solid #1a1a25" }}>
                          <td style={{ padding: "6px 10px", fontWeight: 700 }}>{acc.sourceAccount}</td>
                          <td style={{ padding: "6px 10px", textAlign: "right", color: "var(--dim)" }}>{fmtCompact(acc.speed)}</td>
                          <td style={{ padding: "6px 10px", textAlign: "right", color: "var(--dim)" }}>{fmtRate(potensiEquip(acc))}</td>
                          <td style={{ padding: "6px 10px", textAlign: "right", color: "var(--dim)" }}>{fmtRate(acc.incomeAktif)}</td>
                          <td style={{ padding: "6px 10px", textAlign: "center", color: (acc.mutationToken || 0) > 0 ? "var(--accent)" : "var(--dim)", fontWeight: 800 }}>{acc.mutationToken || 0}</td>
                          <td style={{ padding: "6px 10px", textAlign: "center", color: (acc.scrambleToken || 0) > 0 ? "var(--green)" : "var(--dim)", fontWeight: 800 }}>{acc.scrambleToken || 0}</td>
                          <td style={{ padding: "6px 10px", textAlign: "center", color: (acc.nitroToken || 0) > 0 ? "#d97706" : "var(--dim)", fontWeight: 800 }}>{acc.nitroToken || 0}</td>
                          <td style={{ padding: "6px 10px", textAlign: "center", color: (acc.spectralToken || 0) > 0 ? "#6366f1" : "var(--dim)", fontWeight: 800 }}>{acc.spectralToken || 0}</td>
                          <td style={{ padding: "6px 10px", textAlign: "center", color: (acc.alienToken || 0) > 0 ? "#22c55e" : "var(--dim)", fontWeight: 800 }}>{acc.alienToken || 0}</td>
                          <td style={{ padding: "6px 10px", textAlign: "right", color: "var(--dim)" }}>{acc.catalogPrice ? fmtRupiah(acc.catalogPrice) : "—"}</td>
                          <td style={{ padding: "6px 10px", textAlign: "right", fontWeight: 900, color: price > 0 ? (changed ? "#4ade80" : "var(--ink)") : "var(--dim)" }}>
                            {price > 0 ? fmtRupiah(price) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="modal-actions">
                <button className="btn-cancel" onClick={() => setRateModalOpen(false)} disabled={rateApplying}>
                  Batal
                </button>
                <button
                  className="btn-confirm"
                  style={{ background: "var(--accent)", color: "#1a1030" }}
                  onClick={applyBulkRates}
                  disabled={rateApplying || pricedCount === 0}
                >
                  {rateApplying ? "Menghitung & Menyimpan..." : `Terapkan ke ${pricedCount} Akun`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {selectionModalOpen && (() => {
        const selected = accounts.filter((a) => selectedAccountIds[a.sourceAccount] && !a.sold);
        const price = Number(selectionPriceInput);
        const priceValid = Number.isFinite(price) && price > 0;
        return (
          <div className="modal-backdrop" onClick={() => { if (!selectionSaving) setSelectionModalOpen(false); }}>
            <div className="modal-box" style={{ width: 480, maxHeight: "82vh", display: "flex", flexDirection: "column" }} onClick={(e) => e.stopPropagation()}>
              <h2>Set Harga — {selected.length} akun</h2>
              <div className="modal-sub">
                Harga di bawah bakal di-apply ke <strong>{selected.length} akun</strong> yang kamu pilih. Harga lama bakal ditimpa.
              </div>

              <label>Harga (Rupiah)</label>
              <input
                type="number"
                min={0}
                placeholder="cth: 75000"
                value={selectionPriceInput}
                onChange={(e) => setSelectionPriceInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && priceValid && !selectionSaving) applySelectedPrice(); }}
                autoFocus
                style={{ margin: 0, marginBottom: 8 }}
              />
              {priceValid && (
                <div style={{ color: "var(--dim)", fontSize: 12, marginBottom: 12 }}>
                  Preview: <strong style={{ color: "var(--accent)" }}>{fmtRupiah(price)}</strong> per akun × {selected.length} = <strong style={{ color: "var(--green)" }}>{fmtRupiah(price * selected.length)}</strong>
                </div>
              )}

              <div style={{ flex: 1, overflow: "auto", border: "1px solid var(--card-border)", borderRadius: 8, background: "#0f0f18", padding: "6px 0", marginBottom: 14, maxHeight: 260 }}>
                {selected.map((a) => (
                  <div key={a.sourceAccount} style={{ display: "flex", justifyContent: "space-between", padding: "6px 12px", fontSize: 12 }}>
                    <span style={{ fontWeight: 700 }}>{a.sourceAccount}</span>
                    <span style={{ color: "var(--dim)" }}>{a.catalogPrice ? `${fmtRupiah(a.catalogPrice)} → ` : ""}<strong style={{ color: priceValid ? "var(--accent)" : "var(--dim)" }}>{priceValid ? fmtRupiah(price) : "—"}</strong></span>
                  </div>
                ))}
              </div>

              <div className="modal-actions">
                <button className="btn-cancel" onClick={() => setSelectionModalOpen(false)} disabled={selectionSaving}>
                  Batal
                </button>
                <button
                  className="btn-confirm"
                  style={{ background: "#22c55e", color: "#052e10", fontWeight: 800 }}
                  onClick={applySelectedPrice}
                  disabled={!priceValid || selectionSaving}
                >
                  {selectionSaving ? "Menyimpan..." : `Simpan ke ${selected.length} akun`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {priceEditing && (() => {
        const editingAcc = accounts.find((a) => a.sourceAccount === priceEditing);
        if (!editingAcc) return null;
        const rInc = parseFloat(editRateInc) || 0;
        const rIncAkt = parseFloat(editRateIncAktif) || 0;
        const rSpd = parseFloat(editRateSpd) || 0;
        const rMut = parseFloat(editRateMutasi) || 0;
        const rScr = parseFloat(editRateScramble) || 0;
        const rNit = parseFloat(editRateNitro) || 0;
        const suggested = calcAccountPrice(editingAcc, rInc, rIncAkt, rSpd, rMut, rScr, rNit);
        return (
          <div className="modal-backdrop" onClick={() => { if (!priceSaving) setPriceEditing(null); }}>
            <div className="modal-box" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
              <h2>Edit Harga — {editingAcc.sourceAccount}</h2>
              <div className="modal-sub">
                Isi rate buat auto-hitung harga, atau ketik harga manual di kolom bawah. Rate kosong = 0.
              </div>

              <label>Rate Income Potensi / 1B</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700 }}>Rp</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={editRateInc}
                  onChange={(e) => setEditRateInc(e.target.value)}
                  style={{ margin: 0 }}
                />
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700, minWidth: 50 }}>.000 / 1B</span>
              </div>

              <label>Rate Income Aktif / 1B</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700 }}>Rp</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={editRateIncAktif}
                  onChange={(e) => setEditRateIncAktif(e.target.value)}
                  style={{ margin: 0 }}
                />
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700, minWidth: 50 }}>.000 / 1B</span>
              </div>

              <label>Rate Speed / 1B</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700 }}>Rp</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={editRateSpd}
                  onChange={(e) => setEditRateSpd(e.target.value)}
                  style={{ margin: 0 }}
                />
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700, minWidth: 50 }}>.000 / 1B</span>
              </div>

              <label>Rate Token Mutasi / token</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700 }}>Rp</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={editRateMutasi}
                  onChange={(e) => setEditRateMutasi(e.target.value)}
                  style={{ margin: 0 }}
                />
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700, minWidth: 50 }}>.000 / token</span>
              </div>

              <label>Rate Token Scramble / token</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700 }}>Rp</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={editRateScramble}
                  onChange={(e) => setEditRateScramble(e.target.value)}
                  style={{ margin: 0 }}
                />
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700, minWidth: 50 }}>.000 / token</span>
              </div>

              <label>Rate Token Nitro / token</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700 }}>Rp</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="0"
                  value={editRateNitro}
                  onChange={(e) => setEditRateNitro(e.target.value)}
                  style={{ margin: 0 }}
                />
                <span style={{ color: "var(--dim)", fontSize: 13, fontWeight: 700, minWidth: 50 }}>.000 / token</span>
              </div>

              {suggested > 0 && (
                <div
                  style={{
                    background: "#151b2c",
                    border: "1px solid #2a3556",
                    borderRadius: 8,
                    padding: "10px 14px",
                    marginBottom: 14,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div style={{ fontSize: 12, color: "var(--dim)" }}>Rekomendasi dari rate</div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "var(--accent)" }}>{fmtRupiah(suggested)}</div>
                    <button
                      onClick={() => setPriceInput(String(suggested))}
                      style={{ background: "var(--accent)", color: "#000", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 800, cursor: "pointer" }}
                    >
                      Pakai
                    </button>
                  </div>
                </div>
              )}

              <label>Harga Manual (Rupiah)</label>
              <input
                type="number"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") saveCatalogPrice(priceEditing); }}
                autoFocus
                placeholder="Ketik harga langsung"
              />

              <div className="modal-actions">
                <button className="btn-cancel" onClick={() => setPriceEditing(null)} disabled={priceSaving}>Batal</button>
                <button
                  className="btn-confirm"
                  style={{ background: "var(--accent)", color: "#000" }}
                  onClick={() => saveCatalogPrice(priceEditing)}
                  disabled={priceSaving || !priceInput || Number(priceInput) < 0}
                >
                  {priceSaving ? "Menyimpan..." : "Simpan Harga"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {detailOpen && (() => {
        const acc = [...accounts, ...soldAccounts].find((a) => a.sourceAccount === detailOpen);
        if (!acc) return null;
        const d = acc.detail;
        const RARITY_ORDER = ["Eternal", "Divine", "Secret", "Cosmic", "Mythic", "Legendary", "Epic", "Rare", "Uncommon", "Common"];
        const petsForTab = (): (Pet & { _equipped?: boolean; _bag?: boolean })[] => {
          if (!d) return [];
          if (detailTab === "pets") {
            const activeUids = new Set((d.activePets || []).map((p) => p.uid).filter(Boolean));
            const merged: (Pet & { _equipped?: boolean; _bag?: boolean })[] = [];
            for (const p of (d.activePets || [])) merged.push({ ...p, _equipped: true });
            for (const p of (d.allPets || [])) {
              if (p.uid && activeUids.has(p.uid)) continue;
              merged.push({ ...p, _bag: true });
            }
            return merged;
          }
          if (detailTab === "eggs") {
            const merged: (Pet & { _equipped?: boolean; _bag?: boolean })[] = [];
            for (const e of (d.growingEggs || [])) merged.push(e);
            for (const e of (d.backpackEggs || [])) merged.push({ ...e, _bag: true });
            return merged;
          }
          return [];
        };
        const allItems = petsForTab();
        const rarityCounts: Record<string, number> = { ALL: allItems.length };
        for (const p of allItems) {
          const r = petRarity(p.category, iconIdx) || "Unknown";
          rarityCounts[r] = (rarityCounts[r] || 0) + 1;
        }
        const rarityOptions = ["ALL", ...RARITY_ORDER.filter((r) => rarityCounts[r] > 0)];
        if (rarityCounts["Unknown"] > 0) rarityOptions.push("Unknown");
        const filteredItems = rarityFilter === "ALL" ? allItems : allItems.filter((p) => (petRarity(p.category, iconIdx) || "Unknown") === rarityFilter);
        const totalValueRate = filteredItems.reduce((s, p) => s + (Number(p.rate) || 0), 0);
        const petCount = (d?.activePets?.length ?? 0) + (d?.allPets?.length ?? 0) - (d?.activePets?.filter((p) => p.uid && (d?.allPets || []).some((a) => a.uid === p.uid)).length ?? 0);
        const eggCount = (d?.growingEggs?.length ?? 0) + (d?.backpackEggs?.length ?? 0);
        const stolenCount = d?.stolenItems?.length ?? 0;
        const toolsCount = d?.tools?.length ?? 0;
        const potensiVal = (() => {
          if (!d) return 0;
          const limit = d.activeLimit || 19;
          const all = [...(d.activePets || []), ...(d.allPets || []), ...(d.growingEggs || []), ...(d.backpackEggs || [])];
          const seen = new Set<string>();
          const deduped: Pet[] = [];
          for (const p of all) {
            const k = p.uid || `${p.category}|${(p.mutations || []).sort().join("+")}|${p.rate}`;
            if (!seen.has(k)) { seen.add(k); deduped.push(p); }
          }
          deduped.sort((a, b) => (b.rate || 0) - (a.rate || 0));
          let total = 0;
          for (let i = 0; i < Math.min(limit, deduped.length); i++) total += deduped[i].rate || 0;
          return total;
        })();
        return (
          <div className="modal-backdrop" onClick={() => setDetailOpen(null)}>
            <div className="detail-modal" onClick={(e) => e.stopPropagation()}>
              <div className="dm-header">
                <span className="dm-name">{acc.sourceAccount}</span>
                {deviceLabel(acc.sourceAccount, deviceMap) && <span className="cc-device">{deviceLabel(acc.sourceAccount, deviceMap)}</span>}
                <button className="modal-close" onClick={() => setDetailOpen(null)}>&times;</button>
              </div>
              {!d ? (
                <div style={{ padding: 40, textAlign: "center", color: "var(--dim)" }}>Belum ada data detail untuk akun ini.</div>
              ) : (
                <>
                  <div className="dm-stats">
                    <div className="dms"><div className="dms-label">CASH</div><div className="dms-val" style={{ color: "var(--gold)" }}>{fmtMoney(acc.money)}</div></div>
                    <div className="dms"><div className="dms-label">INCOME AKTIF</div><div className="dms-val" style={{ color: "var(--accent2)" }}>{fmtMoney(d.activePets ? d.activePets.reduce((s: number, p: Pet) => s + (p.rate || 0), 0) : acc.incomeAktif)}/s</div></div>
                    <div className="dms"><div className="dms-label">SPEED</div><div className="dms-val" style={{ color: "var(--accent)" }}>{fmtCompactNum(acc.speed)}</div></div>
                    <div className="dms"><div className="dms-label">PEN &amp; TM</div><div className="dms-val">{(() => {
                      const k = acc.kandangLevel; const mk = acc.maxKandangLevel;
                      const kStr = k != null ? (mk != null && k >= mk ? `Lv.${k} MAX` : mk != null ? `Lv.${k}/${mk}` : `Lv.${k}`) : "-";
                      const t = acc.treadmillLevel; const mt = acc.maxTreadmillLevel;
                      const tStr = t != null ? (mt != null && t >= mt ? `Lv.${t} MAX` : mt != null ? `Lv.${t}/${mt}` : `Lv.${t}`) : "-";
                      return <>{kStr} &amp; {tStr}</>;
                    })()}</div></div>
                    <div className="dms"><div className="dms-label">ACTIVE LIMIT</div><div className="dms-val">{d.activeLimit ?? "-"}</div></div>
                    <div className="dms"><div className="dms-label">INCOME POTENSI</div><div className="dms-val" style={{ color: "var(--green)" }}>{fmtMoney(potensiVal)}/s</div></div>
                    <div className="dms"><div className="dms-label">TOKEN MUTASI</div><div className="dms-val" style={{ color: "#a78bfa" }}>{acc.mutationToken ?? 0}</div></div>
                    <div className="dms"><div className="dms-label">TOKEN SCRAMBLE</div><div className="dms-val" style={{ color: "var(--green)" }}>{acc.scrambleToken != null ? acc.scrambleToken : "—"}</div></div>
                    <div className="dms"><div className="dms-label">TOKEN NITRO</div><div className="dms-val" style={{ color: "#d97706" }}>{acc.nitroToken != null ? acc.nitroToken : "—"}</div></div>
                    <div className="dms"><div className="dms-label">TOKEN SPECTRAL</div><div className="dms-val" style={{ color: "#6366f1" }}>{acc.spectralToken != null ? acc.spectralToken : "—"}</div></div>
                    <div className="dms"><div className="dms-label">TOKEN ALIEN</div><div className="dms-val" style={{ color: "#22c55e" }}>{acc.alienToken != null ? acc.alienToken : "—"}</div></div>
                    {(() => {
                      const known = new Set(["Scrambled", "Boss", "Nitro", "Spectral", "Alien"]);
                      const tokens = acc.allMutationTokens;
                      if (!tokens) return null;
                      return Object.entries(tokens).filter(([k, v]) => !known.has(k) && v > 0).map(([k, v]) => (
                        <div key={k} className="dms"><div className="dms-label">{k.toUpperCase()} TOKEN</div><div className="dms-val" style={{ color: ({"DarkMatter":"#6366f1","Arctic":"#0ea5e9","Aurora":"#10b981","Maple":"#f59e0b","Frostbite":"#22d3ee","Greatbloom":"#d946ef","Blacklisted":"#ef4444"} as Record<string,string>)[k] || "#94a3b8" }}>{v}</div></div>
                      ));
                    })()}
                    {acc.trail && <div className="dms"><div className="dms-label">TRAIL</div><div className="dms-val" style={{ color: "var(--accent2)" }}>{acc.trail}</div></div>}
                  </div>
                  <div className="dm-tabs">
                    <button className={`dm-tab ${detailTab === "pets" ? "active" : ""}`} onClick={() => setDetailTab("pets")}>&#x1F43E; PETS ({petCount})</button>
                    <button className={`dm-tab ${detailTab === "eggs" ? "active" : ""}`} onClick={() => setDetailTab("eggs")} style={(d.growingEggs?.length ?? 0) > 0 ? { color: "var(--green)" } : undefined}>&#x1F95A; EGGS ({eggCount})</button>
                    <button className={`dm-tab ${detailTab === "stolen" ? "active" : ""}`} onClick={() => setDetailTab("stolen")}>&#x1F3AF; STOLEN ({stolenCount})</button>
                    <button className={`dm-tab ${detailTab === "tools" ? "active" : ""}`} onClick={() => setDetailTab("tools")}>&#x1F6E0;&#xFE0F; TOOLS ({toolsCount})</button>
                  </div>
                  {(detailTab === "pets" || detailTab === "eggs") && allItems.length > 0 && (
                    <>
                      <div className="rarity-chips">
                        {rarityOptions.map((r) => {
                          const isActive = rarityFilter === r;
                          const rc = r === "ALL" ? "var(--accent2)" : rarityColor(r);
                          return (
                            <button key={r} className={`rchip ${isActive ? "active" : ""}`} onClick={() => setRarityFilter(r)} style={isActive ? { borderColor: rc, color: rc, background: rc + "18" } : undefined}>
                              {r.toUpperCase()} <span className="rchip-count">{rarityCounts[r] || 0}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="value-bar">VALUE: {fmtRate(totalValueRate)}</div>
                    </>
                  )}
                  <div className="dm-body">
                    {detailTab === "pets" && <PetGrid pets={filteredItems as Pet[]} idx={iconIdx} showBadges />}
                    {detailTab === "eggs" && (
                      <>
                        {(d.growingEggs?.length ?? 0) > 0 && <GrowingEggGrid eggs={d.growingEggs!.filter((e) => rarityFilter === "ALL" || (petRarity(e.category, iconIdx) || "Unknown") === rarityFilter)} idx={iconIdx} />}
                        {(d.backpackEggs?.length ?? 0) > 0 && <PetGrid pets={d.backpackEggs!.filter((e) => rarityFilter === "ALL" || (petRarity(e.category, iconIdx) || "Unknown") === rarityFilter).map((e) => ({ ...e, _bag: true } as any))} idx={iconIdx} showBadges />}
                        {(d.growingEggs?.length ?? 0) === 0 && (d.backpackEggs?.length ?? 0) === 0 && <div className="detail-empty">Belum ada telur.</div>}
                      </>
                    )}
                    {detailTab === "stolen" && (stolenCount === 0 ? <div className="detail-empty">Belum ada pet stolen.</div> : <PetGrid pets={(d.stolenItems || []) as unknown as Pet[]} idx={iconIdx} showBadges />)}
                    {detailTab === "tools" && (toolsCount === 0 ? <div className="detail-empty">Belum ada tools.</div> : (
                      <div className="pet-grid">
                        {(d.tools || []).map((t, i) => (
                          <div key={i} className="pg-card">
                            <div className="pg-info">
                              <div className="pg-name">{t.name || t.category || "Tool"}</div>
                              <div className="pg-meta">
                                {t.itemType && <span className="pg-rarity" style={{ background: "rgba(148,163,184,.15)", color: "var(--dim)", border: "1px solid rgba(148,163,184,.3)" }}>{t.itemType}</span>}
                                {t.count != null && <span className="pg-rate">&times;{t.count}</span>}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {soldModal && (
        <div className="modal-backdrop" onClick={() => { if (!soldLoading) setSoldModal(null); }}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>Tandai Terjual</h2>
            <div className="modal-sub">
              Akun <strong>{soldModal}</strong> akan dipindahkan ke daftar terjual.
            </div>
            <label>Harga Jual (Rupiah)</label>
            <input
              type="number"
              placeholder="Contoh: 150000"
              value={soldPrice}
              onChange={(e) => setSoldPrice(e.target.value)}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") markSold(); }}
            />
            {soldError && <div className="modal-error">{soldError}</div>}
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setSoldModal(null)} disabled={soldLoading}>
                Batal
              </button>
              <button className="btn-confirm" onClick={markSold} disabled={soldLoading}>
                {soldLoading ? "Memproses..." : "Konfirmasi Terjual"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
