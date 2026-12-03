import "dotenv/config";

export const config = {
  puerto: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? "mongodb://localhost:27017/cine",
};
