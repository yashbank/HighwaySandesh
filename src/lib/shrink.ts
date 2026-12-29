/** Makes a chosen picture small enough to upload. PNG keeps see-through areas; photos become WebP or JPG. */
export async function shrink(file: File, max: number, kind: "png" | "photo" = "png", limit = Infinity) {
  const picture = await createImageBitmap(file);
  let side = Math.min(max, Math.max(picture.width, picture.height));
  for (;;) {
    const k = side / Math.max(picture.width, picture.height), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * k));
    canvas.height = Math.max(1, Math.round(picture.height * k));
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const make = (type: string, quality?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    let blob = await make(kind === "png" ? "image/png" : "image/webp", 0.8);
    // Some browsers cannot write WebP and quietly return a large PNG.
    if (kind === "photo" && blob?.type !== "image/webp") blob = await make("image/jpeg", 0.82);
    if (!blob) throw new Error("no image");
    if (blob.size <= limit || side < 600) return { blob, width: canvas.width, height: canvas.height };
    side = Math.round(side * 0.75);
  }
}
