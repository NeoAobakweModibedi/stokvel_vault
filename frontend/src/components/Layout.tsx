import { NavLink, Outlet } from "react-router-dom";
import { ArrowLeftRight, CheckCircle2, History, LayoutDashboard, Loader2, PiggyBank, PlusCircle, Settings, ShieldCheck, Wallet, X, XCircle, Handshake } from "lucide-react";
import { getProvider, useWallet, walletLabel } from "../hooks/useWallet";
import { useTx } from "../hooks/useTx";
import { useVaultData } from "../hooks/useVaultData";
import { NETWORKS } from "../lib/config";
import { shortAddr } from "../lib/format";
import { TxHash } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/groups", label: "Groups", icon: Handshake },
  { to: "/create", label: "Create Group", icon: PlusCircle },
  { to: "/contributions", label: "Contributions", icon: PiggyBank },
  { to: "/payouts", label: "Payouts", icon: ArrowLeftRight },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Wallet & Network", icon: Settings },
];

export function WalletButton() {
  const { account, connect, connecting, disconnect } = useWallet();
  if (account)
    return (
      <button className="btn-secondary" onClick={disconnect} title="Disconnect (this site only)">
        <span className="h-2 w-2 rounded-full bg-emerald-500" /> {shortAddr(account)}
      </button>
    );
  return (
    <button className="btn-primary" onClick={connect} disabled={connecting}>
      {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
      Connect {getProvider() ? walletLabel() : "wallet"}
    </button>
  );
}

function TxToasts() {
  const { items, dismiss } = useTx();
  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} className="card fade-up flex items-start gap-3 p-3.5">
          <div className="mt-0.5">
            {t.status === "success" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : t.status === "error" ? <XCircle className="h-5 w-5 text-red-600" /> : <Loader2 className="h-5 w-5 animate-spin text-gold-500" />}
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-semibold">{t.label}</div>
            <div className="text-xs text-navy-600">
              {t.status === "wallet" && "Waiting for wallet confirmation…"}
              {t.status === "pending" && "Submitted. Waiting for the network to confirm…"}
              {t.status === "success" && "Confirmed on-chain."}
              {t.status === "error" && t.error}
            </div>
            {t.hash && <div className="mt-1"><TxHash hash={t.hash} /></div>}
          </div>
          <button onClick={() => dismiss(t.id)} className="text-navy-400 hover:text-navy-900"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}

export default function Layout() {
  const { networkKey, wrongNetwork, switchWalletToNetwork, error } = useWallet();
  const { deployed, error: dataError } = useVaultData();
  const net = NETWORKS[networkKey];
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-navy-100 bg-white lg:block">
        <div className="sticky top-0 flex h-screen flex-col p-5">
          <div className="mb-8 flex items-center gap-2.5">
            <span className="rounded-xl bg-emerald-600 p-2 text-white"><ShieldCheck className="h-5 w-5" /></span>
            <div>
              <div className="text-lg font-bold leading-tight">Stokvel Vault</div>
              <div className="text-[11px] font-medium text-gold-600">Everyone can verify</div>
            </div>
          </div>
          <nav className="flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? "bg-emerald-50 text-emerald-700" : "text-navy-600 hover:bg-navy-50"}`}>
                <Icon className="h-4 w-4" /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto rounded-xl bg-gold-50 p-3 text-xs text-gold-600">Prototype · test tokens only · {net.label}</div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-navy-100 bg-white/90 px-4 py-3 backdrop-blur sm:px-8">
          <div className="flex items-center gap-2 lg:hidden"><ShieldCheck className="h-5 w-5 text-emerald-600" /><span className="font-bold">Stokvel Vault</span></div>
          <div className="hidden text-sm text-navy-600 lg:block">Your stokvel's money. Your group's rules. Everyone can verify.</div>
          <WalletButton />
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-navy-100 bg-white px-3 py-2 lg:hidden">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${isActive ? "bg-emerald-50 text-emerald-700" : "text-navy-600"}`}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </NavLink>
          ))}
        </nav>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {wrongNetwork && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gold-50 p-3 text-sm text-gold-600">
              <span>Your wallet is on a different network. This app is using <b>{net.label}</b>.</span>
              <button className="btn-gold !py-1.5" onClick={() => switchWalletToNetwork(networkKey).catch(() => {})}>Switch wallet to {net.chain.name}</button>
            </div>
          )}
          {!deployed && (
            <div className="mb-4 rounded-xl bg-gold-50 p-3 text-sm text-gold-600">
              No contracts configured for <b>{net.label}</b>. Run <code>npm run deploy:{networkKey === "fuji" ? "fuji" : "local"}</code> then <code>npm run export:frontend</code> in the repo root, or set VITE_VAULT_ADDRESS_* in <code>frontend/.env</code>.
            </div>
          )}
          {dataError && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Could not read the chain: {dataError}</div>}
          <Outlet />
        </main>
      </div>
      <TxToasts />
    </div>
  );
}
