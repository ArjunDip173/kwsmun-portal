#!/usr/bin/env node
/** Print the first non-internal IPv4 address, or localhost. */
import os from "node:os";

for (const addrs of Object.values(os.networkInterfaces())) {
  for (const addr of addrs || []) {
    if (addr.family === "IPv4" && !addr.internal) {
      console.log(addr.address);
      process.exit(0);
    }
  }
}
console.log("localhost");
