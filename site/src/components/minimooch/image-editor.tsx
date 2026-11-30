"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Loader2,
  RotateCw,
  Trash2,
  ZoomIn,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

/** ── ImageEditorDialog — pro crop studio for the profile ────────────────
 *  Pick any photo, then tune it until it feels right:
 *   • zoom slider (1×–4×)  • drag to reposition  • quarter-turn rotate
 *  Everything runs locally in a canvas — the raw file never leaves the
 *  browser. On Apply we export a down-scaled JPEG (square 512 for the
 *  avatar, 1600×533 for the cover) so uploads stay tiny and safe.        */

export type EditorShape = "avatar" | "cover";

const OUTPUT: Record<EditorShape, { w: number; h: number; maxKB: number }> = {
  avatar: { w: 512, h: 512, maxKB: 380 },
  cover: { w: 1600, h: 533, maxKB: 1100 },
};

type Msg = { title: string; description?: string };

export function ImageEditorDialog({
  open,
  onOpenChange,
  shape,
  current,
  onApplied,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  shape: EditorShape;
  /** current image data URL (or null) — lets the user delete it */
  current: string | null;
  /** called with the final JPEG data URL, or null after removal */
  onApplied: (dataUrl: string | null) => void;
}) {
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [hasImage, setHasImage] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const out = OUTPUT[shape];

  const reset = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  /** load a chosen file into the canvas (fully client-side) */
  const loadFile = useCallback(
    (file: File) => {
      setError("");
      if (!/^image\/(jpeg|png|webp|gif|bmp)$/.test(file.type)) {
        setError("Please choose a photo (JPEG, PNG or WebP).");
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        setError("That photo is huge (over 15 MB) — pick a smaller one.");
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setHasImage(true);
        reset();
        URL.revokeObjectURL(url);
      };
      img.onerror = () => {
        setError("This file could not be opened as an image.");
        URL.revokeObjectURL(url);
      };
      img.src = url;
    },
    [reset]
  );

  /** draw the current view (called on every state change) */
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, out.w, out.h);
    // painted backdrop so empty edges are visible while positioning
    ctx.fillStyle = shape === "avatar" ? "#E8EEF7" : "#223F7B";
    ctx.fillRect(0, 0, out.w, out.h);
    if (!img) return;

    const rot = ((rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const iw = swap ? img.height : img.width;
    const ih = swap ? img.width : img.height;
    const base = Math.max(out.w / iw, out.h / ih);
    const scale = base * zoom;

    ctx.save();
    ctx.translate(out.w / 2 + offset.x, out.h / 2 + offset.y);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
    ctx.restore();
  }, [offset.x, offset.y, out.h, out.w, rotation, shape, zoom]);

  useEffect(() => {
    if (open) draw();
  }, [draw, open]);

  // reopen with a clean slate
  useEffect(() => {
    if (open) {
      setHasImage(false);
      setError("");
      reset();
    }
  }, [open, reset]);

  /** clamp pan so the canvas never shows empty corners */
  const clampOffset = useCallback(
    (ox: number, oy: number, img: HTMLImageElement, zoomVal: number, rot: number) => {
      const swap = rot % 180 !== 0;
      const iw = swap ? img.height : img.width;
      const ih = swap ? img.width : img.height;
      const scale = Math.max(out.w / iw, out.h / ih) * zoomVal;
      const halfW = (iw * scale) / 2 - out.w / 2;
      const halfH = (ih * scale) / 2 - out.h / 2;
      return {
        x: Math.max(-Math.max(0, halfW), Math.min(Math.max(0, halfW), ox)),
        y: Math.max(-Math.max(0, halfH), Math.min(Math.max(0, halfH), oy)),
      };
    },
    [out.h, out.w]
  );

  const onPointerDown = (e: React.PointerEvent) => {
    if (!hasImage) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const img = imgRef.current;
    if (!d || !img) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = out.w / rect.width;
    const scaleY = out.h / rect.height;
    const next = clampOffset(
      d.ox + (e.clientX - d.x) * scaleX,
      d.oy + (e.clientY - d.y) * scaleY,
      img,
      zoom,
      rotation
    );
    setOffset(next);
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  /** export the canvas as a size-capped JPEG data URL */
  const exportJpeg = useCallback(async (): Promise<string | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    let quality = 0.86;
    let url = canvas.toDataURL("image/jpeg", quality);
    while (url.length > out.maxKB * 1024 * 1.36 && quality > 0.5) {
      quality -= 0.12;
      url = canvas.toDataURL("image/jpeg", quality);
    }
    return url;
  }, [out.maxKB]);

  const apply = async () => {
    if (!hasImage) return;
    setBusy(true);
    try {
      const url = await exportJpeg();
      onApplied(url);
      onOpenChange(false);
    } catch {
      toast({
        title: "Could not process the photo",
        description: "Please try a different image.",
      } as Msg);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    onApplied(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-[24px] bg-white p-6">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-mm-navy">
          <ImagePlus className="h-5 w-5 text-mm-icon" />
          {shape === "avatar" ? "Profile photo" : "Cover photo"}
        </DialogTitle>
        <p className="mt-0.5 text-sm font-semibold text-mm-navy2">
          {shape === "avatar"
            ? "Crop a square photo — zoom and drag until it looks perfect."
            : "Crop a wide banner — zoom and drag until it feels right."}
        </p>

        {/* preview */}
        <div
          className={`mt-4 select-none overflow-hidden border-2 border-mm-bg bg-mm-bg/40 ${
            shape === "avatar"
              ? "mx-auto h-56 w-56 rounded-full"
              : "h-52 w-full rounded-2xl"
          } ${hasImage ? "cursor-grab active:cursor-grabbing" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <canvas
            ref={canvasRef}
            width={out.w}
            height={out.h}
            className="h-full w-full touch-none"
            style={{ imageRendering: "auto" }}
          />
        </div>

        {/* file input */}
        <label
          className={`mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-mm-blue px-4 py-3 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-bg ${
            error ? "border-[#D94F6B]" : ""
          }`}
        >
          <ImagePlus className="h-4 w-4 text-mm-icon" />
          {hasImage ? "Choose a different photo" : "Choose a photo from your device"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.currentTarget.value = "";
            }}
          />
        </label>
        {error && <p className="mt-2 text-xs font-bold text-[#D94F6B]">{error}</p>}

        {/* controls */}
        <AnimatePresence>
          {hasImage && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 flex items-center gap-3 rounded-2xl bg-mm-bg px-4 py-3">
                <ZoomIn className="h-4 w-4 shrink-0 text-mm-icon" />
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={0.01}
                  value={zoom}
                  onChange={(e) => {
                    const z = Number(e.target.value);
                    const img = imgRef.current;
                    setZoom(z);
                    if (img) setOffset((o) => clampOffset(o.x, o.y, img, z, rotation));
                  }}
                  className="mm-range flex-1"
                  aria-label="Zoom"
                />
                <button
                  onClick={() => {
                    const rot = (rotation + 90) % 360;
                    setRotation(rot);
                    const img = imgRef.current;
                    if (img) setOffset((o) => clampOffset(o.x, o.y, img, zoom, rot));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-mm-navy shadow-sm transition-colors hover:bg-mm-blue/40"
                  aria-label="Rotate 90°"
                  title="Rotate 90°"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                    setRotation(0);
                  }}
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-mm-navy shadow-sm transition-colors hover:bg-mm-blue/40"
                >
                  Reset
                </button>
              </div>
              <p className="mt-1.5 text-center text-[11px] font-semibold text-mm-navy2">
                Drag the photo to move it · slider to zoom · arrows button to rotate
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* actions */}
        <div className="mt-4 flex gap-2">
          {current && (
            <button
              onClick={remove}
              className="flex items-center gap-1.5 rounded-xl bg-mm-bg px-4 py-2.5 text-sm font-bold text-[#B3425C] transition-colors hover:bg-mm-pink"
            >
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
          <button
            onClick={apply}
            disabled={!hasImage || busy}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-mm-btn py-2.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            Save photo
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
