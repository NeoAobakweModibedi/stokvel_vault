import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPublicClient, http, numberToHex, type Address, type PublicClient } from "viem";
import { NETWORKS, defaultNetwork, type NetworkKey } from "../lib/config";

declare global {
  interface Window {
    okxwallet?: any;
    ethereum?: any;
  }
}

/** OKX Wallet injects an EIP-1193 provider at window.okxwallet (docs: web3.okx.com/build/docs/sdks/chains/evm/provider).
 *  We fall back to window.ethereum only if OKX Wallet is not installed. */
export function getProvider(): any | null {
  return window.okxwallet ?? window.ethereum ?? null;
}
export function walletLabel(): string {
  return window.okxwallet ? "OKX Wallet" : window.ethereum ? "Browser wallet" : "No wallet";
}

interface WalletCtx {
  account: Address | null;
  walletChainId: number | null;
  networkKey: NetworkKey;
  setNetworkKey: (k: NetworkKey) => void;
  publicClient: PublicClient;
  wrongNetwork: boolean;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchWalletToNetwork: (k: NetworkKey) => Promise<void>;
}

const Ctx = createContext<WalletCtx | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Address | null>(null);
  const [walletChainId, setWalletChainId] = useState<number | null>(null);
  const [networkKey, setNetworkKeyState] = useState<NetworkKey>(defaultNetwork());
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publicClient = useMemo(
    () => createPublicClient({ chain: NETWORKS[networkKey].chain, transport: http(NETWORKS[networkKey].rpc) }) as PublicClient,
    [networkKey]
  );

  const setNetworkKey = useCallback((k: NetworkKey) => {
    localStorage.setItem("stokvel:network", k);
    setNetworkKeyState(k);
  }, []);

  const readChain = useCallback(async () => {
    const p = getProvider();
    if (!p) return;
    try {
      setWalletChainId(parseInt(await p.request({ method: "eth_chainId" }), 16));
    } catch {
      /* ignore */
    }
  }, []);

  // Restore an existing authorization (no popup) and subscribe to wallet events.
  useEffect(() => {
    const p = getProvider();
    if (!p) return;
    p.request({ method: "eth_accounts" })
      .then((a: string[]) => setAccount((a[0] as Address) ?? null))
      .catch(() => {});
    readChain();
    const onAccounts = (a: string[]) => setAccount((a[0] as Address) ?? null);
    const onChain = (id: string) => setWalletChainId(parseInt(id, 16));
    p.on?.("accountsChanged", onAccounts);
    p.on?.("chainChanged", onChain);
    return () => {
      p.removeListener?.("accountsChanged", onAccounts);
      p.removeListener?.("chainChanged", onChain);
    };
  }, [readChain]);

  const switchWalletToNetwork = useCallback(async (k: NetworkKey) => {
    const p = getProvider();
    if (!p) throw new Error("No wallet found. Install OKX Wallet.");
    const n = NETWORKS[k];
    try {
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: numberToHex(n.chain.id) }] });
    } catch (e: any) {
      // 4902 = chain not added to the wallet yet
      if (e?.code === 4902 || /unrecognized|not added|not been added/i.test(e?.message ?? "")) {
        await p.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: numberToHex(n.chain.id),
              chainName: n.chain.name,
              nativeCurrency: n.chain.nativeCurrency,
              rpcUrls: [n.rpc],
              blockExplorerUrls: n.explorer ? [n.explorer] : undefined,
            },
          ],
        });
      } else {
        throw e;
      }
    }
    await readChain();
  }, [readChain]);

  const connect = useCallback(async () => {
    const p = getProvider();
    setError(null);
    if (!p) {
      setError("No wallet detected. Install the OKX Wallet browser extension and refresh.");
      return;
    }
    setConnecting(true);
    try {
      const accts: string[] = await p.request({ method: "eth_requestAccounts" });
      setAccount((accts[0] as Address) ?? null);
      await readChain();
    } catch (e: any) {
      setError(e?.code === 4001 ? "Connection request rejected." : e?.message ?? "Could not connect.");
    } finally {
      setConnecting(false);
    }
  }, [readChain]);

  const disconnect = useCallback(() => setAccount(null), []);

  const wrongNetwork = !!account && walletChainId !== null && walletChainId !== NETWORKS[networkKey].chain.id;

  return (
    <Ctx.Provider
      value={{ account, walletChainId, networkKey, setNetworkKey, publicClient, wrongNetwork, connecting, error, connect, disconnect, switchWalletToNetwork }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useWallet() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useWallet outside WalletProvider");
  return c;
}
