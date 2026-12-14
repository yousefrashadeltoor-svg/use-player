"use client";
import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icons";
import type { MediaFile } from "@/lib/db";
import { createObjectURL } from "@/lib/file-access";

// Dynamically import pdfjs only on client
let pdfjsLib: any = null;
let tesseractWorker: any = null;

export default function PDFViewer({ file, onClose }: { file: MediaFile; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.5);
  const [pageInput, setPageInput] = useState("1");
  const [loading, setLoading] = useState(true);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrText, setOcrText] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrLang, setOcrLang] = useState<"ara+eng" | "eng" | "ara">("ara+eng");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Load PDF.js worker + doc
  useEffect(() => {
    let objUrl: string | null = null;
    async function load() {
      const f = (file as any).__file as File | undefined;
      if (f) {
        objUrl = createObjectURL(f);
        setUrl(objUrl);
      } else if (file.externalUrl) {
        setUrl(file.externalUrl);
      }

      if (!pdfjsLib) {
        pdfjsLib = await import("pdfjs-dist");
        // Use local worker
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://unpkg.com/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs";
      }
      if (!url) return;
      const loadingTask = pdfjsLib.getDocument(url);
      const doc = await loadingTask.promise;
      setPdfDoc(doc);
      setNumPages(doc.numPages);
      setLoading(false);
    }
    load();
    return () => {
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [file?.id, url]);

  // Render current page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    async function render() {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = viewport.width * dpr;
      canvas.height = viewport.height * dpr;
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      await page.render({ canvasContext: ctx, viewport }).promise;
      if (cancelled) return;

      // Render text layer (for text selection / copy)
      const textLayer = textLayerRef.current;
      if (textLayer) {
        textLayer.innerHTML = "";
        textLayer.style.width = `${viewport.width}px`;
        textLayer.style.height = `${viewport.height}px`;
        const textContent = await page.getTextContent();
        if (pdfjsLib && pdfjsLib.renderTextLayer) {
          pdfjsLib.renderTextLayer({
            textContentSource: textContent,
            container: textLayer,
            viewport,
            textDivs: [],
          });
        }
      }
    }
    render();
    setPageInput(String(currentPage));
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, scale]);

  const runOCR = async () => {
    setOcrRunning(true);
    setOcrProgress(0);
    setOcrText(null);
    try {
      const Tesseract = await import("tesseract.js");
      const canvas = canvasRef.current;
      if (!canvas) return;
      const result = await Tesseract.recognize(canvas, ocrLang, {
        logger: (m: any) => {
          if (m.status === "recognizing text") setOcrProgress(Math.round(m.progress * 100));
        },
      });
      setOcrText(result.data.text);
    } catch (e: any) {
      setOcrText(`خطأ في التعرف: ${e?.message || e}`);
    } finally {
      setOcrRunning(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-zinc-900 flex flex-col"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between p-3 bg-zinc-950 border-b border-zinc-800 gap-2 flex-wrap">
        <button onClick={onClose} className="p-2 rounded-lg bg-zinc-800 btn-press">
          <Icon.X size={18} />
        </button>
        <p className="text-sm font-semibold truncate flex-1 min-w-0">
          {file.title || file.name}
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setScale((s) => Math.max(0.5, s - 0.25))}
            className="p-2 rounded-lg bg-zinc-800 btn-press"
          >
            <Icon.ZoomOut size={16} />
          </button>
          <span className="text-xs w-12 text-center">{Math.round(scale * 100)}%</span>
          <button
            onClick={() => setScale((s) => Math.min(4, s + 0.25))}
            className="p-2 rounded-lg bg-zinc-800 btn-press"
          >
            <Icon.ZoomIn size={16} />
          </button>
        </div>
      </div>

      {/* Main PDF area */}
      <div ref={containerRef} className="flex-1 overflow-auto flex justify-center p-4 bg-zinc-800">
        {loading ? (
          <div className="self-center text-white/70 text-sm">جاري تحميل الـ PDF...</div>
        ) : (
          <div className="relative shadow-2xl" style={{ background: "white", margin: "0 auto" }}>
            <canvas ref={canvasRef} className="block" />
            <div
              ref={textLayerRef}
              className="absolute top-0 left-0 overflow-hidden pointer-events-auto"
              style={{
                color: "transparent",
                lineHeight: 1,
                userSelect: "text",
              }}
            >
              {/* Text layer rendered here — selectable/copyable */}
            </div>
          </div>
        )}
      </div>

      {/* Bottom navigation + OCR */}
      <div className="p-3 bg-zinc-950 border-t border-zinc-800">
        <div className="flex items-center justify-center gap-2 flex-wrap mb-2">
          <button
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="p-2 rounded-lg bg-zinc-800 btn-press disabled:opacity-40"
          >
            <Icon.ChevronRight size={18} />
          </button>
          <div className="flex items-center gap-1 text-sm bg-zinc-800 rounded-lg px-2 py-1">
            <input
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const n = parseInt(pageInput);
                  if (n >= 1 && n <= numPages) setCurrentPage(n);
                }
              }}
              className="w-10 bg-transparent text-center outline-none text-white"
            />
            <span className="text-white/50">/ {numPages}</span>
          </div>
          <button
            disabled={currentPage >= numPages}
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            className="p-2 rounded-lg bg-zinc-800 btn-press disabled:opacity-40"
          >
            <Icon.ChevronLeft size={18} />
          </button>

          <div className="w-px h-6 bg-zinc-800 mx-2" />

          <select
            value={ocrLang}
            onChange={(e) => setOcrLang(e.target.value as any)}
            className="bg-zinc-800 text-xs px-2 py-1.5 rounded-lg outline-none"
          >
            <option value="ara+eng">عربي + إنجليزي</option>
            <option value="ara">عربي فقط</option>
            <option value="eng">إنجليزي فقط</option>
          </select>
          <button
            onClick={runOCR}
            disabled={ocrRunning}
            className="px-3 py-2 rounded-lg text-xs font-semibold btn-press text-white flex items-center gap-1"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            <Icon.Type size={14} />
            {ocrRunning ? `OCR... ${ocrProgress}%` : "استخراج النص (OCR)"}
          </button>
        </div>
      </div>

      {/* OCR result */}
      <AnimatePresence>
        {ocrText && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            className="absolute inset-x-0 bottom-20 max-h-[50%] mx-4 rounded-t-2xl glass-panel p-4 overflow-y-auto"
            style={{ background: "rgba(0,0,0,0.95)", border: "1px solid var(--border-medium)" }}
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold flex items-center gap-2">
                <Icon.Type size={16} /> النص المستخرج
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(ocrText);
                  }}
                  className="px-2 py-1 rounded-lg text-xs bg-zinc-800 btn-press flex items-center gap-1"
                >
                  <Icon.Copy size={12} /> نسخ
                </button>
                <button
                  onClick={() => setOcrText(null)}
                  className="p-1 rounded-lg bg-zinc-800 btn-press"
                >
                  <Icon.X size={14} />
                </button>
              </div>
            </div>
            <pre className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: "var(--text-primary)", fontFamily: "var(--font-sans)" }}>
              {ocrText}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
