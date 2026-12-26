import { sandbox } from "./sandbox";
const { close } = await sandbox();
const port = Number(process.env.DEMO_PORT || 4176);
process.env.SERVE_WEB = "1";
process.env.BASE_URL = "http://127.0.0.1:" + port;
const { createApp } = await import("../server/index");
const app = await createApp();
const server = app.listen(port, "127.0.0.1", () => {
  console.log(
    "Tend demo at",
    process.env.BASE_URL,
    "— register with fictional details. Data disappears on exit.",
  );
});
function stop() {
  server.close(async () => {
    await close();
    process.exit(0);
  });
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
