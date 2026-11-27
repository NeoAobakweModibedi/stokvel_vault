import { network } from "hardhat";
import { deployAll } from "./lib/deploy";

async function main() {
  if (network.name !== "fuji") throw new Error("Run with --network fuji (npm run deploy:fuji)");
  if (!process.env.DEPLOYER_PRIVATE_KEY) {
    throw new Error("DEPLOYER_PRIVATE_KEY missing. Copy .env.example to .env and add a funded Fuji TEST wallet key.");
  }
  const out = await deployAll("fuji");
  console.log(`\nVerify on Snowtrace: https://testnet.snowtrace.io/address/${out.vaultAddress}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
