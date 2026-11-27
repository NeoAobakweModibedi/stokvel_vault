import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import { WalletProvider } from "./hooks/useWallet";
import { TxProvider } from "./hooks/useTx";
import { VaultDataProvider } from "./hooks/useVaultData";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <WalletProvider>
        <TxProvider>
          <VaultDataProvider>
            <App />
          </VaultDataProvider>
        </TxProvider>
      </WalletProvider>
    </HashRouter>
  </React.StrictMode>
);
