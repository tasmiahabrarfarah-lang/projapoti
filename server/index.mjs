import { SERVER_CONFIG } from './config.mjs';
import { createProjapotiServer } from './app.mjs';

const server = createProjapotiServer();

server.listen(SERVER_CONFIG.port, () => {
  console.log(
    `Projapoti backend server listening on http://localhost:${SERVER_CONFIG.port} (${SERVER_CONFIG.nodeEnv})`
  );
});
