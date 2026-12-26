require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const Resource = require('./models/Resource');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDB();
  await Resource.syncIndexes();

  app.listen(PORT, () => {
    console.log(`PeerDesk API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
