import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatUsdc(stroops: string | number | bigint | undefined | null): string {
  if (stroops === undefined || stroops === null || stroops === "") return "0.00";
  const num = Number(stroops);
  if (!Number.isFinite(num)) return "0.00";
  return (num / 1e7).toFixed(2);
}

export function shortAddr(addr: string | undefined | null, chars = 6): string {
  if (!addr) return "";
  if (addr.length <= chars * 2 + 3) return addr;
  return `${addr.slice(0, chars)}...${addr.slice(-chars)}`;
}

export function formatTimestamp(ts: string | number | undefined | null): string {
  if (!ts) return "—";
  const date = typeof ts === "number" ? new Date(ts * 1000) : new Date(ts);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatExpiry(expirySec: string | number | undefined | null): string {
  if (!expirySec || Number(expirySec) === 0) return "No expiry";
  const ms = Number(expirySec) * 1000;
  const diff = ms - Date.now();
  if (diff <= 0) return "Expired";
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 24) return `${hours}h left`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h left`;
}

export function stellarExpertTxUrl(txHash: string, network: "testnet" | "mainnet" = "testnet"): string {
  const net = network === "mainnet" ? "public" : "testnet";
  return `https://stellar.expert/explorer/${net}/tx/${txHash}`;
}

export function stellarExpertAccountUrl(address: string, network: "testnet" | "mainnet" = "testnet"): string {
  const net = network === "mainnet" ? "public" : "testnet";
  return `https://stellar.expert/explorer/${net}/account/${address}`;
}
