import { Readable } from "node:stream";
import type { Express } from "express";
import { clientAddress, takeBudget } from "./_core/requestBudget";

const ISTANBUL_PACKAGE_URL = "https://download.bbbike.org/osm/bbbike/Istanbul/Istanbul.osm.pmtiles-shortbread.zip";
const MAX_PACKAGE_BYTES = 80 * 1024 * 1024;

export function registerOfflineMapProxy(app: Express) {
  app.get("/api/offline-maps/istanbul", async (req, res) => {
    if (!takeBudget(`offline-map:${clientAddress(req)}`, 3, 60 * 60 * 1000)) {
      res.status(429).json({ error: "İndirme sınırı doldu. Bir süre sonra yeniden deneyin." });
      return;
    }
    try {
      const upstream = await fetch(ISTANBUL_PACKAGE_URL, { redirect: "follow" });
      if (!upstream.ok || !upstream.body) {
        res.status(502).json({ error: `İstanbul offline paket kaynağı ${upstream.status} döndürdü` });
        return;
      }
      const advertised = Number(upstream.headers.get("content-length") ?? 0);
      if (advertised > MAX_PACKAGE_BYTES) {
        res.status(413).json({ error: "Offline paket mobil kullanım için çok büyük" });
        return;
      }
      res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/zip");
      if (advertised > 0) res.setHeader("Content-Length", String(advertised));
      res.setHeader("Cache-Control", "public, max-age=86400");
      let received = 0;
      const stream = Readable.fromWeb(upstream.body as import("stream/web").ReadableStream<Uint8Array>);
      stream.on("data", (chunk: Buffer) => {
        received += chunk.byteLength;
        if (received > MAX_PACKAGE_BYTES) stream.destroy(new Error("package too large"));
      });
      stream.on("error", () => {
        if (!res.headersSent) res.status(502).json({ error: "İstanbul offline paketine erişilemedi" });
        else res.destroy();
      });
      stream.pipe(res);
    } catch (error) {
      console.error("[OfflineMapProxy] İstanbul paket alınamadı", error);
      if (!res.headersSent) res.status(502).json({ error: "İstanbul offline paketine erişilemedi" });
    }
  });
}
