"use client";

import { useCallback, useEffect, useState } from "react";
import Cropper from "react-easy-crop";

type Area = { x: number; y: number; width: number; height: number };

/**
 * Full-screen square crop for the profile photo: round preview, zoom slider,
 * touch drag + pinch. "Use photo" exports a 512x512 JPEG via canvas.
 */
export default function PhotoCropModal({
  image,
  onCancel,
  onUse,
}: {
  image: string;
  onCancel: () => void;
  onUse: (blob: Blob) => void | Promise<void>;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [working, setWorking] = useState(false);

  const onCropComplete = useCallback(
    (_: unknown, area: Area) => setCroppedArea(area),
    [],
  );

  async function usePhoto() {
    if (!croppedArea) return;
    setWorking(true);
    try {
      const imageObj = new Image();
      imageObj.src = image;
      await new Promise<void>((resolve, reject) => {
        imageObj.onload = () => resolve();
        imageObj.onerror = () => reject(new Error("Could not load the image."));
      });

      const out = 512;
      const canvas = document.createElement("canvas");
      canvas.width = out;
      canvas.height = out;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not process the image.");

      // Map the cropped area of the source image onto a 512x512 square.
      ctx.drawImage(
        imageObj,
        croppedArea.x,
        croppedArea.y,
        croppedArea.width,
        croppedArea.height,
        0,
        0,
        out,
        out,
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85),
      );
      if (!blob) throw new Error("Could not process the image.");
      await onUse(blob);
    } finally {
      setWorking(false);
    }
  }

  // Lock page scroll while the modal is open.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="relative flex-1">
        <Cropper
          image={image}
          crop={crop}
          zoom={zoom}
          aspect={1}
          cropShape="round"
          showGrid={false}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={onCropComplete}
          objectFit="contain"
        />
        <button
          type="button"
          onClick={onCancel}
          className="absolute left-4 top-4 z-10 min-h-[44px] rounded-full bg-white/90 px-4 text-sm font-bold text-gray-900"
        >
          Cancel
        </button>
      </div>
      <div className="safe-bottom bg-black px-6 pb-6 pt-4">
        <label
          htmlFor="crop-zoom"
          className="mb-2 block text-xs font-semibold uppercase tracking-wide text-white/70"
        >
          Zoom
        </label>
        <input
          id="crop-zoom"
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-teal-700"
        />
        <button
          type="button"
          onClick={usePhoto}
          disabled={working || !croppedArea}
          className="mt-4 min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
        >
          {working ? "Processing…" : "Use photo"}
        </button>
      </div>
    </div>
  );
}
