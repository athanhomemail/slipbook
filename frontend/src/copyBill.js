// Select the rendered image only, so native copy never includes the form or other orders.
function copySelection(image) {
  const doc = image?.ownerDocument;
  if (!image?.naturalWidth || !doc?.execCommand) return false;
  const selection = doc.getSelection();
  if (!selection) return false;
  const previous = [];
  for (let i = 0; i < selection.rangeCount; i++) {
    previous.push(selection.getRangeAt(i).cloneRange());
  }
  try {
    const range = doc.createRange();
    range.selectNode(image);
    selection.removeAllRanges();
    selection.addRange(range);
    return doc.execCommand("copy");
  } finally {
    selection.removeAllRanges();
    for (const range of previous) selection.addRange(range);
  }
}

export async function copyBill(blob, image) {
  // Call write directly during the tap, before any asynchronous conversion.
  let reason =
    globalThis.isSecureContext === false ? "insecure" : "unsupported";
  try {
    if (
      blob?.type === "image/png" &&
      navigator.clipboard?.write &&
      globalThis.ClipboardItem
    ) {
      const item = new ClipboardItem({ "image/png": blob });
      await navigator.clipboard.write([item]);
      return "done";
    }
  } catch (error) {
    reason = error.name === "NotAllowedError" ? "blocked" : "failed";
  }
  try {
    if (copySelection(image)) return "selection";
  } catch {
    // Embedded viewers may block both clipboard APIs.
  }
  return reason;
}
