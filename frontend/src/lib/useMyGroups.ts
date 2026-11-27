import { useMemo } from "react";
import { useVaultData } from "../hooks/useVaultData";
import { useWallet } from "../hooks/useWallet";

export function useMyGroups() {
  const { groups } = useVaultData();
  const { account } = useWallet();
  return useMemo(
    () => (account ? groups.filter((g) => g.members.some((m) => m.toLowerCase() === account.toLowerCase())) : []),
    [groups, account]
  );
}
