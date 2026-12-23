const app = require("./app");
const connectDB = require("./config/db");
const env = require("./config/env");

const start = async () => {
  await connectDB();
  app.listen(env.port, () => {
    console.log(`[Backend] Server running on http://localhost:${env.port}`);
  });
};

start();
