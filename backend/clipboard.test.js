import test from "node:test";
import assert from "node:assert/strict";
import { copyBill } from "../frontend/src/copyBill.js";

test("bill copy writes only PNG, selects only the bill on fallback and reports denial", async (t) => {
  const blob = new Blob(["bill"], { type: "image/png" });
  let written, selected;
  const previous = {
    cloneRange() {
      return this;
    },
  };
  const selection = {
    rangeCount: 1,
    getRangeAt() {
      return previous;
    },
    removeAllRanges() {
      selected = null;
    },
    addRange(range) {
      selected = range;
    },
  };
  const image = {
    naturalWidth: 1080,
    ownerDocument: {
      getSelection: () => selection,
      createRange: () => ({
        selectNode(node) {
          this.node = node;
        },
      }),
      execCommand(command) {
        assert.equal(command, "copy");
        assert.equal(selected.node, image);
        return true;
      },
    },
  };
  const old = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "navigator", old);
    else delete globalThis.navigator;
    delete globalThis.ClipboardItem;
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      clipboard: {
        write(items) {
          written = items;
        },
      },
    },
  });
  globalThis.ClipboardItem = class {
    constructor(items) {
      this.items = items;
    }
  };
  const copy = copyBill(blob, image);
  assert.equal(written[0].items["image/png"], blob);
  assert.equal(await copy, "done");
  navigator.clipboard.write = async () => {
    throw new DOMException("blocked", "NotAllowedError");
  };
  assert.equal(await copyBill(blob, image), "selection");
  assert.equal(selected, previous);
  image.ownerDocument.execCommand = () => false;
  assert.equal(await copyBill(blob, image), "blocked");
  delete navigator.clipboard;
  image.ownerDocument.execCommand = () => {
    throw Error("sandbox");
  };
  assert.equal(await copyBill(blob, image), "unsupported");
  assert.equal(selected, previous);
});
