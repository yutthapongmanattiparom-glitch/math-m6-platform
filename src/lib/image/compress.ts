"use client";

export interface CompressedImageResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
}

/**
 * Compresses and resizes an image on the client using Canvas API
 * (max width 1600px, JPEG quality 0.8) before uploading to the server.
 */
export async function compressImageFile(
  file: File,
  options?: { maxWidth?: number; quality?: number }
): Promise<CompressedImageResult> {
  const maxWidth = options?.maxWidth ?? 1600;
  const quality = options?.quality ?? 0.8;

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
      image.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ");
    }

    // Fill white background so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (!result) {
            reject(new Error("ไม่สามารถบีบอัดรูปภาพได้"));
            return;
          }
          resolve(result);
        },
        "image/jpeg",
        quality
      );
    });

    const baseName = file.name.replace(/\.[^/.]+$/, "") || "answer";
    return {
      blob,
      fileName: `${baseName}.jpg`,
      mimeType: "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
