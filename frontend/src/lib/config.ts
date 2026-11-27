import { avalancheFuji, hardhat, type Chain } from "viem/chains";
import type { Address } from "viem";
import deployments from "../contracts/deployments.json";

export type NetworkKey = "fuji" | "localhost";

export interface NetworkConfig {
  key: NetworkKey;
  label: string;
  chain: Chain;
  rpc: string;
  explorer: string | null;
  faucetUrl?: string;
}

const env = import.meta.env as Record<string, string | undefined>;

export const NETWORKS: Record<NetworkKey, NetworkConfig> = {
  fuji: {
    key: "fuji",
    label: "Avalanche Fuji (testnet)",
    chain: avalancheFuji,
    rpc: env.VITE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc",
    explorer: "https://testnet.snowtrace.io",
    faucetUrl: "https://core.app/tools/testnet-faucet/?subnet=c&token=c",
  },
  localhost: {
    key: "localhost",
    label: "Local Hardhat node",
    chain: hardhat,
    rpc: env.VITE_LOCAL_RPC_URL || "http://127.0.0.1:8545",
    explorer: null,
  },
};

export interface Deployment {
  vault?: Address;
  token?: Address;
  deployBlock: bigint;
}

export function getDeployment(key: NetworkKey): Deployment {
  const d = ((deployments as Record<string, any>)[key] ?? {}) as Record<string, any>;
  const sfx = key === "fuji" ? "FUJI" : "LOCAL";
  const vault = (env[`VITE_VAULT_ADDRESS_${sfx}`] || d.vaultAddress || undefined) as Address | undefined;
  const token = (env[`VITE_TOKEN_ADDRESS_${sfx}`] || d.tokenAddress || undefined) as Address | undefined;
  const deployBlock = BigInt(env[`VITE_DEPLOY_BLOCK_${sfx}`] || d.deployBlock || 0);
  return { vault, token, deployBlock };
}

export function defaultNetwork(): NetworkKey {
  const saved = typeof localStorage !== "undefined" ? (localStorage.getItem("stokvel:network") as NetworkKey | null) : null;
  if (saved && NETWORKS[saved]) return saved;
  if (env.VITE_DEFAULT_NETWORK === "localhost" || env.VITE_DEFAULT_NETWORK === "fuji") return env.VITE_DEFAULT_NETWORK;
  if (getDeployment("fuji").vault) return "fuji";
  return "localhost";
}

export function txUrl(net: NetworkKey, hash: string) {
  const e = NETWORKS[net].explorer;
  return e ? `${e}/tx/${hash}` : null;
}
export function addressUrl(net: NetworkKey, addr: string) {
  const e = NETWORKS[net].explorer;
  return e ? `${e}/address/${addr}` : null;
}
