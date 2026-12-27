import { describe, expect, it } from "vitest";
import { photoProblem } from "./photos";

const photo = (over: Partial<{ name: string; type: string; size: number }> = {}) => ({ name: "a.jpg", type: "image/jpeg", size: 1000, ...over });

describe("photoProblem", () => {
  it("accepts JPG, PNG and WebP up to 10 MB", () => {
    expect(photoProblem(photo())).toBeNull();
    expect(photoProblem(photo({ type: "image/png" }))).toBeNull();
    expect(photoProblem(photo({ type: "image/webp" }))).toBeNull();
    expect(photoProblem(photo({ size: 10 * 1024 * 1024 }))).toBeNull();
  });
  it("rejects what is too big, empty, HEIC or not an image", () => {
    expect(photoProblem(photo({ size: 10 * 1024 * 1024 + 1 }))).toMatch(/10 MB/);
    expect(photoProblem(photo({ size: 0 }))).toMatch(/vacía/);
    expect(photoProblem(photo({ name: "a.HEIC", type: "" }))).toMatch(/HEIC/);
    expect(photoProblem(photo({ type: "application/pdf", name: "a.pdf" }))).toMatch(/JPG, PNG o WebP/);
  });
});
