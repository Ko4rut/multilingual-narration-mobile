/**
 * Kiểm tra convention cho phần offline đã refactor.
 *
 * Dùng AST TypeScript thay vì tìm ký tự "?": optional chaining và nullish
 * coalescing hoàn toàn hợp lệ, còn ConditionalExpression (a ? b : c) bị cấm.
 * Arrow functions chỉ được cảnh báo vì yêu cầu là "hạn chế", không cấm tuyệt đối.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const paths = [
  "src/app/_layout.tsx",
  "src/components/ui/collapsible.tsx",
  "src/features/startup/hooks/useStartup.ts",
  "src/features/offline/services/bundledAsset.ts",
  "src/features/offline/services/bundledMap.ts",
  "src/features/offline/services/bundledGlyphs.ts",
  "src/features/offline/hooks/useOfflineResources.ts",
  "src/features/offline/hooks/useDeviceStorage.ts",
  "src/features/offline/context/BundledMapContext.ts",
  "src/features/offline/constants/requiredMap.ts",
  "src/features/offline/components/OfflineScreen.tsx",
  "src/features/offline/components/OfflinePackagesPanel.tsx",
  "src/features/offline/components/PackageFilters.tsx",
  "src/features/offline/hooks/useOfflinePackages.ts",
  "src/features/offline/services/package-filters.ts",
  "src/features/offline/services/package-contract.ts",
  "src/features/offline/services/offline-packages.ts",
  "src/features/offline/services/sha256.ts",
  "src/features/offline/components/DeviceStorageCard.tsx",
  "src/services/public-pois.api.ts",
  "src/services/backend-asset-url.ts",
  "src/hooks/use-public-pois.ts",
  "src/features/settings/components/DemoApiSettings.tsx",
  "src/hooks/use-user-location.ts",
];

/** Thu thập file TypeScript trong feature để convention áp dụng cho cả file mới. */
function collectTypeScriptFiles(directory) {
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      result.push(...collectTypeScriptFiles(path));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      result.push(path);
    }
  }
  return result;
}

paths.push(...collectTypeScriptFiles("src/features/explore"));
paths.push(...collectTypeScriptFiles("src/features/map"));
paths.push(...collectTypeScriptFiles("src/features/poi-detail"));

let errorCount = 0;
let arrowCount = 0;

for (const path of paths) {
  const text = readFileSync(path, "utf8");
  const sourceFile = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);

  function inspect(node) {
    if (ts.isConditionalExpression(node)) {
      const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
      console.error(path + ":" + (line + 1) + ":" + (character + 1) + " - Toán tử ba ngôi không được sử dụng.");
      errorCount += 1;
    }

    if (ts.isArrowFunction(node)) {
      arrowCount += 1;
      console.warn("Arrow function cần cân nhắc thay bằng hàm có tên: " + path);
    }

    ts.forEachChild(node, inspect);
  }

  inspect(sourceFile);
}

console.log("Offline style audit:", paths.length, "files,", arrowCount, "arrow functions,", errorCount, "ternary operators.");

if (errorCount > 0) {
  process.exitCode = 1;
}
