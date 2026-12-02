import mongoose from "mongoose";
import dns from "node:dns";

function configureMongoDns() {
  const servers = process.env.MONGODB_DNS_SERVERS
    ?.split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  if (!servers?.length) return;

  try {
    // The MongoDB driver's mongodb+srv handling uses Node's DNS resolver.
    // This opt-in override is useful when the Windows-configured resolver
    // refuses SRV records even though Atlas is otherwise reachable.
    dns.setServers(servers);
    console.log(`MongoDB DNS resolver override enabled (${servers.length} server${servers.length === 1 ? "" : "s"}).`);
  } catch (error) {
    throw new Error(`MONGODB_DNS_SERVERS is invalid: ${error.message}`);
  }
}

export async function connectDatabase() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured. Copy .env.example to .env and set it.");
  }
  mongoose.set("strictQuery", true);
  configureMongoDns();

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      // Avoid the driver's implicit "test" fallback if a runtime URI omits its path.
      dbName: "habit-tracker",
    });
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (error) {
    if (/querySrv.*ECONNREFUSED/i.test(error.message) && !process.env.MONGODB_DNS_SERVERS) {
      error.message += " Node's configured DNS resolver refused the Atlas SRV query. Set MONGODB_DNS_SERVERS to a resolver that successfully resolves the SRV record, then restart.";
    }
    throw error;
  }
}
