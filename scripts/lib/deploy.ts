import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";

export async function deployAll(networkLabel: "localhost" | "fuji") {
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployer account. Set DEPLOYER_PRIVATE_KEY in .env for Fuji.");

  const net = await ethers.provider.getNetwork();
  console.log(`Network: ${network.name} (chainId ${net.chainId})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance:  ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} native`);

  const token = await ethers.deployContract("DemoToken", [deployer.address]);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log(`DemoToken:    ${tokenAddress}`);

  const vault = await ethers.deployContract("StokvelVault", [tokenAddress]);
  await vault.waitForDeployment();
  const vaultAddress = await vault.getAddress();
  const receipt = await vault.deploymentTransaction()?.wait();
  console.log(`StokvelVault: ${vaultAddress}`);

  // Seed deployer + optional demo wallets with test tokens
  const seed = ethers.parseEther("50000");
  await (await token.mint(deployer.address, seed)).wait();
  const extra = (process.env.DEMO_RECIPIENTS || "").split(",").map((a) => a.trim()).filter(Boolean);
  for (const addr of extra) {
    await (await token.mint(addr, ethers.parseEther("5000"))).wait();
    console.log(`Seeded 5,000 tZAR to ${addr}`);
  }

  const out = {
    network: networkLabel,
    chainId: Number(net.chainId),
    deployer: deployer.address,
    tokenAddress,
    vaultAddress,
    deployBlock: receipt?.blockNumber ?? 0,
    deployedAt: new Date().toISOString(),
  };
  const dir = path.join(__dirname, "..", "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${networkLabel}.json`), JSON.stringify(out, null, 2));
  console.log(`\nSaved deployments/${networkLabel}.json\nNext: npm run export:frontend`);
  return out;
}
