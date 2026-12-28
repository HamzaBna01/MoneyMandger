import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { photoSource, thumbnail } from "../profile-photo";

test("profile thumbnail is a small square WebP without original metadata", async () => {
  const source = await sharp({
    create: { width: 420, height: 280, channels: 3, background: "#568c23" },
  }).withMetadata().jpeg().toBuffer();
  const data = await thumbnail(new File([new Uint8Array(source)], "example.jpg"));
  assert.ok(data);
  const metadata = await sharp(data).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 256);
  assert.equal(metadata.height, 256);
  assert.equal(metadata.exif, undefined);
  assert.match(photoSource({ data })!, /^data:image\/webp;base64,/);
  assert.equal(photoSource(null), null);
});

test("profile photo validation rejects spoofed, empty and oversized files", async () => {
  for (const content of ["", "not an image", "<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'/>", new Uint8Array(524289)]) {
    assert.equal(await thumbnail(new File([content], "avatar.png", { type: "image/png" })), null);
  }
});
