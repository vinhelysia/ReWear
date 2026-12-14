import { createServer } from "vite";

export default async function startServer() {
  const server = await createServer({
    server: { host: "127.0.0.1", port: 4178, strictPort: true },
  });
  await server.listen();
  const demo = await createServer({ mode: "demo", cacheDir: "node_modules/.vite-demo-test",
    server: { host: "127.0.0.1", port: 4180, strictPort: true } });
  try { await demo.listen(); }
  catch (error) { await server.close(); throw error; }
  return async () => { await Promise.all([server.close(), demo.close()]); };
}
