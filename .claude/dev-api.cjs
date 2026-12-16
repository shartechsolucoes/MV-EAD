// API local: segredo de login aleatório a cada início (igual ao launch.json).
const env = {
  ...process.env,
  JWT_SECRET: process.env.JWT_SECRET || require("crypto").randomBytes(32).toString("hex"),
  CORS_ORIGIN: "http://localhost:3000,http://localhost:5173",
};
require("child_process").spawn("npm", ["--prefix", "ead-api", "run", "dev"], { stdio: "inherit", shell: true, env });
