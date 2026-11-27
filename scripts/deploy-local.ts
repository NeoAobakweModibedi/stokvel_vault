import { deployAll } from "./lib/deploy";

deployAll("localhost").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
