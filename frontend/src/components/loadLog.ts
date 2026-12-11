import { DefaultLoadingManager as M } from "three";

if (typeof window !== "undefined") {
  const t0 = performance.now();
  const started = new Map<string, number>();
  const done: { file: string; sec: number; at: number }[] = [];
  const origStart = M.itemStart.bind(M);
  M.itemStart = (url: string) => { started.set(url, performance.now()); origStart(url); };
  M.onProgress = (url: string) => {
    const now = performance.now();
    done.push({
      file: url.startsWith("blob:") ? "(embedded texture)" : url.split("/").slice(-2).join("/"),
      sec: +((now - (started.get(url) ?? now)) / 1000).toFixed(1),
      at: +((now - t0) / 1000).toFixed(1),
    });
  };
  M.onLoad = () => {
    console.log("[load] finished at", ((performance.now() - t0) / 1000).toFixed(1), "s | items:", done.length);
    console.table([...done].sort((a, b) => b.sec - a.sec).slice(0, 15));
  };
}
