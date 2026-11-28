// Full data of an issued contract — everything the printed Tajeer contract shows (rent status, damage sketch, rental
// policy text, add-ons with prices, authorized / extra driver, dates, branches, payment split…).
//
// BOOKINGS only holds the list-row fields, so the new-contract flow saves a snapshot here when the contract is issued and the
// contract's details page reads it back for its preview. In-memory + localStorage (same mock-store approach as lib/handover.ts)
// until the backend exists.

import type { ContractPreviewProps } from "@/components/shared/ContractPreview";

export type ContractSnapshot = Omit<ContractPreviewProps, "ar" | "TAJEER_LOOKUPS" | "tajeerResponse" | "contractStep">;

const STORAGE_KEY = "mk_contract_snapshots_v1";
const SNAPSHOTS: Record<string, ContractSnapshot> = {};
let loaded = false;

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) Object.assign(SNAPSHOTS, JSON.parse(raw));
  } catch { /* storage unavailable or corrupt — start empty */ }
}

export function saveContractSnapshot(contractId: string, snapshot: ContractSnapshot) {
  load();
  SNAPSHOTS[contractId] = snapshot;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SNAPSHOTS));
  } catch { /* quota / unavailable — the in-memory copy still serves this session */ }
}

export function getContractSnapshot(contractId: string): ContractSnapshot | undefined {
  load();
  return SNAPSHOTS[contractId];
}
