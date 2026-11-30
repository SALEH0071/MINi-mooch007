"use client";

import { useRef, useState } from "react";
import { ImagePlus, PackagePlus, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { useToast } from "@/hooks/use-toast";

const LISTING_CATEGORIES = [
  "Toys",
  "Clothes",
  "Gear",
  "Books",
  "Arts & Crafts",
  "Sports & Activities",
  "Maternity",
  "Furniture",
  "Seasonal Items",
  "Baby Essentials",
];
const CONDITIONS = ["New", "Gently used", "Worn"];

/** Downscale + compress a picked photo into a small JPEG data URL */
async function fileToDataUrl(file: File, max = 880, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

/**
 * The one dialog used everywhere to post an item for swap
 * (home "share an item" card + profile "Add item") — with photo upload.
 */
export function ListingDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { me, refresh } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Toys");
  const [condition, setCondition] = useState("Gently used");
  const [location, setLocation] = useState("");
  const [price, setPrice] = useState(3);
  const [photo, setPhoto] = useState<string | null>(null);

  if (!me) return null;

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please pick an image file." });
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setPhoto(dataUrl);
    } catch {
      toast({ title: "Could not read that image — try another one." });
    }
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (title.trim().length < 3) {
      toast({ title: "Give your item a short title." });
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ bonus: number }>("/api/listings", {
        method: "POST",
        body: { title, category, condition, location: location || me.user.city, price, photo },
      });
      await refresh();
      onOpenChange(false);
      setTitle("");
      setPhoto(null);
      setPrice(3);
      toast({
        title: "Your item is live",
        description: `"${title}" is visible to parents now — +${res.bonus} Moochies earned.`,
      });
    } catch (err) {
      toast({
        title: "Could not publish",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[24px] bg-white p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-mm-navy">
            <PackagePlus className="h-5 w-5 text-mm-icon" />
            Post an item to swap
          </DialogTitle>
          <DialogDescription className="text-sm font-semibold text-mm-navy2">
            Add a photo so parents fall in love with it — you earn +2 Moochies for
            every item you share.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="mt-1 space-y-3">
          {/* Photo picker */}
          <div>
            {photo ? (
              <div className="relative overflow-hidden rounded-2xl">
                { }
                <img
                  src={photo}
                  alt="Item preview"
                  className="h-44 w-full rounded-2xl object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-label="Remove photo"
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-mm-navy shadow"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-mm-bluebtn bg-mm-bg text-mm-navy2 transition-colors hover:bg-mm-blue/20"
              >
                <ImagePlus className="h-7 w-7 text-mm-icon" />
                <span className="text-sm font-bold">Add a photo of your item</span>
                <span className="text-[11px] font-semibold text-mm-navy2">
                  JPG or PNG — it takes one second
                </span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={pickPhoto}
            />
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
            placeholder="Item title — e.g. Wooden Train Set"
            className="mm-input bg-white"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mm-input bg-white"
              aria-label="Category"
            >
              {LISTING_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="mm-input bg-white"
              aria-label="Condition"
            >
              {CONDITIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={`Pickup city — default: ${me.user.city || "your city"}`}
            className="mm-input bg-white"
          />

          <div className="rounded-xl bg-mm-bg px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-mm-navy">Moochie value</span>
              <span className="flex items-center gap-1 text-sm font-bold text-mm-navy">
                <MoochieCoin className="h-4 w-4" /> {price}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="mt-2 w-full accent-[#2A4C8F]"
              aria-label="Moochie value"
            />
            <p className="text-[11px] font-semibold text-mm-navy2">
              Suggested: small 1–3 · medium 4–8 · large 9–20. Set 0 to donate and
              earn the Helper badge.
            </p>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
          >
            {busy ? "Publishing…" : "Publish item · earn +2 Moochies"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
