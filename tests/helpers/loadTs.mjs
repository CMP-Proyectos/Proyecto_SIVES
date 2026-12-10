import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const repoRoot = process.cwd();
const rootRequire = createRequire(path.join(repoRoot, "package.json"));
const ts = rootRequire("typescript");

function findMock(specifier, mocks) {
  if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
    return mocks[specifier];
  }
  const normalized = specifier.replace(/\\/g, "/");
  for (const [key, value] of Object.entries(mocks)) {
    if (normalized === key || normalized.endsWith(`/${key}`) || normalized.endsWith(key)) {
      return value;
    }
  }
  return undefined;
}

function resolveLocalFile(fromDir, specifier) {
  const base = path.resolve(fromDir, specifier);
  const candidates = [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    `${base}.mjs`,
    `${base}.js`,
    path.join(base, "index.tsx"),
    path.join(base, "index.ts"),
    path.join(base, "index.js"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

export function loadTsModule(relativePath, mocks = {}, cache = new Map()) {
  const absPath = path.isAbsolute(relativePath)
    ? relativePath
    : path.resolve(repoRoot, relativePath);

  if (cache.has(absPath)) {
    return cache.get(absPath).exports;
  }

  const source = fs.readFileSync(absPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
    },
    fileName: absPath,
  });

  const mod = { exports: {} };
  cache.set(absPath, mod);

  const dir = path.dirname(absPath);
  const localRequire = (specifier) => {
    const mocked = findMock(specifier, mocks);
    if (mocked !== undefined) {
      return typeof mocked === "function" && mocked.__isMockFactory ? mocked() : mocked;
    }

    if (specifier.startsWith(".")) {
      const resolved = resolveLocalFile(dir, specifier);
      if (resolved) {
        const mockForResolved = findMock(resolved, mocks);
        if (mockForResolved !== undefined) {
          return typeof mockForResolved === "function" && mockForResolved.__isMockFactory
            ? mockForResolved()
            : mockForResolved;
        }
        if (resolved.endsWith(".ts") || resolved.endsWith(".tsx")) {
          return loadTsModule(resolved, mocks, cache);
        }
        return rootRequire(resolved);
      }
    }

    return rootRequire(specifier);
  };

  const wrapped = `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`;
  const compiledFn = vm.runInThisContext(wrapped, { filename: absPath });
  compiledFn(mod.exports, localRequire, mod, absPath, dir);
  return mod.exports;
}
