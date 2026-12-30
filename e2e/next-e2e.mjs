// Lokalni produkcijski zagon iz izolirane kopije, brez razvojnega dotenv.
export default {
  transpilePackages: ["backend"],
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg", "better-auth"],
  experimental: { cpus: 2 },
};
