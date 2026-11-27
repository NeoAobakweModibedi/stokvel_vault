import { Droplets, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";
import { demoTokenAbi } from "../contracts/abis";
import { Addr, PageHeader } from "../components/ui";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { getProvider, useWallet, walletLabel } from "../hooks/useWallet";
import { NETWORKS, type NetworkKey } from "../lib/config";
import { fmtToken } from "../lib/format";

export default function SettingsPage() {
  const { account, connect, disconnect, walletChainId, networkKey, setNetworkKey, switchWalletToNetwork, wrongNetwork } = useWallet();
  const { deployment, token } = useVaultData();
  const { send } = useTx();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const net = NETWORKS[networkKey];

  async function faucet() {
    if (!deployment.token) return;
    setBusy(true);
    try { await send("Claim demo tokens (faucet)", { address: deployment.token, abi: demoTokenAbi, functionName: "faucet" }); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Wallet & network" subtitle="Connect OKX Wallet, pick the network and grab test tokens. Nothing here uses real money." />

      <div className="card space-y-3 p-5">
        <h2 className="font-bold">Wallet</h2>
        <div className="text-sm text-navy-600">Detected: <b className="text-navy-900">{walletLabel()}</b>{!window.okxwallet && " (install OKX Wallet for the intended experience)"}</div>
        {account ? (
          <>
            <div className="text-sm">Address: <Addr address={account} me={account} /> <span className="break-all font-mono text-xs text-navy-600">{account}</span></div>
            <div className="text-sm text-navy-600">Wallet chain id: {walletChainId ?? "unknown"} {wrongNetwork && <b className="text-gold-600">(not the app's network)</b>}</div>
            <button className="btn-secondary" onClick={disconnect}>Disconnect from this site</button>
          </>
        ) : (
          <button className="btn-primary" onClick={connect}>Connect {getProvider() ? walletLabel() : "wallet"}</button>
        )}
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="font-bold">Network</h2>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(NETWORKS) as NetworkKey[]).map((k) => (
            <button key={k} className={k === networkKey ? "btn-primary" : "btn-secondary"} onClick={() => setNetworkKey(k)}>{NETWORKS[k].label}</button>
          ))}
        </div>
        <div className="text-sm text-navy-600">Chain id {net.chain.id} · RPC <span className="font-mono text-xs">{net.rpc}</span></div>
        <button className="btn-gold" disabled={!account} onClick={async () => { setErr(""); try { await switchWalletToNetwork(networkKey); } catch (e: any) { setErr(e?.message ?? "Could not switch network"); } }}>
          Switch wallet to {net.chain.name}
        </button>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {net.faucetUrl && <a className="inline-flex items-center gap-1 text-sm text-emerald-700 hover:underline" href={net.faucetUrl} target="_blank" rel="noreferrer">Get test AVAX for gas <ExternalLink className="h-3 w-3" /></a>}
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="font-bold">Demo token & contracts</h2>
        <div className="text-sm">Your balance: <b>{fmtToken(token.balance)} {token.symbol}</b></div>
        <button className="btn-primary" disabled={!account || !deployment.token || busy} onClick={faucet}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Droplets className="h-4 w-4" />} Get 5,000 test tokens
        </button>
        <dl className="space-y-1 pt-2 text-sm">
          <div className="flex flex-wrap gap-2"><dt className="w-28 text-navy-600">StokvelVault</dt><dd>{deployment.vault ? <Addr address={deployment.vault} /> : "not configured"}</dd></div>
          <div className="flex flex-wrap gap-2"><dt className="w-28 text-navy-600">Demo token</dt><dd>{deployment.token ? <Addr address={deployment.token} /> : "not configured"}</dd></div>
        </dl>
      </div>
    </div>
  );
}
