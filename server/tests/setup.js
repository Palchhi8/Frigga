require('dotenv').config({ quiet: true });
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const mongoose = require('mongoose');

jest.setTimeout(15000);

beforeAll(async () => {
  if (!process.env.MONGO_URI_TEST || process.env.MONGO_URI_TEST === process.env.MONGO_URI) {
    throw new Error(
      'MONGO_URI_TEST must be set and different from MONGO_URI so tests never touch real data'
    );
  }
  await mongoose.connect(process.env.MONGO_URI_TEST);
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.connection.close();
});
