import mongoose from 'mongoose';

function matchFilter(doc, filter = {}) {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(cond) || !cond.some((sub) => matchFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$expr') {
      // Supports {$gte: [{$subtract: ['$amount', '$paid']}, value]}
      const gte = cond?.$gte;
      if (Array.isArray(gte) && gte.length === 2) {
        const left = gte[0]?.$subtract
          ? Number(doc[gte[0].$subtract[0].slice(1)] || 0) - Number(doc[gte[0].$subtract[1].slice(1)] || 0)
          : 0;
        const right = Number(gte[1] || 0);
        if (!(left >= right)) return false;
      }
      continue;
    }
    const val = doc[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof mongoose.Types.ObjectId)) {
      if ('$lte' in cond && !(String(val ?? '') <= String(cond.$lte))) return false;
      if ('$gte' in cond && !(String(val ?? '') >= String(cond.$gte))) return false;
      continue;
    }
    if (String(val ?? '') !== String(cond ?? '')) return false;
  }
  return true;
}

class MemoryQuery {
  constructor(items) {
    this._items = items;
  }
  lean() {
    return this;
  }
  session() {
    return this;
  }
  sort(spec = {}) {
    const entries = Object.entries(spec);
    if (entries.length) {
      const [field, dir] = entries[0];
      this._items = [...this._items].sort((a, b) => {
        const av = a[field] ?? '';
        const bv = b[field] ?? '';
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * (dir < 0 ? -1 : 1);
      });
    }
    return this;
  }
  then(resolve, reject) {
    return Promise.resolve(this._items).then(resolve, reject);
  }
}

class MemoryExistsQuery {
  constructor(found) {
    this._found = found;
  }
  session() {
    return this;
  }
  then(resolve, reject) {
    return Promise.resolve(this._found ? { _id: this._found._id } : null).then(resolve, reject);
  }
}

export function createMemoryModel(defaults = {}) {
  const rows = [];

  const makeDoc = (data) => {
    const now = new Date().toISOString();
    return {
      _id: new mongoose.Types.ObjectId().toString(),
      ...defaults,
      ...Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v instanceof mongoose.Types.ObjectId ? v.toString() : v])
      ),
      createdAt: data.createdAt || now,
      updatedAt: now
    };
  };

  return {
    async init() {},
    find(filter = {}) {
      return new MemoryQuery(rows.filter((r) => matchFilter(r, filter)).map((r) => ({ ...r })));
    },
    async findOne(filter = {}) {
      const found = rows.find((r) => matchFilter(r, filter));
      return found ? { ...found } : null;
    },
    async findById(id) {
      const found = rows.find((r) => String(r._id) === String(id));
      return found ? { ...found } : null;
    },
    exists(filter = {}) {
      const found = rows.find((r) => matchFilter(r, filter));
      return new MemoryExistsQuery(found);
    },
    async create(input) {
      if (Array.isArray(input)) {
        const created = input.map((item) => {
          const doc = makeDoc(item);
          rows.push(doc);
          return { ...doc };
        });
        return created;
      }
      const doc = makeDoc(input);
      rows.push(doc);
      return { ...doc };
    },
    async updateOne(filter, update, opts = {}) {
      const idx = rows.findIndex((r) => matchFilter(r, filter));
      if (idx === -1) {
        if (opts.upsert) {
          const filterDefaults = Object.fromEntries(
            Object.entries(filter).filter(([k, v]) => !k.startsWith('$') && (!v || typeof v !== 'object' || v instanceof mongoose.Types.ObjectId))
          );
          const insertData = { ...filterDefaults, ...(update.$setOnInsert || {}), ...(update.$set || {}) };
          rows.push(makeDoc(insertData));
          return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
        }
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
      }
      if (update.$set) {
        Object.assign(rows[idx], update.$set, { updatedAt: new Date().toISOString() });
      }
      return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
    },
    async findOneAndUpdate(filter, update, opts = {}) {
      let idx = rows.findIndex((r) => matchFilter(r, filter));
      if (idx === -1) {
        if (!opts.upsert) return null;
        const doc = makeDoc({ ...filter, ...(update.$set || {}), ...(update.$setOnInsert || {}) });
        rows.push(doc);
        return { ...doc };
      }
      if (update.$set) {
        Object.assign(rows[idx], update.$set);
      }
      if (update.$inc) {
        for (const [k, delta] of Object.entries(update.$inc)) {
          rows[idx][k] = Number(rows[idx][k] || 0) + Number(delta);
        }
      }
      rows[idx].updatedAt = new Date().toISOString();
      return { ...rows[idx] };
    },
    async findOneAndDelete(filter = {}) {
      const idx = rows.findIndex((r) => matchFilter(r, filter));
      if (idx === -1) return null;
      const [removed] = rows.splice(idx, 1);
      return { ...removed };
    },
    async deleteOne(filter = {}) {
      const idx = rows.findIndex((r) => matchFilter(r, filter));
      if (idx === -1) return { deletedCount: 0 };
      rows.splice(idx, 1);
      return { deletedCount: 1 };
    }
  };
}
