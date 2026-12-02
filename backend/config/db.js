import mongoose from "mongoose";
import dns from "node:dns";

let connectionPromise = null;

function configureMongoDns() {
  const servers = process.env.MONGODB_DNS_SERVERS
    ?.split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  if (!servers?.length) return;

  try {
    dns.setServers(servers);

    console.log(
      `MongoDB DNS resolver override enabled (${servers.length} servers).`
    );
  } catch (error) {
    throw new Error(
      `MONGODB_DNS_SERVERS is invalid: ${error.message}`
    );
  }
}

export async function connectDatabase() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured.");
  }

  // Reuse an existing database connection
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Reuse an ongoing connection attempt
  if (connectionPromise) {
    return connectionPromise;
  }

  mongoose.set("strictQuery", true);

  configureMongoDns();

  connectionPromise = mongoose
    .connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      dbName: "habit-tracker",

      // Limit connections per serverless instance
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 60000,
    })
    .then(() => {
      console.log("MongoDB connected successfully.");

      return mongoose.connection;
    })
    .catch((error) => {
      if (
        /querySrv.*ECONNREFUSED/i.test(error.message) &&
        !process.env.MONGODB_DNS_SERVERS
      ) {
        error.message +=
          " Check your DNS resolver or MONGODB_DNS_SERVERS configuration.";
      }

      throw error;
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
}