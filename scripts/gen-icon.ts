// scripts/gen-icon.ts

import { decodePNG, encodePNG } from "@img/png";
import { dirname, fromFileUrl, join, resolve } from "@std/path";

// --- 配置 ---
const SCRIPT_URL = import.meta.url;
const PROJECT_ROOT = resolve(dirname(fromFileUrl(SCRIPT_URL)), "..");
const SOURCE_ICON_PATH = join(PROJECT_ROOT, "icon-srouce.png"); // 你的源图标
const OUTPUT_DIR = join(PROJECT_ROOT, "icons");
const TARGET_SIZES = [16, 48, 128]; // 需要生成的图标尺寸

/**
 * 使用最近邻插值算法缩放图像的原始像素数据
 * @param src - 源图像的 Uint8Array 像素数据 (RGBA)
 * @param sw - 源图像宽度
 * @param sh - 源图像高度
 * @param tw - 目标图像宽度
 * @param th - 目标图像高度
 * @returns 缩放后的 Uint8Array 像素数据
 */
function resizeNearestNeighbor(
  src: Uint8Array,
  sw: number,
  sh: number,
  tw: number,
  th: number
): Uint8Array<ArrayBuffer> {
  const dest = new Uint8Array(tw * th * 4);
  const xRatio = sw / tw;
  const yRatio = sh / th;

  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      // 找到目标像素 (x, y) 对应的源像素
      const srcX = Math.floor(x * xRatio);
      const srcY = Math.floor(y * yRatio);

      const srcIndex = (srcY * sw + srcX) * 4;
      const destIndex = (y * tw + x) * 4;

      // 复制 RGBA 值
      dest[destIndex] = src[srcIndex]; // R
      dest[destIndex + 1] = src[srcIndex + 1]; // G
      dest[destIndex + 2] = src[srcIndex + 2]; // B
      dest[destIndex + 3] = src[srcIndex + 3]; // A
    }
  }
  return dest;
}

async function main() {
  try {
    console.log(`🚀 开始生成图标...`);
    console.log(`🔍 正在读取源图标: ${SOURCE_ICON_PATH}`);

    // 1. 读取并解码源图标
    const sourceFile = await Deno.readFile(SOURCE_ICON_PATH);
    const decodedSource = await decodePNG(sourceFile);
    console.log("decodedSource.header", decodedSource.header);
    console.log(
      `✅ 源图标解码成功: ${decodedSource.header.width}x${decodedSource.header.height}`
    );

    // 2. 遍历目标尺寸并生成新图标
    for (const size of TARGET_SIZES) {
      console.log(`  -> 正在生成 ${size}x${size} 图标...`);

      // 缩放像素数据
      const resizedData = resizeNearestNeighbor(
        decodedSource.body,
        decodedSource.header.width,
        decodedSource.header.height,
        size,
        size
      );

      // 编码为新的 PNG 文件
      const newPngFile = await encodePNG(resizedData, {
        width: size,
        height: size,
        compression: 0,
        filter: 0,
        interlace: 0,
      });

      // 保存新文件
      const outputPath = join(OUTPUT_DIR, `icon${size}.png`);
      await Deno.writeFile(outputPath, newPngFile);
      console.log(`     💾 已保存到: ${outputPath}`);
    }

    console.log("\n✨ 所有图标已成功生成！");
    console.log("现在你可以更新 manifest.json 并运行打包脚本了。");
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      console.error(`\n❌ 错误: 源图标 '${SOURCE_ICON_PATH}' 未找到！`);
      console.error("请确保 'icons/icon64.png' 文件存在后再运行此脚本。");
    } else {
      console.error("\n❌ 生成图标时发生错误:", error);
    }
    Deno.exit(1);
  }
}

main();
