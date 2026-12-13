import mongoose from 'mongoose';
import toJSON from './toJSON.js';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    code: {
      type: String,
      required: [true, 'Code is required'],
      trim: true,
      uppercase: true,
      maxlength: [20, 'Code must be at most 20 characters'],
      // The unique index (not a pre-check) is what turns a duplicate into error 11000 -> 409
      unique: true,
    },
  },
  { timestamps: true, toJSON },
);

const Course = mongoose.model('Course', courseSchema);

export default Course;
