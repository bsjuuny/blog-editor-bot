module.exports = {
  apps: [
    // Next.js 서버 (크론 잡은 scheduler.mjs로 이전 — windowsHide 보장)
    {
      name: "blog-editor-bot",
      script: "node_modules/next/dist/bin/next",
      // 이 PC 안에서만 접속을 받는다. 외부(터널)는 같은 PC에서 넘겨준다.
      args: "start -H 127.0.0.1",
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
