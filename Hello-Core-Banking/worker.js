// Runs corebank.wasm in the background of a web page, so the page stays smooth.
// The page sends {id, ask}; the answer is {id, error, answer}.
"use strict";
importScripts("wasm_exec.js");

// A disk in memory, with the calls that Go needs.
{
  const O = { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536 };
  const DIR = 0o040000, FILE = 0o100000;
  let inode = 1;
  const folder = () => ({ ino: inode++, mode: DIR | 0o700, names: new Map(), time: Date.now() });
  const root = folder();
  const open = new Map();
  let nextFd = 10;

  const fail = (code) => Object.assign(new Error(code), { code });
  const parts = (p) => {
    const out = [];
    for (const x of p.split("/")) {
      if (x === "..") out.pop();
      else if (x && x !== ".") out.push(x);
    }
    return out;
  };
  const find = (p) => {
    let n = root;
    for (const x of parts(p)) {
      if (!n.names) throw fail("ENOTDIR");
      n = n.names.get(x);
      if (!n) throw fail("ENOENT");
    }
    return n;
  };
  const parent = (p) => {
    const list = parts(p), name = list.pop();
    if (!name) throw fail("EINVAL");
    const dir = find(list.join("/"));
    if (!dir.names) throw fail("ENOTDIR");
    return [dir, name];
  };
  const file = (fd) => {
    const f = open.get(fd);
    if (!f) throw fail("EBADF");
    return f;
  };
  const stat = (n) => ({
    dev: 1, ino: n.ino, mode: n.mode, nlink: 1, uid: 0, gid: 0, rdev: 0, size: n.names ? 0 : n.size, blksize: 4096,
    blocks: 0, atimeMs: n.time, mtimeMs: n.time, ctimeMs: n.time, isDirectory: () => !!n.names,
  });
  const resize = (n, size) => {
    if (size > n.data.length) {
      const bigger = new Uint8Array(Math.max(size, n.data.length * 2, 4096));
      bigger.set(n.data.subarray(0, n.size));
      n.data = bigger;
    } else if (size < n.size) {
      n.data.fill(0, size, n.size);
    }
    n.size = size;
    n.time = Date.now();
  };
  let line = "";

  const calls = {
    open(path, flags, mode) {
      let n;
      try {
        n = find(path);
        if (flags & O.O_CREAT && flags & O.O_EXCL) throw fail("EEXIST");
        if (n.names && flags & 3) throw fail("EISDIR");
        if (!n.names && flags & O.O_DIRECTORY) throw fail("ENOTDIR");
      } catch (e) {
        if (e.code !== "ENOENT" || !(flags & O.O_CREAT)) throw e;
        const [dir, name] = parent(path);
        n = { ino: inode++, mode: FILE | (mode & 0o777), data: new Uint8Array(0), size: 0, time: Date.now() };
        dir.names.set(name, n);
      }
      if (flags & O.O_TRUNC && !n.names) resize(n, 0);
      open.set(nextFd, { n, at: 0, append: !!(flags & O.O_APPEND) });
      return nextFd++;
    },
    close(fd) { file(fd); open.delete(fd); },
    read(fd, buffer, offset, length, position) {
      const f = file(fd), at = position ?? f.at;
      if (f.n.names) throw fail("EISDIR");
      const count = Math.max(0, Math.min(length, f.n.size - at));
      buffer.set(f.n.data.subarray(at, at + count), offset);
      if (position == null) f.at += count;
      return count;
    },
    write(fd, buffer, offset, length, position) {
      if (fd === 1 || fd === 2) {
        const all = (line + new TextDecoder().decode(buffer.subarray(offset, offset + length))).split("\n");
        line = all.pop();
        for (const x of all) console.log(x);
        return length;
      }
      const f = file(fd), at = position ?? (f.append ? f.n.size : f.at);
      if (at + length > f.n.size) resize(f.n, at + length);
      f.n.data.set(buffer.subarray(offset, offset + length), at);
      f.n.time = Date.now();
      if (position == null) f.at = at + length;
      return length;
    },
    fstat: (fd) => stat(file(fd).n),
    stat: (p) => stat(find(p)),
    lstat: (p) => stat(find(p)),
    mkdir(p) {
      const [dir, name] = parent(p);
      if (dir.names.has(name)) throw fail("EEXIST");
      dir.names.set(name, folder());
    },
    readdir(p) {
      const n = find(p);
      if (!n.names) throw fail("ENOTDIR");
      return [...n.names.keys()];
    },
    rename(from, to) {
      const n = find(from), [a, x] = parent(from), [b, y] = parent(to);
      a.names.delete(x);
      b.names.set(y, n);
    },
    unlink(p) {
      const [dir, name] = parent(p), n = find(p);
      if (n.names) throw fail("EISDIR");
      dir.names.delete(name);
    },
    rmdir(p) {
      const [dir, name] = parent(p), n = find(p);
      if (!n.names) throw fail("ENOTDIR");
      if (n.names.size) throw fail("ENOTEMPTY");
      dir.names.delete(name);
    },
    truncate(p, size) { resize(find(p), size); },
    ftruncate(fd, size) { resize(file(fd).n, size); },
    chmod(p, mode) { const n = find(p); n.mode = (n.mode & ~0o777) | (mode & 0o777); },
    fchmod(fd, mode) { const n = file(fd).n; n.mode = (n.mode & ~0o777) | (mode & 0o777); },
    fsync(fd) { file(fd); },
    utimes(p) { find(p); },
    chown(p) { find(p); }, lchown(p) { find(p); }, fchown(fd) { file(fd); },
    readlink() { throw fail("EINVAL"); }, link() { throw fail("ENOSYS"); }, symlink() { throw fail("ENOSYS"); },
  };
  const fs = { constants: O, writeSync: (fd, b) => calls.write(fd, b, 0, b.length, null) };
  for (const [name, call] of Object.entries(calls)) {
    fs[name] = (...args) => {
      const done = args.pop();
      let result;
      try { result = call(...args); } catch (e) {
        if (!e.code) console.error(e);
        done(e.code ? e : fail("EIO"));
        return;
      }
      done(null, result);
    };
  }
  self.fs = fs;
  self.process = { ...self.process, cwd: () => "/", umask: () => 0, getuid: () => 0, getgid: () => 0, geteuid: () => 0, getegid: () => 0, getgroups: () => [], pid: 1, ppid: 0, chdir() {} };
}

self.corebankReady = (error) => postMessage({ ready: !error, error });
onmessage = ({ data }) => corebankAsk(JSON.stringify(data.ask), (error, answer) =>
  postMessage({ id: data.id, error, answer: answer === null || answer === undefined ? null : JSON.parse(answer) }));

(async () => {
  try {
    const go = new Go();
    const response = await fetch("corebank.wasm.gz");
    if (!response.ok) throw new Error("the program could not be loaded (" + response.status + ")");
    const total = +response.headers.get("Content-Length");
    let loaded = 0;
    const counted = response.body.pipeThrough(new TransformStream({
      transform(part, out) {
        loaded += part.length;
        postMessage({ loaded, total });
        out.enqueue(part);
      },
    }));
    const bytes = await new Response(counted.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const program = await WebAssembly.instantiate(bytes, go.importObject);
    go.run(program.instance).then(() => postMessage({ stopped: true }));
  } catch (e) {
    postMessage({ ready: false, error: String(e.message || e) });
  }
})();
