module.exports = {
  apps: [
    // Next.js 서버 (크론 잡은 scheduler.mjs로 이전 — windowsHide 보장)
    {
      name: "blog-editor-bot",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      cwd: "C:\\github\\blog-editor-bot",
      watch: false,
      windowsHide: true,
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};
