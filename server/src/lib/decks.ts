import { randomUUID } from "node:crypto";
import { Transform, type TransformCallback } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Request } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { MAX_DECK_BYTES } from "@diic/shared";
import { HttpError } from "./http";

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: "pitch_decks" });

/** Rejects anything that does not start like a PDF, whatever its name or declared type says. */
class PdfOnly extends Transform {
  private head = Buffer.alloc(0);
  private checked = false;
  override _transform(chunk: Buffer, _: BufferEncoding, done: TransformCallback) {
    if (this.checked) return done(null, chunk);
    this.head = Buffer.concat([this.head, chunk]);
    if (this.head.length < 5) return done();
    if (this.head.subarray(0, 5).toString("latin1") !== "%PDF-") return done(notPdf());
    this.checked = true;
    done(null, this.head);
  }
  override _flush(done: TransformCallback) {
    done(this.checked ? null : notPdf());
  }
}
const notPdf = () => new HttpError(422, "Please upload a PDF file only.", { pitch_deck: "Please upload a PDF file only." });

declare global {
  namespace Express { namespace Multer { interface File { deckId?: string } } }
}

/**
 * Streams uploads straight into MongoDB GridFS. Nothing is buffered whole in memory or
 * written to local disk, so instances stay disposable and memory stays flat.
 */
const storage: multer.StorageEngine = {
  _handleFile(_req: Request, file, cb) {
    const id = new mongoose.Types.ObjectId();
    const upload = bucket().openUploadStreamWithId(id, `${randomUUID()}.pdf`);
    let size = 0;
    const counter = new Transform({ transform(c: Buffer, _e, done) { size += c.length; done(null, c); } });
    file.stream.on("limit", () => counter.destroy(new Error("limit")));
    pipeline(file.stream, new PdfOnly(), counter, upload)
      .then(() => cb(null, { deckId: String(id), size }))
      .catch((err) => { void upload.abort().catch(() => {}); cb(err); });
  },
  _removeFile(_req, file, cb) {
    if (!file.deckId) return cb(null);
    removeDeck(file.deckId).then(() => cb(null), cb);
  },
};

export const receiveDeck = multer({
  storage,
  limits: { fileSize: MAX_DECK_BYTES, files: 1, fields: 40, fieldSize: 16 * 1024 },
  fileFilter: (_req, file, cb) => (file.mimetype === "application/pdf" ? cb(null, true) : cb(notPdf())),
}).single("pitch_deck");

export const removeDeck = (id: string) => bucket().delete(new mongoose.Types.ObjectId(id));
export const readDeck = (id: string) => bucket().openDownloadStream(new mongoose.Types.ObjectId(id));
