"use client";

import { Suspense, useEffect, useState, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import QRCode from "qrcode";

export default function PosterPageWrapper() {
  return (
    <Suspense fallback={<div style={{ padding: 40, color: "#8b8ba3" }}>Loading...</div>}>
      <PosterPage />
    </Suspense>
  );
}

interface Pet {
  category: string;
  name?: string;
  rate: number;
  mutations?: string[];
  weight?: number;
  ready?: boolean;
  remainingSeconds?: number;
  rarity?: string;
}

interface AccountSummary {
  sourceAccount: string;
  money: number | null;
  speed: number | null;
  incomeAktif: number | null;
  incomeEggBackpack: number | null;
  incomeEggSedangTumbuh: number | null;
  highValuePetTotal: number | null;
  kandangLevel: number | null;
  treadmillLevel: number | null;
  petsCount: number;
  stolenCount: number;
  mutationToken?: number | null;
  scrambleToken?: number | null;
  nitroToken?: number | null;
  spectralToken?: number | null;
  alienToken?: number | null;
  allMutationTokens?: Record<string, number> | null;
  maxTreadmillLevel?: number | null;
  maxKandangLevel?: number | null;
  trail?: string | null;
  topPets: Pet[];
  online: boolean;
}

interface AccountDetail {
  activePets: Pet[];
  activeLimit: number | null;
  allPets: Pet[];
  growingEggs: Pet[];
  backpackEggs: Pet[];
}

const POTENSI_EQUIP = 20;
const HIGH_VALUE_THRESHOLD = 1_000_000_000;
const NOTABLE_THRESHOLD = 300_000_000;

function fmtMoney(v: number | null | undefined): string {
  if (v == null) return "-";
  const n = Number(v);
  const abs = Math.abs(n);
  if (abs >= 1e18) return "$" + (n / 1e18).toFixed(1) + "Qi";
  if (abs >= 1e15) return "$" + (n / 1e15).toFixed(1) + "Qa";
  if (abs >= 1e12) return "$" + (n / 1e12).toFixed(1) + "T";
  if (abs >= 1e9) return "$" + (n / 1e9).toFixed(1) + "B";
  if (abs >= 1e6) return "$" + (n / 1e6).toFixed(1) + "M";
  if (abs >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + n.toFixed(0);
}

function fmtRate(v: number | null | undefined): string {
  if (v == null) return "-";
  return fmtMoney(v) + "/s";
}

function fmtCompact(v: number | null | undefined): string {
  if (v == null) return "-";
  const n = Number(v);
  const abs = Math.abs(n);
  if (abs >= 1e18) return (n / 1e18).toFixed(2) + "Qi+";
  if (abs >= 1e15) return (n / 1e15).toFixed(2) + "Qa+";
  if (abs >= 1e12) return (n / 1e12).toFixed(2) + "T+";
  if (abs >= 1e9) return (n / 1e9).toFixed(2) + "B+";
  if (abs >= 1e6) return (n / 1e6).toFixed(2) + "M+";
  if (abs >= 1e3) return (n / 1e3).toFixed(2) + "K+";
  return n.toLocaleString("en-US");
}

function fmtDuration(seconds: number | undefined): string {
  if (!seconds || seconds <= 0) return "READY TO HATCH!";
  seconds = Math.max(0, Math.floor(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

function fmtWeight(w: number | undefined): string {
  if (!w) return "";
  if (w >= 1) return w.toLocaleString("en-US", { maximumFractionDigits: 0 }) + " Kg";
  return w.toFixed(2) + " Kg";
}

function petKey(p: Pet): string {
  return `${p.category}|${(p.mutations || []).slice().sort().join("+")}|${p.rate}`;
}

function equipSlots(): number {
  return POTENSI_EQUIP;
}

function computeIncomePotensiPetAktif(detail: AccountDetail | null, limit: number): number {
  if (!detail) return 0;
  const all = [
    ...(detail.activePets || []),
    ...(detail.allPets || []),
    ...(detail.growingEggs || []),
    ...(detail.backpackEggs || []),
  ];
  const seen = new Set<string>();
  const deduped: { rate?: number }[] = [];
  for (const p of all) {
    const k = petKey(p as Pet);
    if (!seen.has(k)) { seen.add(k); deduped.push(p); }
  }
  deduped.sort((a, b) => (b.rate || 0) - (a.rate || 0));
  let total = 0;
  for (let i = 0; i < Math.min(limit, deduped.length); i++) {
    total += deduped[i].rate || 0;
  }
  return total;
}

function formatRupiah(n: number): string {
  const s = Math.abs(Math.round(n)).toString();
  const reversed = s.split("").reverse().join("");
  const dotted = reversed.replace(/(\d{3})(?=\d)/g, "$1.");
  return "Rp " + (n < 0 ? "-" : "") + dotted.split("").reverse().join("");
}

function computeAutoPrice(
  detail: AccountDetail | null,
  summary: AccountSummary | null,
  rateIncomePerBStr: string,
  rateIncomeAktifPerBStr: string,
  rateSpeedPerBStr: string,
  rateMutasiPerUnitStr: string,
  rateScramblePerUnitStr: string,
  rateNitroPerUnitStr: string,
): string {
  if (!detail) return "";
  const rateIncomePerB = (parseFloat(rateIncomePerBStr) || 0) * 1000;
  const rateIncomeAktifPerB = (parseFloat(rateIncomeAktifPerBStr) || 0) * 1000;
  const rateSpeedPerB = (parseFloat(rateSpeedPerBStr) || 0) * 1000;
  const rateMutasi = (parseFloat(rateMutasiPerUnitStr) || 0) * 1000;
  const rateScramble = (parseFloat(rateScramblePerUnitStr) || 0) * 1000;
  const rateNitro = (parseFloat(rateNitroPerUnitStr) || 0) * 1000;
  if (rateIncomePerB === 0 && rateIncomeAktifPerB === 0 && rateSpeedPerB === 0 && rateMutasi === 0 && rateScramble === 0 && rateNitro === 0) return "";
  const incomeB = computeIncomePotensiPetAktif(detail, POTENSI_EQUIP) / 1e9;
  const incomeAktifB = (Number(summary?.incomeAktif) || 0) / 1e9;
  const speedB = (Number(summary?.speed) || 0) / 1e9;
  const mutasiCount = Number(summary?.mutationToken) || 0;
  const scrambleCount = Number(summary?.scrambleToken) || 0;
  const nitroCount = Number(summary?.nitroToken) || 0;
  const priceValue = Math.round(incomeB * rateIncomePerB + incomeAktifB * rateIncomeAktifPerB + speedB * rateSpeedPerB + mutasiCount * rateMutasi + scrambleCount * rateScramble + nitroCount * rateNitro);
  if (priceValue <= 0) return "";
  return formatRupiah(priceValue);
}

/** Mirrors Python's account_initials(): "BlekokGong20" -> "BG20" (uppercase
 * letters in the name + trailing digits). */
function accountInitials(name: string | null | undefined): string {
  if (!name) return "";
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

// Icon lookup uses the raw in-game category (e.g. "Shark"), but some pets
// display a different name in-game than their internal category.
const CATEGORY_DISPLAY_NAME: Record<string, string> = {
  Shark: "Mutant Shark",
};

function displayName(category: string): string {
  return CATEGORY_DISPLAY_NAME[category] || category;
}

function petRarity(category: string, index: Record<string, string>): string | null {
  const filename = index[category];
  if (!filename) return null;
  const m = filename.match(/\[([^\]]+)\]/);
  return m ? m[1] : null;
}

const DIVINE_RARITIES = new Set(["Divine", "Eternal"]);

const RARITY_RANK: Record<string, number> = {
  divine: 0,
  eternal: 1,
  secret: 2,
  mythicgod: 3, god: 3, godly: 3,
  mythical: 4, mythic: 4,
  legendary: 5,
  epic: 6,
  rare: 7,
  uncommon: 8,
  common: 9,
};

function rarityRank(category: string, index: Record<string, string>): number {
  const r = petRarity(category, index);
  if (!r) return 99;
  return RARITY_RANK[r.toLowerCase()] ?? 50;
}

function petIconUrl(p: Pet, index: Record<string, string>): string | null {
  const filename = index[p.category];
  if (filename) {
    return `/icons/normal/${encodeURIComponent(filename)}`;
  }
  return null;
}

function PetIcon({ pet, size = 48 }: { pet: Pet; size?: number }) {
  const [index, setIndex] = useState<Record<string, string>>({});
  useEffect(() => { loadIconIndex().then(setIndex); }, []);

  const staticSrc = petIconUrl(pet, index);
  const fallbackSrc = `/api/pet-icon?category=${encodeURIComponent(pet.category)}`;

  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(staticSrc);
    setFailed(false);
  }, [staticSrc]);

  if (!src || failed) {
    if (!staticSrc && !failed && pet.category) {
      return (
        <img
          src={fallbackSrc}
          alt={pet.category}
          width={size}
          height={size}
          style={{ borderRadius: 10, objectFit: "contain", background: "#f1f5f9", flexShrink: 0 }}
          onError={() => setFailed(true)}
        />
      );
    }
    return (
      <div
        style={{
          width: size, height: size, background: "#f1f5f9", borderRadius: 10,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: size * 0.4, color: "#94a3b8", flexShrink: 0,
        }}
      >
        🐾
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={pet.category}
      width={size}
      height={size}
      style={{ borderRadius: 10, objectFit: "contain", background: "#f1f5f9", flexShrink: 0 }}
      onError={() => {
        if (staticSrc && !failed) {
          setSrc(fallbackSrc);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}

const MUTATION_DISPLAY_NAME: Record<string, string> = {
  boss: "FRACTURED",
  greatbloom: "SPIRIT BLOOM",
  monstrous: "PARASITE",
};

function mutDisplayName(mut: string): string {
  return MUTATION_DISPLAY_NAME[mut.toLowerCase()] || mut.toUpperCase();
}

function mutColor(mut: string): string {
  const m = mut.toLowerCase();
  if (m.includes("rainbow")) return "#9333ea";
  if (m.includes("golden")) return "#ca8a04";
  if (m.includes("silver")) return "#64748b";
  if (m === "boss" || m.includes("fractured")) return "#7c3aed";
  if (m.includes("spectral")) return "#06b6d4";
  if (m.includes("enchant")) return "#10b981";
  if (m.includes("nitro")) return "#d97706";
  if (m.includes("scrambl")) return "#14b8a6";
  if (m.includes("greatbloom")) return "#8b5cf6";
  if (m.includes("monstrous")) return "#991b1b";
  return "#2563eb";
}

// React style presets for mutation/rarity badges. Rainbow uses an actual
// gradient background; solids use a colored border + tinted background.
type BadgeStyle = { color?: string; borderColor?: string; background?: string; WebkitTextFillColor?: string; WebkitBackgroundClip?: string; backgroundClip?: string; textShadow?: string };

function mutBadgeStyle(mut: string): BadgeStyle {
  const m = mut.toLowerCase();
  if (m.includes("rainbow")) {
    return {
      background: "linear-gradient(90deg,#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#a855f7)",
      color: "#ffffff",
      borderColor: "#7c3aed",
      textShadow: "0 1px 1px rgba(0,0,0,0.35)",
    };
  }
  if (m.includes("golden")) {
    return {
      background: "linear-gradient(90deg,#fef3c7,#fde68a,#fcd34d)",
      color: "#78350f",
      borderColor: "#ca8a04",
    };
  }
  if (m.includes("silver")) {
    return {
      background: "linear-gradient(90deg,#f1f5f9,#e2e8f0,#cbd5e1)",
      color: "#334155",
      borderColor: "#64748b",
    };
  }
  if (m === "boss" || m.includes("fractured")) {
    return {
      background: "linear-gradient(90deg,#0f0a1a,#2e1065,#7c3aed,#2e1065,#0f0a1a)",
      color: "#ffffff",
      borderColor: "#2e1065",
      textShadow: "0 1px 2px rgba(0,0,0,0.5)",
    };
  }
  if (m.includes("spectral")) return { background: "linear-gradient(135deg,#0e7490,#06b6d4)", color: "#fff", borderColor: "#06b6d4", textShadow: "0 1px 2px rgba(0,0,0,0.3)" };
  if (m.includes("enchant")) return { background: "linear-gradient(135deg,#065f46,#10b981)", color: "#fff", borderColor: "#10b981", textShadow: "0 1px 2px rgba(0,0,0,0.3)" };
  if (m.includes("nitro")) return { background: "linear-gradient(135deg,#92400e,#d97706)", color: "#fff", borderColor: "#d97706", textShadow: "0 1px 2px rgba(0,0,0,0.3)" };
  if (m.includes("scrambl")) return { background: "linear-gradient(135deg,#0f766e,#14b8a6)", color: "#fff", borderColor: "#14b8a6", textShadow: "0 1px 2px rgba(0,0,0,0.3)" };
  if (m.includes("greatbloom")) return { background: "linear-gradient(135deg,#5b21b6,#8b5cf6)", color: "#fff", borderColor: "#8b5cf6", textShadow: "0 1px 2px rgba(0,0,0,0.3)" };
  if (m.includes("monstrous")) return { background: "linear-gradient(135deg,#7f1d1d,#991b1b)", color: "#fff", borderColor: "#991b1b", textShadow: "0 1px 2px rgba(0,0,0,0.3)" };
  return { background: "#dbeafe", color: "#1d4ed8", borderColor: "#2563eb" };
}

function mutTextStyle(mut: string): BadgeStyle {
  const m = mut.toLowerCase();
  if (m.includes("rainbow")) {
    return {
      background: "linear-gradient(90deg,#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#a855f7)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      color: "transparent",
    };
  }
  if (m === "boss" || m.includes("fractured")) {
    return {
      background: "linear-gradient(90deg,#0f0a1a,#2e1065,#7c3aed,#2e1065,#0f0a1a)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      color: "transparent",
    };
  }
  if (m.includes("golden")) return { color: "#b45309" };
  if (m.includes("silver")) return { color: "#475569" };
  if (m.includes("spectral")) return { color: "#06b6d4" };
  if (m.includes("enchant")) return { color: "#10b981" };
  if (m.includes("nitro")) return { color: "#d97706" };
  if (m.includes("scrambl")) return { color: "#14b8a6" };
  if (m.includes("greatbloom")) return { color: "#8b5cf6" };
  if (m.includes("monstrous")) return { color: "#991b1b" };
  return { color: "#2563eb" };
}

function rarityBadgeStyle(rarity: string): BadgeStyle {
  const r = rarity.toLowerCase();
  if (r === "rainbow" || r === "prismatic") {
    return {
      background: "linear-gradient(90deg,#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#a855f7)",
      color: "#ffffff",
      borderColor: "#7c3aed",
      textShadow: "0 1px 1px rgba(0,0,0,0.35)",
    };
  }
  if (r === "eternal") {
    return {
      background: "linear-gradient(90deg,#ddd6fe,#c4b5fd,#a78bfa)",
      color: "#4c1d95",
      borderColor: "#7c3aed",
    };
  }
  if (r === "divine") {
    return {
      background: "linear-gradient(90deg,#cffafe,#a5f3fc,#67e8f9)",
      color: "#155e75",
      borderColor: "#0891b2",
    };
  }
  if (r === "secret") {
    return {
      background: "linear-gradient(90deg,#1e293b,#334155)",
      color: "#f8fafc",
      borderColor: "#0f172a",
    };
  }
  if (r === "godly" || r === "god" || r === "mythicgod") {
    return { background: "#fef9c3", color: "#854d0e", borderColor: "#eab308" };
  }
  if (r === "mythical" || r === "mythic") {
    return { background: "#fce7f3", color: "#9d174d", borderColor: "#ec4899" };
  }
  if (r === "legendary") {
    return { background: "#ffedd5", color: "#9a3412", borderColor: "#f59e0b" };
  }
  if (r === "epic") {
    return { background: "#ede9fe", color: "#5b21b6", borderColor: "#8b5cf6" };
  }
  if (r === "rare") {
    return { background: "#dbeafe", color: "#1d4ed8", borderColor: "#3b82f6" };
  }
  if (r === "uncommon") {
    return { background: "#dcfce7", color: "#166534", borderColor: "#22c55e" };
  }
  if (r === "common") {
    return { background: "#f1f5f9", color: "#334155", borderColor: "#94a3b8" };
  }
  // Unknown rarity -- neutral purple, matches previous default look.
  return { background: "#ede9fe", color: "#6d28d9", borderColor: "#7c3aed" };
}

function groupByMutation(pets: Pet[]): [string, Pet[]][] {
  const groups: Record<string, Pet[]> = {};
  for (const p of pets) {
    if (!p.mutations || p.mutations.length === 0) continue;
    const key = p.mutations.map((m) => mutDisplayName(m)).sort().join(" + ");
    if (!groups[key]) groups[key] = [];
    groups[key].push(p);
  }
  return Object.entries(groups).sort((a, b) => {
    const maxA = Math.max(0, ...a[1].map((p) => p.rate || 0));
    const maxB = Math.max(0, ...b[1].map((p) => p.rate || 0));
    return maxB - maxA;
  });
}

function makeDummyData(): { summary: AccountSummary; detail: AccountDetail } {
  const dummyPets: Pet[] = [
    { category: "Shark", name: "Mutant Shark", rate: 8_500_000_000, mutations: ["rainbow"], weight: 12.5, rarity: "Divine" },
    { category: "Dragon", name: "Dragon", rate: 5_200_000_000, mutations: ["golden"], weight: 8.2, rarity: "Eternal" },
    { category: "Phoenix", name: "Phoenix", rate: 3_800_000_000, mutations: ["silver"], weight: 6.1, rarity: "Secret" },
    { category: "Unicorn", name: "Unicorn", rate: 2_100_000_000, mutations: [], weight: 4.5, rarity: "Mythical" },
    { category: "Tiger", name: "Tiger", rate: 1_500_000_000, mutations: ["golden"], weight: 3.2, rarity: "Legendary" },
    { category: "Wolf", name: "Wolf", rate: 950_000_000, mutations: [], weight: 2.8, rarity: "Epic" },
    { category: "Bear", name: "Bear", rate: 720_000_000, mutations: ["rainbow"], weight: 5.4, rarity: "Rare" },
    { category: "Eagle", name: "Eagle", rate: 580_000_000, mutations: [], weight: 1.9, rarity: "Rare" },
    { category: "Lion", name: "Lion", rate: 450_000_000, mutations: ["golden"], weight: 7.1, rarity: "Epic" },
    { category: "Hawk", name: "Hawk", rate: 320_000_000, mutations: [], weight: 1.2, rarity: "Uncommon" },
    { category: "Fox", name: "Fox", rate: 280_000_000, mutations: [], weight: 2.1, rarity: "Uncommon" },
    { category: "Cat", name: "Cat", rate: 150_000_000, mutations: [], weight: 1.5, rarity: "Common" },
  ];
  const growingEggs: Pet[] = [
    { category: "Phoenix", name: "Phoenix Egg", rate: 4_000_000_000, mutations: ["rainbow"], weight: 0, remainingSeconds: 3600, ready: false, rarity: "Divine" },
    { category: "Dragon", name: "Dragon Egg", rate: 2_500_000_000, mutations: [], weight: 0, remainingSeconds: 7200, ready: false, rarity: "Eternal" },
  ];
  const backpackEggs: Pet[] = [
    { category: "Tiger", name: "Tiger Egg", rate: 1_200_000_000, mutations: ["golden"], weight: 0, rarity: "Legendary" },
  ];
  return {
    summary: {
      sourceAccount: "BlekokGong99",
      money: 15_800_000_000,
      speed: 42_500_000_000,
      incomeAktif: 24_300_000_000,
      incomeEggBackpack: 1_200_000_000,
      incomeEggSedangTumbuh: 6_500_000_000,
      highValuePetTotal: 21_100_000_000,
      kandangLevel: 45,
      treadmillLevel: 38,
      petsCount: 156,
      stolenCount: 0,
      mutationToken: 5,
      topPets: dummyPets.slice(0, 3),
      online: true,
    },
    detail: {
      activePets: dummyPets.slice(0, 8),
      activeLimit: 18,
      allPets: dummyPets,
      growingEggs,
      backpackEggs,
    },
  };
}

function PosterPage() {
  const params = useSearchParams();
  const router = useRouter();
  const isTemplate = params.get("template") === "1";
  const accountName = isTemplate ? "BlekokGong99" : (params.get("account") || "");
  const paramSold = params.get("sold") === "1";
  const paramSoldPrice = Number(params.get("soldPrice")) || 0;
  const paramCatalogPrice = Number(params.get("catalogPrice")) || 0;
  const [summary, setSummary] = useState<AccountSummary | null>(isTemplate ? makeDummyData().summary : null);
  const [detail, setDetail] = useState<AccountDetail | null>(isTemplate ? makeDummyData().detail : null);
  const [loading, setLoading] = useState(!isTemplate);
  const [isSold, setIsSold] = useState(paramSold);
  const [soldPrice, setSoldPrice] = useState(paramSoldPrice);
  const [price, setPrice] = useState(isTemplate ? "Rp 25.000" : (paramCatalogPrice ? formatRupiah(paramCatalogPrice) : ""));
  const [ratePerB, setRatePerB] = useState("");
  const [rateIncomeAktifPerB, setRateIncomeAktifPerB] = useState("");
  const [rateSpeedPerB, setRateSpeedPerB] = useState("");
  const [rateMutasiPerUnit, setRateMutasiPerUnit] = useState("");
  const [rateScramblePerUnit, setRateScramblePerUnit] = useState("");
  const [rateNitroPerUnit, setRateNitroPerUnit] = useState("");
  const [title, setTitle] = useState("Selling Best Account");
  const [badge, setBadge] = useState(accountInitials(accountName));
  const [owner, setOwner] = useState("NARUA");
  const [checklist, setChecklist] = useState("All Clean, Clean Data, No Green Hat, No Summary");
  const [downloading, setDownloading] = useState(false);

  const [iconIdx, setIconIdx] = useState<Record<string, string>>({});
  const [editPriceOpen, setEditPriceOpen] = useState(false);
  const [editPriceVal, setEditPriceVal] = useState("");
  const [editPriceLoading, setEditPriceLoading] = useState(false);
  const [unsoldLoading, setUnsoldLoading] = useState(false);
  const [savingPrice, setSavingPrice] = useState(false);
  const [savedPrice, setSavedPrice] = useState(false);
  const posterRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const autoDownload = params.get("autoDownload") === "1";
  const autoSection = params.get("section") || "full";
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => { loadIconIndex().then(setIconIdx); }, []);

  useEffect(() => {
    QRCode.toDataURL("https://www.facebook.com/naruaho", {
      width: 200,
      margin: 1,
      color: { dark: "#1e293b", light: "#ffffff" },
    }).then(setQrDataUrl).catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    if (!accountName || isTemplate) return;
    try {
      const [accRes, detRes] = await Promise.all([
        fetch("/api/accounts"),
        fetch("/api/account-detail?account=" + encodeURIComponent(accountName)),
      ]);
      const accData = await accRes.json();
      let found = (accData.accounts || []).find(
        (a: AccountSummary) => a.sourceAccount === accountName
      );

      if (!found) {
        try {
          const catRes = await fetch("/api/catalog-accounts");
          const catData = await catRes.json();
          found = (catData.accounts || []).find(
            (a: AccountSummary) => a.sourceAccount === accountName
          );
        } catch {}
      }

      try {
        const soldRes = await fetch("/api/sold-accounts");
        const soldData = await soldRes.json();
        const soldFound = (soldData.accounts || []).find(
          (a: any) => a.sourceAccount === accountName
        );
        if (soldFound) {
          if (!found) found = soldFound;
          setIsSold(true);
          setSoldPrice(soldFound.soldPrice || 0);
        }
      } catch {}

      if (found) setSummary(found);

      const detData = await detRes.json();
      if (detData.ok) {
        setDetail({
          activePets: detData.activePets || [],
          activeLimit: detData.activeLimit,
          allPets: detData.allPets || [],
          growingEggs: detData.growingEggs || [],
          backpackEggs: detData.backpackEggs || [],
        });
      } else if (found?.detail) {
        setDetail({
          activePets: found.detail.activePets || [],
          activeLimit: found.detail.activeLimit,
          allPets: found.detail.allPets || [],
          growingEggs: found.detail.growingEggs || [],
          backpackEggs: found.detail.backpackEggs || [],
        });
      }
    } catch {}
    setLoading(false);
  }, [accountName, isTemplate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!autoDownload || loading || !summary || !posterRef.current) return;
    if (!detail) return;
    const targetRef = autoSection === "top" ? topRef : autoSection === "bottom" ? bottomRef : posterRef;
    if (!targetRef.current) return;
    const timer = setTimeout(async () => {
      try {
        const { default: html2canvas } = await import("html2canvas-pro");
        const canvas = await html2canvas(targetRef.current!, {
          scale: 2,
          backgroundColor: "#DFE7F0",
          useCORS: true,
        });
        const dataUrl = canvas.toDataURL("image/png");
        window.parent.postMessage({
          type: "poster-ready",
          account: accountName,
          dataUrl,
          price: paramCatalogPrice,
          section: autoSection,
        }, "*");
      } catch (e) {
        window.parent.postMessage({
          type: "poster-error",
          account: accountName,
          error: (e as Error).message,
        }, "*");
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [autoDownload, autoSection, loading, summary, detail, accountName, paramCatalogPrice]);

  async function downloadSection(ref: React.RefObject<HTMLDivElement | null>, suffix: string) {
    if (!ref.current) return;
    setDownloading(true);
    try {
      const { default: html2canvas } = await import("html2canvas-pro");
      const canvas = await html2canvas(ref.current, {
        scale: 2,
        backgroundColor: "#DFE7F0",
        useCORS: true,
      });
      const link = document.createElement("a");
      const digits = accountName.match(/(\d+)$/)?.[1] || "";
      const cp = getCurrentPrice();
      const priceSuffix = cp > 0 ? `-${Math.round(cp / 1000)}k` : "";
      const base = isTemplate ? "Poster-Template-NARUA" : `Blekok-${digits}${priceSuffix}`;
      link.download = suffix ? `${base}-${suffix}.png` : `${base}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (e) {
      alert("Download failed: " + (e as Error).message);
    }
    setDownloading(false);
  }

  async function downloadPoster() { await downloadSection(posterRef, ""); }
  async function downloadTop() { await downloadSection(topRef, "Top"); }
  async function downloadBottom() { await downloadSection(bottomRef, "Bottom"); }

  function getCurrentPrice(): number {
    if (price) {
      const num = Number(price.replace(/[^\d]/g, ""));
      return isNaN(num) ? 0 : num;
    }
    const auto = computeAutoPrice(detail, summary, ratePerB, rateIncomeAktifPerB, rateSpeedPerB, rateMutasiPerUnit, rateScramblePerUnit, rateNitroPerUnit);
    if (auto) {
      const num = Number(auto.replace(/[^\d]/g, ""));
      return isNaN(num) ? 0 : num;
    }
    return 0;
  }

  async function savePriceToCatalog() {
    const priceVal = getCurrentPrice();
    if (priceVal <= 0) { alert("Set rate atau harga dulu!"); return; }
    setSavingPrice(true);
    try {
      const res = await fetch("/api/set-catalog-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: accountName, price: priceVal }),
      });
      const body = await res.json();
      if (res.ok && body.ok) {
        setSavedPrice(true);
        setTimeout(() => router.push("/catalog"), 1000);
      } else {
        alert(body.error || "Gagal simpan harga");
      }
    } catch (e: any) {
      alert("Error: " + e.message);
    }
    setSavingPrice(false);
  }

  async function updateSoldPrice() {
    const newPrice = Number(editPriceVal);
    if (isNaN(newPrice) || newPrice <= 0) return;
    setEditPriceLoading(true);
    try {
      const res = await fetch("/api/update-sold-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: accountName, price: newPrice }),
      });
      const body = await res.json();
      if (res.ok && body.ok) {
        setSoldPrice(newPrice);
        setEditPriceOpen(false);
      }
    } catch {}
    setEditPriceLoading(false);
  }

  async function unsoldAccount() {
    if (!confirm("Return this account to catalog?")) return;
    setUnsoldLoading(true);
    try {
      const res = await fetch("/api/unsold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: accountName }),
      });
      const body = await res.json();
      if (res.ok && body.ok) {
        setIsSold(false);
        setSoldPrice(0);
      }
    } catch {}
    setUnsoldLoading(false);
  }

  if (!accountName && !isTemplate) {
    return (
      <div style={{ padding: 40, color: "#8b8ba3", fontFamily: "sans-serif" }}>
        <p>Parameter <code>?account=AccountName</code> required.</p>
        <a href="/" style={{ color: "#a78bfa" }}>Back to Dashboard</a>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 40, color: "#8b8ba3", fontFamily: "sans-serif" }}>
        Loading account data...
      </div>
    );
  }

  if (!summary) {
    return (
      <div style={{ padding: 40, color: "#8b8ba3", fontFamily: "sans-serif" }}>
        <p>Account <strong>{accountName}</strong> not found or offline.</p>
        <a href="/" style={{ color: "#a78bfa" }}>Back to Dashboard</a>
      </div>
    );
  }

  const allPets = detail?.allPets || [];
  const activePets = detail?.activePets || [];
  const growingEggs = detail?.growingEggs || [];
  const backpackEggs = detail?.backpackEggs || [];
  const activeLimit = POTENSI_EQUIP;

  const allCombined = [...allPets, ...activePets, ...backpackEggs, ...growingEggs];
  const allDeduped: Pet[] = [];
  const allSeenUids = new Set<string>();
  for (const p of allCombined) {
    const k = petKey(p);
    if (!allSeenUids.has(k)) { allSeenUids.add(k); allDeduped.push(p); }
  }
  const allSorted = allDeduped.sort((a, b) => (b.rate || 0) - (a.rate || 0));
  const growingEggsSorted = [...growingEggs].sort((a, b) => (b.rate || 0) - (a.rate || 0));
  const backpackEggsSorted = [...backpackEggs].sort((a, b) => (b.rate || 0) - (a.rate || 0));
  const growingEggKeys = new Set(growingEggsSorted.map(petKey));
  const backpackEggKeys = new Set(backpackEggsSorted.map(petKey));
  const eggKeys = new Set([...growingEggsSorted, ...backpackEggsSorted].map(petKey));

  // "Aktif" -- top-N rate TERTINGGI dari gabungan pet aktif + isi tas +
  // telur (lagi tumbuh + di tas), terlepas lagi keequip/ditaro apa ngga.
  // Dedup dulu supaya pet yang muncul di equipped DAN inventory tidak
  // dihitung dua kali.
  const _poolSeen = new Set<string>();
  const petPoolDeduped: Pet[] = [];
  for (const p of [...activePets, ...allPets, ...growingEggs, ...backpackEggs]) {
    const k = petKey(p);
    if (_poolSeen.has(k)) continue;
    _poolSeen.add(k);
    petPoolDeduped.push(p);
  }
  const petPoolSorted = petPoolDeduped.sort((a, b) => (b.rate || 0) - (a.rate || 0));
  const activePetsSorted = petPoolSorted.slice(0, activeLimit);

  // Kandidat 3 card utama + Paling Gacor.
  const uniqueSeen = new Set<string>();
  const uniquePool: Pet[] = [];
  for (const p of [...activePetsSorted, ...allSorted, ...growingEggsSorted, ...backpackEggsSorted]) {
    const k = petKey(p);
    if (!uniqueSeen.has(k)) {
      uniqueSeen.add(k);
      uniquePool.push(p);
    }
  }
  const poolSorted = [...uniquePool].sort((a, b) => (b.rate || 0) - (a.rate || 0));

  // Prioritas: pet rarity Divine/Eternal dengan rate >= 1B/s (paling gede
  // di antaranya). Kalau ga ada, baru fallback ke rate tertinggi apapun
  // rarity/mutasinya.
  const divineHighRate = poolSorted
    .filter((p) => DIVINE_RARITIES.has(petRarity(p.category, iconIdx) || "") && (p.rate || 0) >= HIGH_VALUE_THRESHOLD)
    .sort((a, b) => (b.rate || 0) - (a.rate || 0));
  let featured: Pet | null = divineHighRate[0] || poolSorted[0] || null;
  const featuredKey = featured ? petKey(featured) : null;

  const topPicks: Pet[] = [];
  for (const p of poolSorted) {
    if (featuredKey && petKey(p) === featuredKey) continue;
    topPicks.push(p);
    if (topPicks.length >= 3) break;
  }

  const featuredKeys = new Set(topPicks.map(petKey));
  if (featured) featuredKeys.add(petKey(featured));

  const rightPanelPets = activePetsSorted.filter((p) => !featuredKeys.has(petKey(p)));
  const rightPanelShown = rightPanelPets.slice(0, 10);
  const shownInActiveKeys = new Set(rightPanelShown.map(petKey));

  const alreadyShownKeys = new Set([...Array.from(featuredKeys), ...topPicks.map(petKey), ...rightPanelShown.map(petKey)]);
  const mutPetsFlat = allSorted
    .filter((p) => p.mutations && p.mutations.length > 0 && !alreadyShownKeys.has(petKey(p)))
    .sort((a, b) => (b.rate || 0) - (a.rate || 0));
  const groupShownKeys = new Set(mutPetsFlat.map(petKey));

  // Telur yang udah kepromosi ke card utama / Paling Gacor / panel ACTIVE
  // ga usah dobel muncul lagi di section "sedang tumbuh" / "di tas".
  const growingEggsRemaining = growingEggsSorted.filter(
    (e) => !featuredKeys.has(petKey(e)) && !shownInActiveKeys.has(petKey(e))
  );
  const backpackEggsRemaining = backpackEggsSorted.filter(
    (e) => !featuredKeys.has(petKey(e)) && !shownInActiveKeys.has(petKey(e))
  );

  // Pet isi tas yang ga kepajang di mana pun -- ditampilin sebagai counter "+N".
  const shownPetKeys = new Set<string>([
    ...Array.from(featuredKeys),
    ...Array.from(groupShownKeys),
    ...Array.from(shownInActiveKeys),
  ]);
  const inactiveUnlisted = allSorted.filter((p) => !shownPetKeys.has(petKey(p)));
  const inactiveTotalRate = inactiveUnlisted.reduce((s, p) => s + (p.rate || 0), 0);

  const potentialActiveRate = activePetsSorted.reduce((s, p) => s + (p.rate || 0), 0);
  const highValueTotal = [...allPets, ...activePets, ...growingEggs, ...backpackEggs]
    .filter((p) => (p.rate || 0) >= HIGH_VALUE_THRESHOLD)
    .reduce((s, p) => s + (p.rate || 0), 0);

  const totalEggs = growingEggs.length + backpackEggs.length;

  const equippedIncome = (activePets || []).reduce((s, p) => s + (p.rate || 0), 0);

  const _divineSeen = new Set<string>();
  const divineAll: Pet[] = [];
  for (const p of [...allSorted, ...growingEggs, ...backpackEggs]) {
    const r = petRarity(p.category, iconIdx);
    if (r !== "Divine") continue;
    const k = petKey(p);
    if (_divineSeen.has(k)) continue;
    _divineSeen.add(k);
    divineAll.push(p);
  }
  const divinePetCount = divineAll.length;

  const statItems: { label: string; value: string; accent?: string }[] = [
    { label: "SPEED", value: fmtCompact(summary.speed), accent: "speed" },
    { label: "CASH", value: fmtMoney(summary.money) },
    { label: `POTENTIAL ${activeLimit} ACTIVE PETS`, value: fmtRate(potentialActiveRate), accent: "potensi" },
    { label: "ACTIVE INCOME", value: fmtRate(equippedIncome) },
    { label: "TOTAL PETS IN BAG", value: `${allSorted.length} pets` },
    { label: "TOTAL EGGS", value: `${totalEggs} eggs` },
    { label: "DIVINE PETS", value: `${divinePetCount}`, accent: "divine" },
    ...(summary.kandangLevel != null
      ? [{ label: "PEN LEVEL", value: summary.maxKandangLevel && summary.kandangLevel >= summary.maxKandangLevel ? `Lv. ${summary.kandangLevel} MAX` : summary.maxKandangLevel ? `Lv. ${summary.kandangLevel}/${summary.maxKandangLevel}` : `Lv. ${summary.kandangLevel}` }]
      : []),
    ...(summary.treadmillLevel != null
      ? [{ label: "TREADMILL LEVEL", value: summary.maxTreadmillLevel && summary.treadmillLevel >= summary.maxTreadmillLevel ? `Lv. ${summary.treadmillLevel} MAX` : summary.maxTreadmillLevel ? `Lv. ${summary.treadmillLevel}/${summary.maxTreadmillLevel}` : `Lv. ${summary.treadmillLevel}` }]
      : []),
    ...(Number(summary.mutationToken) > 0
      ? [{ label: "FRACTURED TOKEN", value: "× " + Math.round(Number(summary.mutationToken)), accent: "mut" as const }]
      : []),
    ...(Number(summary.scrambleToken) > 0
      ? [{ label: "SCRAMBLE TOKEN", value: "× " + Math.round(Number(summary.scrambleToken)), accent: "scramble" as const }]
      : []),
    ...(Number(summary.nitroToken) > 0
      ? [{ label: "NITRO TOKEN", value: "× " + Math.round(Number(summary.nitroToken)), accent: "nitro" as const }]
      : []),
    ...(Number(summary.spectralToken) > 0
      ? [{ label: "SPECTRAL TOKEN", value: "× " + Math.round(Number(summary.spectralToken)), accent: "spectral" as const }]
      : []),
    ...(Number(summary.alienToken) > 0
      ? [{ label: "ALIEN TOKEN", value: "× " + Math.round(Number(summary.alienToken)), accent: "alien" as const }]
      : []),
    ...(() => {
      const known = new Set(["Scrambled", "Boss", "Nitro", "Spectral", "Alien"]);
      const tokens = summary.allMutationTokens;
      if (!tokens) return [];
      return Object.entries(tokens).filter(([k, v]) => !known.has(k) && v > 0).map(([k, v]) => ({
        label: `${k.toUpperCase()} TOKEN`, value: "× " + Math.round(v), accent: ({"DarkMatter":"darkmatter","Arctic":"arctic","Aurora":"aurora","Maple":"maple","Frostbite":"frostbite","Greatbloom":"greatbloom","Blacklisted":"blacklisted"} as Record<string,string>)[k] || "dynamic",
      }));
    })(),
    { label: "TRAIL", value: summary.trail || "-", accent: "trail" },
  ];

  const initials = accountInitials(accountName);

  return (
    <>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0b0b12; font-family: -apple-system, "Segoe UI", Roboto, sans-serif; }
        ${autoDownload ? `
        .sidebar, .sb-sidebar { display: none !important; }
        .sb-main { margin-left: 0 !important; }
        ` : ""}
        .controls {
          background: #14141f; border-bottom: 1px solid #262636;
          padding: 16px 24px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
          position: sticky; top: 0; z-index: 100;
        }
        .controls a { color: #a78bfa; text-decoration: none; font-size: 14px; font-weight: 700; }
        .controls label { color: #8b8ba3; font-size: 12px; font-weight: 700; }
        .controls input {
          background: #1c1c2b; color: #e8e8f0; border: 1px solid #262636; border-radius: 8px;
          padding: 6px 10px; font-size: 13px; width: 200px;
        }
        .controls input:focus { outline: none; border-color: #a78bfa; }
        .dlbtn {
          background: #a78bfa; color: #1a1030; border: none; border-radius: 8px;
          padding: 8px 18px; font-size: 13px; font-weight: 800; cursor: pointer;
        }
        .dlbtn:hover { filter: brightness(1.1); }
        .dlbtn:disabled { opacity: .6; cursor: default; }
        .poster-wrap { display: flex; justify-content: center; padding: 24px; overflow-x: auto; }

        .poster {
          width: 1080px; min-height: 600px; background: #DFE7F0; padding: 0;
          font-family: -apple-system, "Segoe UI", Roboto, sans-serif; color: #1e293b;
          display: flex; flex-wrap: wrap; gap: 0;
        }
        .left { width: 608px; flex-shrink: 0; }
        .right { width: 392px; flex-shrink: 0; }

        .poster-title { font-size: 40px; font-weight: 800; color: #1e293b; margin-bottom: 12px; }
        .top-badges { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; align-items: center; }
        .badge-pill {
          display: inline-block; background: #f1f5f9; border: 2px solid #334155;
          border-radius: 20px; padding: 10px 24px; font-size: 18px; font-weight: 800;
          color: #334155;
        }
        .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 18px; }
        .stat-cell {
          background: #ecfdf5; border: 2px solid #16a34a; border-radius: 16px; padding: 10px 14px;
        }
        .stat-cell .slabel { font-size: 11px; font-weight: 700; color: #64748b; letter-spacing: .3px; }
        .stat-cell .sval { font-size: 24px; font-weight: 800; color: #16a34a; margin-top: 2px; }
        .stat-cell.mut-cell-stat { background: #f5f3ff; border-color: #7c3aed; }
        .stat-cell.mut-cell-stat .slabel { color: #7c3aed; }
        .stat-cell.mut-cell-stat .sval { color: #6d28d9; }
        .stat-cell.scramble-cell-stat { background: #ecfdf5; border-color: #166534; }
        .stat-cell.scramble-cell-stat .slabel { color: #166534; }
        .stat-cell.scramble-cell-stat .sval { color: #14532d; }
        .stat-cell.nitro-cell-stat { background: #fffbeb; border-color: #d97706; }
        .stat-cell.nitro-cell-stat .slabel { color: #92400e; }
        .stat-cell.nitro-cell-stat .sval { color: #78350f; }
        .stat-cell.speed-cell-stat { background: #eff6ff; border-color: #2563eb; }
        .stat-cell.speed-cell-stat .slabel { color: #2563eb; }
        .stat-cell.speed-cell-stat .sval { color: #1d4ed8; }
        .stat-cell.potensi-cell-stat { background: #fef2f2; border-color: #dc2626; }
        .stat-cell.potensi-cell-stat .slabel { color: #dc2626; }
        .stat-cell.potensi-cell-stat .sval { color: #b91c1c; }
        .stat-cell.divine-cell-stat { background: #fefce8; border-color: #ca8a04; }
        .stat-cell.divine-cell-stat .slabel { color: #ca8a04; }
        .stat-cell.divine-cell-stat .sval { color: #a16207; }
        .stat-cell.spectral-cell-stat { background: #eef2ff; border-color: #6366f1; }
        .stat-cell.spectral-cell-stat .slabel { color: #4f46e5; }
        .stat-cell.spectral-cell-stat .sval { color: #4338ca; }
        .stat-cell.alien-cell-stat { background: #ecfdf5; border-color: #22c55e; }
        .stat-cell.alien-cell-stat .slabel { color: #16a34a; }
        .stat-cell.alien-cell-stat .sval { color: #15803d; }
        .stat-cell.darkmatter-cell-stat { background: #eef2ff; border-color: #312e81; }
        .stat-cell.darkmatter-cell-stat .slabel { color: #312e81; }
        .stat-cell.darkmatter-cell-stat .sval { color: #1e1b4b; }
        .stat-cell.arctic-cell-stat { background: #e0f2fe; border-color: #0ea5e9; }
        .stat-cell.arctic-cell-stat .slabel { color: #0369a1; }
        .stat-cell.arctic-cell-stat .sval { color: #0c4a6e; }
        .stat-cell.aurora-cell-stat { background: #d1fae5; border-color: #10b981; }
        .stat-cell.aurora-cell-stat .slabel { color: #047857; }
        .stat-cell.aurora-cell-stat .sval { color: #064e3b; }
        .stat-cell.maple-cell-stat { background: #fef3c7; border-color: #f59e0b; }
        .stat-cell.maple-cell-stat .slabel { color: #b45309; }
        .stat-cell.maple-cell-stat .sval { color: #78350f; }
        .stat-cell.frostbite-cell-stat { background: #cffafe; border-color: #22d3ee; }
        .stat-cell.frostbite-cell-stat .slabel { color: #0e7490; }
        .stat-cell.frostbite-cell-stat .sval { color: #164e63; }
        .stat-cell.greatbloom-cell-stat { background: #fae8ff; border-color: #d946ef; }
        .stat-cell.greatbloom-cell-stat .slabel { color: #a21caf; }
        .stat-cell.greatbloom-cell-stat .sval { color: #701a75; }
        .stat-cell.blacklisted-cell-stat { background: #fee2e2; border-color: #ef4444; }
        .stat-cell.blacklisted-cell-stat .slabel { color: #b91c1c; }
        .stat-cell.blacklisted-cell-stat .sval { color: #450a0a; }
        .stat-cell.dynamic-cell-stat { background: #f1f5f9; border-color: #64748b; }
        .stat-cell.dynamic-cell-stat .slabel { color: #475569; }
        .stat-cell.dynamic-cell-stat .sval { color: #334155; }
        .stat-cell.trail-cell-stat { background: #eff6ff; border-color: #2563eb; }
        .stat-cell.trail-cell-stat .slabel { color: #2563eb; }
        .stat-cell.trail-cell-stat .sval { color: #1d4ed8; }

        .top3 { display: flex; gap: 14px; margin-bottom: 18px; }
        .pick-card {
          flex: 1; background: #fff; border: 1px solid #cbd5e1; border-radius: 16px;
          padding: 14px; text-align: center; min-height: 300px; position: relative;
          display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
        }
        .pick-egg-badge {
          position: absolute; top: 10px; left: 10px;
          background: #fff4d6; border: 1px solid #ca8a04; border-radius: 10px;
          padding: 3px 10px; font-size: 11px; font-weight: 700; color: #ca8a04;
        }
        .pick-growing-badge {
          position: absolute; top: 10px; left: 10px;
          background: #d1fae5; border: 1px solid #16a34a; border-radius: 10px;
          padding: 3px 10px; font-size: 11px; font-weight: 700; color: #16a34a;
        }
        .pick-rarity-badge {
          position: absolute; top: 36px; left: 10px;
          background: #ede9fe; border: 1px solid #7c3aed; border-radius: 10px;
          padding: 3px 10px; font-size: 10px; font-weight: 700; color: #6d28d9;
          text-transform: uppercase; letter-spacing: 0.3px;
        }
        /* When there's no TELUR badge, snap the rarity to where TELUR was. */
        .pick-rarity-badge.pick-rarity-solo { top: 10px; }
        .rarity-badge {
          display: inline-block; background: #ede9fe; border: 1px solid #7c3aed;
          border-radius: 10px; padding: 2px 8px; font-size: 10px; font-weight: 700;
          color: #6d28d9; text-transform: uppercase; letter-spacing: 0.3px;
          margin-left: 4px;
        }
        .featured-rarity-badge {
          position: absolute; top: -12px; left: 232px;
          background: #ede9fe; border: 1px solid #7c3aed; border-radius: 10px;
          padding: 4px 12px; font-size: 11px; font-weight: 700; color: #6d28d9;
          text-transform: uppercase; letter-spacing: 0.3px;
        }
        /* If TELUR is absent, snap featured rarity to where TELUR would sit. */
        .featured-rarity-badge.featured-rarity-solo { left: 182px; }
        .pick-icon-wrap {
          width: 100%; height: 120px; display: flex; align-items: center; justify-content: center;
          margin-bottom: 10px;
        }
        .pick-card .pname { font-size: 18px; font-weight: 800; color: #1e293b; margin-bottom: 6px; word-break: break-word; }
        .pick-card .prate { font-size: 16px; font-weight: 800; color: #16a34a; }
        .pick-card .pweight { font-size: 14px; font-weight: 700; color: #475569; margin-top: 4px; }
        .pick-card .pmut { font-size: 11px; font-weight: 700; margin-top: 6px; }
        .egg-badge {
          display: inline-block; background: #fff4d6; border: 1px solid #ca8a04;
          border-radius: 10px; padding: 2px 8px; font-size: 10px; font-weight: 700; color: #ca8a04;
        }
        .growing-badge {
          display: inline-block; background: #d1fae5; border: 1px solid #16a34a;
          border-radius: 10px; padding: 2px 8px; font-size: 10px; font-weight: 700; color: #16a34a;
        }

        .featured-box {
          background: #fff; border: 3px solid #ca8a04; border-radius: 16px;
          padding: 32px 20px 16px; margin-bottom: 18px; position: relative; min-height: 200px;
        }
        .featured-ribbon {
          position: absolute; top: -14px; left: -4px;
          background: #ca8a04; color: #fff; font-size: 12px; font-weight: 800;
          padding: 6px 16px; border-radius: 10px; white-space: nowrap;
        }
        .featured-egg-badge { position: absolute; top: -12px; left: 182px; }
        .featured-content { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .featured-text { min-width: 0; }
        .featured-name { font-size: 24px; font-weight: 800; color: #1e293b; margin-top: 4px; }
        .featured-rate { font-size: 30px; font-weight: 800; color: #16a34a; margin-top: 6px; }
        .featured-mut { font-size: 15px; font-weight: 700; }
        .featured-weight { font-size: 18px; font-weight: 700; color: #475569; margin-top: 6px; }
        .featured-icon-wrap {
          flex-shrink: 0; width: 170px; height: 160px;
          display: flex; align-items: center; justify-content: center;
        }

        .section-header {
          background: #e2e8f0; border-radius: 20px; padding: 8px 0;
          text-align: center; font-size: 16px; font-weight: 800; color: #1e293b;
          margin-bottom: 12px;
        }
        .mut-group-label { font-size: 13px; font-weight: 700; margin-bottom: 4px; }
        .mut-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-bottom: 6px; }
        .mut-cell {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 6px 8px;
          display: flex; align-items: center; gap: 8px; min-height: 72px;
        }
        .mut-cell .mrate { font-size: 14px; font-weight: 800; color: #16a34a; }
        .mut-cell .mname { font-size: 11px; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mut-cell .mweight { font-size: 10px; color: #64748b; }

        .right-header {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 16px;
          padding: 12px 16px; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;
        }
        .right-header .count { font-size: 16px; font-weight: 800; color: #1e293b; }
        .equip-badge {
          margin-left: auto; background: #16a34a; color: #fff; border-radius: 8px;
          padding: 6px 14px; font-size: 12px; font-weight: 800;
        }

        .pet-list {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 16px;
          padding: 10px 16px; margin-bottom: 12px;
        }
        .pet-row {
          padding: 10px 0; display: flex; align-items: center; gap: 12px;
          border-bottom: 1px solid #e2e8f0;
        }
        .pet-row:last-child { border-bottom: none; }
        .pet-info { min-width: 0; flex: 1; }
        .pet-info .piname { font-size: 15px; font-weight: 800; color: #1e293b; }
        .pet-info .pirate { font-size: 14px; font-weight: 700; color: #16a34a; }
        .pet-info .piweight { font-size: 11px; color: #64748b; }
        .pet-badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
        .mut-tag {
          border-radius: 10px; padding: 4px 10px; font-size: 10px; font-weight: 700;
          border: 1px solid; white-space: nowrap;
        }

        .inventory-box {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 16px;
          padding: 16px 20px; margin-bottom: 12px;
        }
        .inv-label { font-size: 14px; font-weight: 700; color: #64748b; margin-bottom: 10px; }
        .inv-row { display: flex; align-items: baseline; gap: 10px; }
        .inv-count { font-size: 30px; font-weight: 800; color: #1e293b; }
        .inv-total { font-size: 13px; font-weight: 700; color: #16a34a; }

        .price-box {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 16px;
          padding: 20px; margin-bottom: 12px; text-align: center;
        }
        .price-label { font-size: 20px; font-weight: 800; color: #1e293b; margin-bottom: 12px; }
        .price-value {
          font-size: 28px; font-weight: 800; color: #16a34a; min-height: 40px;
        }
        .price-empty {
          border: 2px dashed #cbd5e1; border-radius: 12px; padding: 20px;
          color: #94a3b8; font-size: 14px;
        }

        .egg-section { margin-bottom: 14px; }
        .egg-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .egg-cell {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px;
          display: flex; align-items: center; gap: 8px; min-height: 86px;
        }
        .egg-cell .ename { font-size: 11px; font-weight: 700; color: #1e293b; }
        .egg-cell .erate { font-size: 13px; font-weight: 800; color: #16a34a; }
        .egg-cell .etime { font-size: 12px; font-weight: 700; color: #2563eb; }
        .egg-cell .eweight { font-size: 10px; color: #64748b; }

        .poster-bottom {
          width: 100%; display: flex; gap: 16px;
        }
        .poster-bottom .egg-section { flex: 1; margin-bottom: 0; }

        .poster-divine-full {
          width: 100%;
        }
        .divine-grid {
          display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px;
        }

        .account-tag {
          position: absolute; bottom: 12px; right: 16px;
          font-size: 20px; font-weight: 800; color: #64748b;
        }

        .watermark-layer {
          position: absolute; top: 0; left: 0; width: 100%; height: 100%;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          transform: rotate(-30deg); pointer-events: none; z-index: 10;
          overflow: visible;
        }
        .watermark-text {
          font-size: 120px; font-weight: 800; color: rgba(30, 41, 59, 0.14);
          white-space: nowrap; line-height: 1.4; text-align: center;
          letter-spacing: 18px;
        }
        .watermark-sub {
          font-size: 40px; font-weight: 800; color: rgba(30, 41, 59, 0.10);
          white-space: nowrap; text-align: center;
          letter-spacing: 12px;
        }

        .detail-pill {
          display: inline-flex; align-items: center; gap: 6px;
          background: #ecfdf5; border: 1.5px solid #16a34a; border-radius: 20px;
          padding: 6px 14px; font-size: 13px; font-weight: 700; color: #15803d;
        }
        .detail-pill svg { width: 10px; height: 10px; flex-shrink: 0; }

        .qr-box {
          background: #fff; border: 1px solid #cbd5e1; border-radius: 16px;
          padding: 20px; margin-bottom: 12px;
          display: flex; align-items: center; gap: 16px;
        }
        .qr-box img { border-radius: 8px; flex-shrink: 0; }
        .qr-box .qr-info { min-width: 0; }
        .qr-box .qr-owner { font-size: 20px; font-weight: 800; color: #1e293b; margin-bottom: 6px; }
        .qr-box .qr-label { font-size: 14px; font-weight: 700; color: #64748b; }
        .qr-box .qr-url { font-size: 13px; color: #2563eb; font-weight: 700; margin-top: 4px; }

        .poster.poster-sold { filter: grayscale(1); }
        .poster-sold-overlay {
          position: absolute; inset: 0; z-index: 20;
          display: flex; align-items: flex-start; justify-content: center;
          padding-top: 160px;
          pointer-events: none;
        }
        .poster-sold-stamp {
          border: 8px solid #dc2626; border-radius: 20px; padding: 20px 60px;
          transform: rotate(-12deg);
          background: rgba(255, 255, 255, 0.2);
        }
        .poster-sold-stamp span {
          font-size: 72px; font-weight: 900; color: #dc2626; letter-spacing: 12px;
          text-transform: uppercase;
        }
        .poster-sold-price {
          position: absolute; top: 24px; right: 32px; z-index: 25;
          background: #dc2626; color: #fff; font-size: 24px; font-weight: 900;
          padding: 10px 28px; border-radius: 12px;
        }

      `}</style>

      <div className="controls">
        <label>Judul:</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
        <label>Badge:</label>
        <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="contoh: TERMURAH" />
        <label>Harga (langsung):</label>
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="kosongin = auto" style={{ width: 120 }} />
        <label>Rate Income Potensi/1B (rb):</label>
        <input value={ratePerB} onChange={(e) => setRatePerB(e.target.value)} placeholder="" style={{ width: 50 }} />
        <label>Rate Income Aktif/1B (rb):</label>
        <input value={rateIncomeAktifPerB} onChange={(e) => setRateIncomeAktifPerB(e.target.value)} placeholder="" style={{ width: 50 }} />
        <label>Rate Speed/1B (rb):</label>
        <input value={rateSpeedPerB} onChange={(e) => setRateSpeedPerB(e.target.value)} placeholder="" style={{ width: 50 }} />
        <label>Rate Mutasi/token (rb):</label>
        <input value={rateMutasiPerUnit} onChange={(e) => setRateMutasiPerUnit(e.target.value)} placeholder="" style={{ width: 50 }} />
        <label>Rate Scramble/token (rb):</label>
        <input value={rateScramblePerUnit} onChange={(e) => setRateScramblePerUnit(e.target.value)} placeholder="" style={{ width: 50 }} />
        <label>Rate Nitro/token (rb):</label>
        <input value={rateNitroPerUnit} onChange={(e) => setRateNitroPerUnit(e.target.value)} placeholder="" style={{ width: 50 }} />
        <label>Owner:</label>
        <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="nama Facebook" />
        <label>Checklist:</label>
        <input value={checklist} onChange={(e) => setChecklist(e.target.value)} placeholder="Data Polos, No Topi, No Sum" style={{ width: 280 }} />
        <button className="dlbtn" onClick={downloadPoster} disabled={downloading}>
          {downloading ? "..." : "Download Full"}
        </button>
        <button className="dlbtn" style={{ background: "#3b82f6" }} onClick={downloadTop} disabled={downloading}>
          Download Top
        </button>
        <button className="dlbtn" style={{ background: "#3b82f6" }} onClick={downloadBottom} disabled={downloading}>
          Download Bottom
        </button>
        {!isSold && (
          <button
            className="dlbtn"
            style={{ background: savedPrice ? "#22c55e" : "#8b5cf6", color: "#fff" }}
            onClick={savePriceToCatalog}
            disabled={savingPrice || savedPrice}
          >
            {savingPrice ? "Menyimpan..." : savedPrice ? "Tersimpan!" : "Set Harga ke Katalog"}
          </button>
        )}
        {isSold && (
          <>
            <button
              className="dlbtn"
              style={{ background: "#f59e0b", color: "#1a1030" }}
              onClick={() => { setEditPriceVal(String(soldPrice)); setEditPriceOpen(true); }}
            >
              Edit Harga
            </button>
            <button
              className="dlbtn"
              style={{ background: "#ef4444", color: "#fff" }}
              onClick={unsoldAccount}
              disabled={unsoldLoading}
            >
              {unsoldLoading ? "..." : "Kembalikan ke Katalog"}
            </button>
          </>
        )}
      </div>

      <div className="poster-wrap">
        <div className={`poster ${isSold ? "poster-sold" : ""}`} ref={posterRef} style={{ position: "relative" }}>
          {isSold && (
            <div className="poster-sold-overlay">
              <div className="poster-sold-stamp">
                <span>SOLD</span>
              </div>
            </div>
          )}
          {/* TOP HALF */}
          <div className="poster-top" ref={topRef} style={{ width: "100%", display: "flex", flexWrap: "wrap", gap: 16, background: "#DFE7F0", padding: "32px 32px 24px" }}>
          {/* LEFT COLUMN */}
          <div className="left">
            <div className="poster-title">{title}</div>
            <div className="top-badges">
              {badge && <span className="badge-pill">{badge}</span>}
              {checklist.trim() && checklist.split(",").map((s) => s.trim()).filter(Boolean).map((item, i) => (
                <span key={i} className="detail-pill">
                  <svg viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2 6L5 9L10 3" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {item}
                </span>
              ))}
            </div>

            <div className="stat-grid">
              {statItems.map((s, i) => (
                <div key={i} className={`stat-cell${s.accent ? ` ${s.accent}-cell-stat` : ""}`}>
                  <div className="slabel">{s.label}</div>
                  <div className="sval">{s.value}</div>
                </div>
              ))}
            </div>

            {topPicks.length > 0 && (
              <div className="top3">
                {topPicks.map((p, i) => {
                  const isGrowing = growingEggKeys.has(petKey(p));
                  const isEgg = eggKeys.has(petKey(p));
                  const rarity = petRarity(p.category, iconIdx);
                  return (
                    <div key={i} className="pick-card">
                      {isGrowing ? <span className="pick-growing-badge">GROWING</span> : isEgg && <span className="pick-egg-badge">EGG</span>}
                      {rarity && (
                        <span
                          className={`pick-rarity-badge ${isEgg ? "" : "pick-rarity-solo"}`}
                          style={rarityBadgeStyle(rarity)}
                        >
                          {rarity}
                        </span>
                      )}
                      <div className="pick-icon-wrap"><PetIcon pet={p} size={120} /></div>
                      <div className="pname">{p.name || displayName(p.category)}</div>
                      <div className="prate">{fmtRate(p.rate)}</div>
                      {p.weight ? <div className="pweight">{fmtWeight(p.weight)}</div> : null}
                      {p.mutations && p.mutations.length > 0 && (
                        <div className="pmut" style={mutTextStyle(p.mutations[0])}>
                          {p.mutations.map((m) => mutDisplayName(m)).join(" + ")}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {featured && (() => {
              const isFeaturedGrowing = growingEggKeys.has(petKey(featured));
              const isFeaturedEgg = eggKeys.has(petKey(featured));
              const featuredRarity = petRarity(featured.category, iconIdx);
              return (
              <div className="featured-box">
                <div className="featured-ribbon">TOP PET</div>
                {isFeaturedGrowing ? (
                  <span className="growing-badge featured-egg-badge">GROWING</span>
                ) : isFeaturedEgg && (
                  <span className="egg-badge featured-egg-badge">EGG</span>
                )}
                {featuredRarity && (
                  <span
                    className={`featured-rarity-badge ${isFeaturedEgg ? "" : "featured-rarity-solo"}`}
                    style={rarityBadgeStyle(featuredRarity)}
                  >
                    {featuredRarity}
                  </span>
                )}
                <div className="featured-content">
                  <div className="featured-text">
                    {featured.mutations && featured.mutations.length > 0 && (
                      <div className="featured-mut" style={mutTextStyle(featured.mutations[0])}>
                        {featured.mutations.map((m) => mutDisplayName(m)).join(" + ")}
                      </div>
                    )}
                    <div className="featured-name">{(featured.name || displayName(featured.category)).toUpperCase()}</div>
                    <div className="featured-rate">{fmtRate(featured.rate)}</div>
                    {featured.weight ? <div className="featured-weight">{fmtWeight(featured.weight)}</div> : null}
                  </div>
                  <div className="featured-icon-wrap"><PetIcon pet={featured} size={160} /></div>
                </div>
              </div>
              );
            })()}



          </div>

          {/* RIGHT COLUMN */}
          <div className="right">
            <div className="right-header">
              <div style={{ width: 18, height: 18, background: "#1e293b", borderRadius: "50%" }} />
              <div className="count">{activePetsSorted.length}/{activeLimit} ACTIVE</div>
              <div className="equip-badge">EQUIP BEST</div>
            </div>

            {rightPanelShown.length > 0 ? (
              <div className="pet-list">
                {rightPanelShown.map((p, i) => {
                  const rowRarity = petRarity(p.category, iconIdx);
                  return (
                  <div key={i} className="pet-row">
                    <PetIcon pet={p} size={48} />
                    <div className="pet-info">
                      <div className="piname">{p.name || displayName(p.category)}</div>
                      <div className="pirate">{fmtRate(p.rate)}</div>
                      {p.weight ? <div className="piweight">{fmtWeight(p.weight)}</div> : null}
                      {(growingEggKeys.has(petKey(p)) || eggKeys.has(petKey(p)) || rowRarity || (p.mutations && p.mutations.length > 0)) && (
                        <div className="pet-badges">
                          {growingEggKeys.has(petKey(p)) ? <span className="growing-badge">GROWING</span> : eggKeys.has(petKey(p)) && <span className="egg-badge">EGG</span>}
                          {rowRarity && (
                            <span className="rarity-badge" style={rarityBadgeStyle(rowRarity)}>{rowRarity}</span>
                          )}
                          {p.mutations && p.mutations.length > 0 && (
                            <div className="mut-tag" style={mutBadgeStyle(p.mutations[0])}>
                              {p.mutations.map((m) => mutDisplayName(m)).join(" + ")}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="pet-list" style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
                No active / notable pets
              </div>
            )}



          </div>
          </div>{/* END TOP HALF */}

          {/* BOTTOM HALF */}
          <div className="poster-bottom-half" ref={bottomRef} style={{ width: "100%", background: "#DFE7F0", padding: "24px 32px 32px" }}>
          {divineAll.length > 0 && (
            <div className="poster-divine-full">
              <div className="section-header" style={{ background: "#fefce8", color: "#a16207" }}>EGG / PET DIVINE ({divineAll.length})</div>
              <div className="divine-grid">
                {divineAll.sort((a, b) => (b.rate || 0) - (a.rate || 0)).map((p, i) => {
                  const isEgg = eggKeys.has(petKey(p)) || growingEggKeys.has(petKey(p));
                  return (
                    <div key={i} className="egg-cell" style={{ borderColor: "#ca8a04" }}>
                      <PetIcon pet={p} size={56} />
                      <div style={{ minWidth: 0, overflow: "hidden" }}>
                        <div className="ename">{p.name || displayName(p.category)}</div>
                        {p.rate ? <div className="erate">{fmtRate(p.rate)}</div> : null}
                        {isEgg && <span className="egg-badge">EGG</span>}
                        {p.mutations && p.mutations.length > 0 && (
                          <div style={{ display: "flex", gap: 3, marginTop: 2, flexWrap: "wrap" }}>
                            {p.mutations.map((m, mi) => (
                              <span key={mi} className="mut-tag" style={{ ...mutBadgeStyle(m), fontSize: 8, padding: "1px 6px" }}>
                                {mutDisplayName(m)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mutPetsFlat.length > 0 && (
            <div className="poster-divine-full">
              <div className="section-header">OTHER MUTATED PETS</div>
              <div className="mut-grid">
                {mutPetsFlat.map((p, i) => (
                  <div key={i} className="mut-cell">
                    <PetIcon pet={p} size={56} />
                    <div style={{ minWidth: 0, overflow: "hidden" }}>
                      <div className="mrate">{fmtRate(p.rate)}</div>
                      <div className="mname">{p.name || displayName(p.category)}</div>
                      {p.weight ? <div className="mweight">{fmtWeight(p.weight)}</div> : null}
                      {p.mutations && p.mutations.length > 0 && (
                        <div style={{ display: "flex", gap: 3, marginTop: 2, flexWrap: "wrap" }}>
                          {p.mutations.map((m, mi) => (
                            <span key={mi} className="mut-tag" style={{ ...mutBadgeStyle(m), fontSize: 8, padding: "1px 6px" }}>
                              {mutDisplayName(m)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(growingEggsRemaining.length > 0 || backpackEggsRemaining.length > 0) && (
            <div className="poster-bottom">
              {growingEggsRemaining.length > 0 && (
                <div className="egg-section">
                  <div className="section-header">GROWING EGGS</div>
                  <div className="egg-grid">
                    {growingEggsRemaining.slice(0, 9).map((e, i) => (
                      <div key={i} className="egg-cell">
                        <PetIcon pet={e} size={70} />
                        <div style={{ minWidth: 0, overflow: "hidden" }}>
                          <div className="ename">
                            {e.mutations && e.mutations.length > 0
                              ? e.mutations.map((m) => mutDisplayName(m)).join(" + ") + " " + displayName(e.category)
                              : displayName(e.category)}
                          </div>
                          {e.ready ? (
                            <div className="erate">SIAP MENETAS!</div>
                          ) : (
                            <div className="etime">{fmtDuration(e.remainingSeconds)}</div>
                          )}
                          {e.rate ? <div className="erate">{fmtRate(e.rate)}</div> : null}
                          {e.weight ? <div className="eweight">{fmtWeight(e.weight)}</div> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {backpackEggsRemaining.length > 0 && (
                <div className="egg-section">
                  <div className="section-header">EGGS IN BAG (NOT PLACED)</div>
                  <div className="egg-grid">
                    {backpackEggsRemaining.slice(0, 9).map((e, i) => (
                      <div key={i} className="egg-cell">
                        <PetIcon pet={e} size={70} />
                        <div style={{ minWidth: 0, overflow: "hidden" }}>
                          <div className="ename">
                            {e.mutations && e.mutations.length > 0
                              ? e.mutations.map((m) => mutDisplayName(m)).join(" + ") + " " + displayName(e.category)
                              : displayName(e.category)}
                          </div>
                          {e.rate ? <div className="erate">{fmtRate(e.rate)}</div> : null}
                          {e.weight ? <div className="eweight">{fmtWeight(e.weight)}</div> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          </div>{/* END BOTTOM HALF */}

          {owner.trim() && (
            <div className="watermark-layer">
              <div className="watermark-text">{owner}</div>
            </div>
          )}

          {initials && <div className="account-tag">{initials}</div>}
        </div>
      </div>

      {editPriceOpen && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 200,
          display: "flex", alignItems: "center", justifyContent: "center",
        }} onClick={() => !editPriceLoading && setEditPriceOpen(false)}>
          <div style={{
            background: "#14141f", border: "1px solid #262636", borderRadius: 16,
            padding: 28, width: 380, maxWidth: "90vw",
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#e8e8f0", marginBottom: 6 }}>Edit Harga Terjual</div>
            <div style={{ color: "#8b8ba3", fontSize: 12, marginBottom: 20 }}>Akun: <strong>{accountName}</strong></div>
            <div style={{ color: "#8b8ba3", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Harga (Rupiah)</div>
            <input
              type="number"
              value={editPriceVal}
              onChange={(e) => setEditPriceVal(e.target.value)}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") updateSoldPrice(); }}
              style={{
                width: "100%", background: "#0b0b12", color: "#e8e8f0", border: "1px solid #262636",
                borderRadius: 8, padding: "10px 14px", fontSize: 16, fontWeight: 700, marginBottom: 16,
              }}
            />
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => setEditPriceOpen(false)}
                disabled={editPriceLoading}
                style={{ flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 800, cursor: "pointer", border: "none", background: "#262636", color: "#e8e8f0" }}
              >Batal</button>
              <button
                onClick={updateSoldPrice}
                disabled={editPriceLoading}
                style={{ flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 800, cursor: "pointer", border: "none", background: "#f59e0b", color: "#1a1030" }}
              >{editPriceLoading ? "..." : "Simpan"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
