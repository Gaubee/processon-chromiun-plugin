// 从 JSR 导入我们需要的模块
// zip-js 用于处理 zip 压缩
import * as zip from "@zip-js/zip-js";
// Deno 标准库中的 path 用于处理文件路径
import { dirname, fromFileUrl, join, relative, resolve } from "@std/path";
// Deno 标准库中的 fs/walk 用于遍历目录
import { walk } from "@std/fs/walk";

// --- 配置 ---
const SCRIPT_URL = import.meta.url;
const SCRIPT_DIR = dirname(fromFileUrl(SCRIPT_URL));
const PROJECT_ROOT = resolve(SCRIPT_DIR, ".."); // 脚本在 `scripts` 目录下，所以根目录是上一级
const PACKAGE_JSON_PATH = join(PROJECT_ROOT, "package.json");
const OUTPUT_ZIP_NAME = "processon-chromiun-plugin.zip";
const OUTPUT_PATH = join(PROJECT_ROOT, OUTPUT_ZIP_NAME);

// --- 主逻辑 ---

async function main() {
  try {
    console.log("🚀 开始打包 Chrome 插件...");

    // 1. 读取并解析 package.json
    console.log(`🔍 正在读取: ${PACKAGE_JSON_PATH}`);
    const packageJsonContent = await Deno.readTextFile(PACKAGE_JSON_PATH);
    const packageConfig = JSON.parse(packageJsonContent);

    if (!packageConfig.files || !Array.isArray(packageConfig.files)) {
      throw new Error("`package.json` 中缺少 'files' 字段或格式不正确。");
    }

    const filesToBundle: string[] = packageConfig.files;
    console.log("📝 找到需要打包的文件/目录:", filesToBundle);

    // 2. 初始化 Zip Writer
    const blobWriter = new zip.BlobWriter("application/zip");
    const zipWriter = new zip.ZipWriter(blobWriter);
    const nPath = (filepath: string) => filepath.replace(/\\/g, "/");

    // 3. 遍历文件列表并添加到 zip 中
    for (const fileOrDir of filesToBundle) {
      const fullPath = join(PROJECT_ROOT, fileOrDir);

      try {
        const stats = await Deno.stat(fullPath);

        if (stats.isFile) {
          // 如果是文件，直接添加
          console.log(`  -> 正在添加文件: ${fileOrDir}`);
          const fileContent = await Deno.readFile(fullPath);
          await zipWriter.add(
            nPath(fileOrDir),
            new zip.BlobReader(new Blob([fileContent]))
          );
        } else if (stats.isDirectory) {
          // 如果是目录，遍历并添加其中的所有文件
          console.log(`  -> 正在添加目录: ${fileOrDir}`);
          for await (const entry of walk(fullPath, { includeDirs: false })) {
            const fileContent = await Deno.readFile(entry.path);
            // 计算文件在 zip 中的相对路径，例如 'icons/icon16.png'
            const zipPath = relative(PROJECT_ROOT, entry.path);
            console.log(`    - ${zipPath}`);
            await zipWriter.add(
              nPath(zipPath),
              new zip.BlobReader(new Blob([fileContent]))
            );
          }
        }
      } catch (error) {
        if (error instanceof Deno.errors.NotFound) {
          console.warn(`⚠️ 警告: '${fileOrDir}' 未找到，已跳过。`);
        } else {
          throw error;
        }
      }
    }

    // 4. 关闭 zip writer 并获取最终的 blob 数据
    await zipWriter.close();
    const zipBlob = await blobWriter.getData();

    // 5. 将 blob 数据写入文件
    console.log(`\n💾 正在保存压缩包到: ${OUTPUT_PATH}`);
    await Deno.writeFile(
      OUTPUT_PATH,
      new Uint8Array(await zipBlob.arrayBuffer())
    );

    console.log(`\n✨ 打包成功! 压缩包 '${OUTPUT_ZIP_NAME}' 已生成。`);
    console.log("现在你可以把这个 .zip 文件发给你的爱人去安装了！");
  } catch (error) {
    console.error("\n❌ 打包过程中发生错误:", error);
    Deno.exit(1);
  }
}

// 运行主函数
main();
