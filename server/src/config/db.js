const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connect to MongoDB using MONGODB_URI, or fall back to an in-memory
 * MongoDB instance when USE_MEMORY_DB is enabled or no URI is provided.
 */
async function connectDB(uri) {
  let targetUri = uri || process.env.MONGODB_URI;

  if (!targetUri && (process.env.USE_MEMORY_DB === 'true' || process.env.NODE_ENV !== 'production')) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    targetUri = memoryServer.getUri();
    console.log('Connected to in-memory MongoDB instance');
  }

  if (!targetUri) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(targetUri);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
