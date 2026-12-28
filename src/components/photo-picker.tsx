"use client";

import { useCallback, useRef, useState } from "react";
import { Camera, Minus, Plus, Trash2 } from "lucide-react";
import { useDict } from "./i18n-provider";
import { ProfileAvatar } from "./profile-avatar";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

export type PhotoEdit = { file: File; preview: string } | null | undefined;

export function PhotoPicker({ name, photo, onChange }: {
  name: string;
  photo: string | null;
  onChange: (edit: PhotoEdit) => void;
}) {
  const t = useDict().settings.photo;
  const input = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function pick(file: File) {
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError(t.invalid);
      return;
    }
    setLoading(true);
    const url = URL.createObjectURL(file);
    try {
      const source = new Image();
      source.src = url;
      await source.decode();
      setImage(source);
    } catch {
      setError(t.invalid);
    } finally {
      URL.revokeObjectURL(url);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void pick(file);
        }} />
      <button type="button" className="relative cursor-pointer rounded-full ring-4 ring-white/90 shadow-lg focus-visible:outline-4 focus-visible:outline-primary"
        aria-label={photo ? t.change : t.add} disabled={loading} onClick={() => input.current?.click()}>
        <ProfileAvatar name={name} photo={photo}
          className="size-24 bg-popover [&_[data-slot=avatar-fallback]]:text-3xl" />
        <span className="absolute -end-1 bottom-0 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-popover">
          <Camera className="size-4.5" />
        </span>
      </button>
      <div className="flex flex-wrap items-center justify-center gap-1">
        <Button type="button" variant="ghost" className="h-10 rounded-full px-3 text-primary" disabled={loading}
          onClick={() => input.current?.click()}>{photo ? t.change : t.add}</Button>
        {photo && <Button type="button" variant="ghost" className="h-10 rounded-full px-3 text-destructive"
          onClick={() => { setError(""); onChange(null); }}><Trash2 />{t.remove}</Button>}
      </div>
      <p className="-mt-2 text-center text-xs text-muted-foreground">{t.hint}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {image && <CropPhoto image={image} close={() => setImage(undefined)}
        apply={edit => { onChange(edit); setImage(undefined); }} />}
    </div>
  );
}

function CropPhoto({ image, close, apply }: {
  image: HTMLImageElement;
  close: () => void;
  apply: (edit: PhotoEdit) => void;
}) {
  const dict = useDict();
  const t = dict.settings.photo;
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const size = 384;
  const scale = size * zoom / Math.min(image.naturalWidth, image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  function clamp(value: number, range: number) {
    return Math.max(-range, Math.min(range, value));
  }
  const x = clamp(offset.x, (width - size) / 2);
  const y = clamp(offset.y, (height - size) / 2);

  // The dialog portal mounts after its parent. Draw as soon as the canvas attaches.
  const draw = useCallback((node: HTMLCanvasElement | null) => {
    canvas.current = node;
    const context = node?.getContext("2d");
    if (!context) return;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, size, size);
    context.drawImage(image, (size - width) / 2 + x, (size - height) / 2 + y, width, height);
  }, [image, width, height, x, y]);

  function saveCrop() {
    const node = canvas.current;
    if (!node) return;
    node.toBlob(blob => {
      if (!blob) return setFailed(true);
      apply({
        file: new File([blob], "photo.jpg", { type: "image/jpeg" }),
        preview: node.toDataURL("image/jpeg", 0.92),
      });
    }, "image/jpeg", 0.92);
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent className="max-h-[92dvh] gap-4 overflow-auto rounded-3xl p-5">
        <DialogTitle className="pe-7">{t.adjust}</DialogTitle>
        <DialogDescription>{t.drag}</DialogDescription>
        <canvas ref={draw} width={size} height={size} tabIndex={0} aria-label={t.drag}
          className="mx-auto aspect-square w-full max-w-64 touch-none cursor-grab rounded-full ring-2 ring-primary/30 active:cursor-grabbing"
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current) return;
            const ratio = size / e.currentTarget.clientWidth;
            setOffset({ x: x + (e.clientX - drag.current.x) * ratio, y: y + (e.clientY - drag.current.y) * ratio });
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onKeyDown={e => {
            if (!e.key.startsWith("Arrow")) return;
            e.preventDefault();
            setOffset({
              x: x + (e.key === "ArrowLeft" ? -12 : e.key === "ArrowRight" ? 12 : 0),
              y: y + (e.key === "ArrowUp" ? -12 : e.key === "ArrowDown" ? 12 : 0),
            });
          }} />
        <div dir="ltr" className="flex items-center gap-3 px-2">
          <Minus className="size-4" />
          <input type="range" min="1" max="3" step="0.01" value={zoom} aria-label={t.zoom}
            className="h-10 min-w-0 flex-1 accent-primary" onChange={e => {
              const value = e.target.valueAsNumber;
              setOffset({ x: x * value / zoom, y: y * value / zoom });
              setZoom(value);
            }} />
          <Plus className="size-4" />
        </div>
        {failed && <p role="alert">{t.invalid}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={close}>{dict.common.cancel}</Button>
          <Button type="button" className="h-11 flex-1 rounded-full" onClick={saveCrop}>{t.apply}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
