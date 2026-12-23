// Helpers shared by all schemas.
import mongoose from 'mongoose';

export const { Schema, model } = mongoose;

/** A reference to another collection. */
export const ref = (name, required = false) => ({ type: Schema.Types.ObjectId, ref: name, required });

/** Every collection records createdAt and updatedAt. */
export const options = { timestamps: true };
