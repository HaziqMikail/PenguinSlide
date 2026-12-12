// Generic keyed object pool: objects are built once, then reused forever.
export class Pool {
  constructor(build, parent) {
    this.build = build;
    this.parent = parent;
    this.free = new Map();
    this.created = 0;
  }
  acquire(key) {
    const list = this.free.get(key);
    let o = list && list.pop();
    if (!o) {
      o = this.build(key);
      o.userData.poolKey = key;
      this.created++;
      if (this.parent) this.parent.add(o);
    }
    o.visible = true;
    return o;
  }
  release(o) {
    o.visible = false;
    const key = o.userData.poolKey;
    let list = this.free.get(key);
    if (!list) { list = []; this.free.set(key, list); }
    list.push(o);
  }
  prewarm(key, n) {
    const made = [];
    for (let i = 0; i < n; i++) made.push(this.acquire(key));
    made.forEach((o) => this.release(o));
  }
}
