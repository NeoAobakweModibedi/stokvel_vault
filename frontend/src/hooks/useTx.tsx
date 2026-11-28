import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { createWalletClient, custom, type Abi, type Address, type Hash } from "viem";
import { NETWORKS } from "../lib/config";
import { explainError } from "../lib/errors";
import { getProvider, useWallet } from "./useWallet";

export interface TxItem {
  id: number;
  label: string;
  status: "wallet" | "pending" | "success" | "error";
  hash?: Hash;
  error?: string;
}

export interface ContractCall {
  address: Address;
  abi: Abi | readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
}

interface TxCtx {
  items: TxItem[];
  /** Simulates, asks the wallet to sign, submits to the chain and waits for the receipt. Resolves true on success. */
  send: (label: string, call: ContractCall) => Promise<boolean>;
  dismiss: (id: number) => void;
}

const Ctx = createContext<TxCtx | null>(null);

export function TxProvider({ children }: { children: ReactNode }) {
  const { account, walletChainId, networkKey, publicClient, switchWalletToNetwork } = useWallet();
  const [items, setItems] = useState<TxItem[]>([]);
  const counter = useRef(0);

  const patch = (id: number, p: Partial<TxItem>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);

  const send = useCallback(
    async (label: string, call: ContractCall) => {
      const id = ++counter.current;
      setItems((xs) => [...xs.slice(-4), { id, label, status: "wallet" }]);
      try {
        const provider = getProvider();
        if (!provider || !account) throw new Error("Connect your wallet first.");
        const net = NETWORKS[networkKey];
        if (walletChainId !== net.chain.id) await switchWalletToNetwork(networkKey);

        // Simulating first surfaces the contract's own revert reason (e.g. ApprovalThresholdNotMet) before any gas is spent.
        const { request } = await publicClient.simulateContract({ ...(call as any), account });
        const walletClient = createWalletClient({ account, chain: net.chain, transport: custom(provider) });
        const writeRequest = networkKey === "localhost"
          ? {
              ...request,
              nonce: await publicClient.getTransactionCount({ address: account, blockTag: "pending" }),
            }
          : request;
        const hash = await walletClient.writeContract(writeRequest as any);
        patch(id, { status: "pending", hash });

        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error("Transaction reverted on-chain.");
        patch(id, { status: "success" });
        window.dispatchEvent(new Event("stokvel:tx"));
        return true;
      } catch (e) {
        patch(id, { status: "error", error: explainError(e) });
        return false;
      }
    },
    [account, walletChainId, networkKey, publicClient, switchWalletToNetwork]
  );

  return <Ctx.Provider value={{ items, send, dismiss }}>{children}</Ctx.Provider>;
}

export function useTx() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTx outside TxProvider");
  return c;
}
