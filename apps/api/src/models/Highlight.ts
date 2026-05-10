import mongoose, { Schema, type InferSchemaType } from "mongoose";

const highlightSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    url: { type: String, required: true },
    normalizedUrl: { type: String, required: true, index: true },
    domain: { type: String, required: true, index: true },
    pageTitle: { type: String, required: true, default: "" },
    sourceApp: { type: String, index: true },
    conversationId: { type: String, index: true },
    conversationTitle: { type: String },
    messageRole: { type: String, enum: ["user", "assistant", "system", "unknown"] },
    messageIndex: { type: Number },
    selectedText: { type: String, required: true },
    note: { type: String, default: "" },
    color: { type: String, enum: ["yellow", "green", "pink", "blue"], default: "yellow" },
    startOffset: { type: Number, required: true },
    endOffset: { type: Number, required: true },
    prefixText: { type: String, default: "" },
    suffixText: { type: String, default: "" },
    domPath: { type: String, default: "" },
    occurrenceIndex: { type: Number, default: 0 }
  },
  { timestamps: true }
);

highlightSchema.index({ userId: 1, normalizedUrl: 1, createdAt: -1 });
highlightSchema.index({ userId: 1, domain: 1, createdAt: -1 });
highlightSchema.index({ userId: 1, sourceApp: 1, conversationId: 1, createdAt: -1 });
highlightSchema.index({ userId: 1, selectedText: "text", note: "text", pageTitle: "text", conversationTitle: "text" });

export type HighlightDocument = InferSchemaType<typeof highlightSchema> & { _id: mongoose.Types.ObjectId };
export const Highlight = mongoose.model("Highlight", highlightSchema);
