import { expect, test } from "vitest";
import { validateUpload } from "../src/middlewares/upload.js";

function upload(originalname: string, buffer: Buffer): Express.Multer.File {
  return { originalname, buffer, mimetype: "application/octet-stream" } as Express.Multer.File;
}

test.each([
  ["upload.PDF", Buffer.from("%PDF-1.7"), "application/pdf"],
  ["upload.png", Buffer.from("89504e470d0a1a0a", "hex"), "image/png"],
  ["upload.jpg", Buffer.from("ffd8ff", "hex"), "image/jpeg"],
  ["upload.jpeg", Buffer.from("ffd8ff", "hex"), "image/jpeg"],
  ["upload.xlsx", Buffer.from("504b0304", "hex"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ["upload.csv", Buffer.from("a,b\n"), "text/csv"],
])("accepts %s based on its extension and bytes", (name, bytes, mime) => {
  expect(validateUpload(upload(name, bytes))).toMatchObject({ originalName: name, mime });
});

test.each([
  ["upload.exe", Buffer.from("%PDF-1.7")],
  ["upload.png", Buffer.from("89504e47", "hex")],
  ["upload.xlsx", Buffer.from("PKfake")],
  ["upload.csv", Buffer.from("a,b\0")],
])("rejects unsupported content or extension for %s", (name, bytes) => {
  expect(() => validateUpload(upload(name, bytes))).toThrow(
    expect.objectContaining({ status: 415, code: "UNSUPPORTED_TYPE" }),
  );
});

test("strips directory paths and control characters from uploaded names", () => {
  const file = upload("C:\\folder/line\r\nbreak.PDF", Buffer.from("%PDF"));
  expect(validateUpload(file)).toMatchObject({ originalName: "linebreak.PDF", extension: ".pdf" });
});
