// Shared toJSON options for every schema:
// expose `id` instead of `_id` and never send `__v`.
const toJSON = {
  versionKey: false,
  transform(doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
};

export default toJSON;
