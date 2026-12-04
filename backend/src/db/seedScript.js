require('dotenv').config();
const store = require('./store');

(async () => {
  const result = await store.seedAll(true);
  console.log('Seed completed:', result);
  process.exit(0);
})();
