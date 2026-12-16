import { buildApp } from "./app";
import { env } from "./env";

buildApp()
  .then((app) => app.listen({ port: env.PORT, host: env.HOST }))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
