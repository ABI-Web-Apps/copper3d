const TypeDoc = require("typedoc");
const path = require("path");
const fs = require("fs");

const { entries } = require("./entries");

async function main() {
  // Application.bootstrap also exists, which will not load plugins
  // Also accepts an array of option readers if you want to disable
  // TypeDoc's tsconfig.json/package.json/typedoc.json option readers

  const app = await TypeDoc.Application.bootstrapWithPlugins({
    entryPoints: entries,
  });

  const project = await app.convert();

  if (project) {
    // Project may not have converted correctly
    const outputDir = "apidist";

    const jsonDir = path.join(outputDir, "documentation.json");
    // Rendered docs
    await app.generateDocs(project, outputDir);
    // Alternatively generate JSON output
    await app.generateJson(project, jsonDir);
    await resolveConfig(jsonDir);
  }
}

main().catch(console.error);

/**
 * TypeDoc 0.25 ReflectionKind values. Spelled out on purpose: the bare numbers
 * are easy to get wrong, and one of them was — 4194304 is `Reference`, not
 * `TypeAlias`, so every type alias used to be dropped from the sidebar.
 */
const KIND = {
  Enum: 8,
  Variable: 32,
  Function: 64,
  Class: 128,
  Interface: 256,
  TypeAlias: 2097152,
};

/** Which module children get a sidebar entry, and how each one is linked. */
const SIDEBAR_ENTRIES = {
  [KIND.Class]: { label: "Class", path: getClassPath },
  [KIND.Interface]: { label: "Interface", path: getInterfacePath },
  [KIND.Enum]: { label: "Enum", path: getEnumPath },
  [KIND.TypeAlias]: { label: "Type", path: getTypePath },
  [KIND.Variable]: { label: "Variable", path: getVariablePath },
  [KIND.Function]: { label: "Function", path: getFunctionPath },
};

/** generate sidebar configuration */
async function resolveConfig(jsonDir) {
  const result = [];

  // read json doucmentation data structure
  const buffer = await fs.promises.readFile(jsonDir, "utf8");
  const data = JSON.parse(buffer.toString());
  if (!data.children || data.children.length <= 0) {
    return;
  }

  data.children.forEach((module) => {
    if (module.kind !== 2) {
      return;
    }
    // Module as first menu
    const moduleConfig = {
      text: module.name,
      items: [{ text: module.name, link: getModulePath(module.name) }],
    };
    module.children.forEach((sub) => {
      // class, interface, enum, type alias, variable and function as second menu
      const entry = SIDEBAR_ENTRIES[sub.kind];
      if (!entry) {
        return;
      }
      moduleConfig.items.push({
        text: `${entry.label}:${sub.name}`,
        link: entry.path(module.name, sub.name),
      });
    });
    result.push(moduleConfig);
  });

  // 转换成的导航数据输出到 doc/apidocConfig.json
  await fs.promises.writeFile(
    path.join(__dirname, "apidocConfig.json"),
    JSON.stringify(result),
    "utf8"
  );
}

function transformModuleName(name) {
  return name.replace(/\//g, "_");
}

/**
 * Mirror of `slugify` from `@mdit-vue/shared`, which is what VitePress uses to
 * turn a heading into its `id`. It is bundled inside VitePress rather than
 * installed as a package here, so it cannot be imported — keep this copy in
 * step with it if VitePress is upgraded.
 */
function slugify(str) {
  return (
    str
      .normalize("NFKD")
      // Remove accents
      .replace(/[\u0300-\u036F]/g, "")
      // Remove control characters
      .replace(/[\u0000-\u001f]/g, "")
      // Replace special characters
      .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, "-")
      // Remove continuous separators
      .replace(/-{2,}/g, "-")
      // Remove prefixing and trailing separators
      .replace(/^-+|-+$/g, "")
      // ensure it doesn't start with a number (#121)
      .replace(/^(\d)/, "_$1")
      // lowercase
      .toLowerCase()
  );
}

function getModulePath(name) {
  return path
    .join("/apidist/modules", `${transformModuleName(name)}`)
    .replace(/\\/g, "/");
}

function getClassPath(moduleName, className) {
  return path
    .join("/apidist/classes", `${transformModuleName(moduleName)}.${className}`)
    .replace(/\\/g, "/");
}

function getInterfacePath(moduleName, interfaceName) {
  return path
    .join(
      "/apidist/interfaces",
      `${transformModuleName(moduleName)}.${interfaceName}`
    )
    .replace(/\\/g, "/");
}

/**
 * typedoc-plugin-markdown 3.x has no per-type-alias page: type aliases are
 * rendered as a heading inside their module's page, so link to that anchor.
 */
function getTypePath(moduleName, typeName) {
  return `${getModulePath(moduleName)}#${slugify(typeName)}`;
}

/**
 * typedoc-plugin-markdown 3.x has no per-function page either (there is no
 * `apidist/functions/` directory at all): functions are rendered as a heading
 * inside their module's page, so link to that anchor.
 */
function getFunctionPath(moduleName, functionName) {
  return `${getModulePath(moduleName)}#${slugify(functionName)}`;
}

/** Enums do get a page of their own, like classes and interfaces. */
function getEnumPath(moduleName, enumName) {
  return `/apidist/enums/${transformModuleName(moduleName)}.${enumName}`;
}

/**
 * Variables have no page of their own either: they are a heading inside their
 * module's page, so link to that anchor.
 */
function getVariablePath(moduleName, variableName) {
  return `${getModulePath(moduleName)}#${slugify(variableName)}`;
}
