import mongoose from 'mongoose';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Tries to connect several times so the API survives MongoDB starting a little later.
export async function connectWithRetry(uri, { retries, delayMs }) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log(`Connected to MongoDB (attempt ${attempt}/${retries})`);
      return;
    } catch (err) {
      console.error(`MongoDB connection attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await wait(delayMs);
    }
  }
}

export async function disconnect() {
  await mongoose.disconnect();
}
