import { saveAs } from "file-saver";

export function downloadBlob(data: Blob | string, filename: string, type = "application/octet-stream") {
  saveAs(typeof data === "string" ? new Blob([data], { type }) : data, filename);
}
