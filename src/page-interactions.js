// src/page-interactions.js

/**
 * 在目标页面中执行，用于获取页面标题。
 * @returns {string | null}
 */
export function getPageTitle() {
  const titleElement =
    document.querySelector("#header-rename") ??
    document.querySelector("#header-title");
  return titleElement ? titleElement.textContent.trim() : document.title;
}

/**
 * 在目标页面中执行，用于完成所有截图和导出操作。
 * @param {object} options - 从 popup.js 传递过来的配置对象
 */
export async function executeExport(options) {
  // --------------------------------------------------------------------
  // --- PART 1: SVG 导出核心函数 (作为 executeExport 的内部函数) ---
  // --------------------------------------------------------------------
  function exportSvg2Img(svgEle, funcOptions = {}) {
    // ... 此处是完整的 exportSvg2Img 函数代码，保持不变 ...
    if (!svgEle || svgEle.tagName.toLowerCase() !== "svg") {
      console.error("提供的元素不是一个有效的 SVG 元素。");
      alert("错误：在页面上没有找到可以截图的SVG图形！");
      return;
    }
    const job = Promise.withResolvers();
    const {
      filename = "download.png",
      backgroundColor = null,
      scale = 1,
      crop = false,
      padding = 0,
    } = funcOptions;
    const svgRect = svgEle.getBoundingClientRect();
    let viewBox = { x: 0, y: 0, width: svgRect.width, height: svgRect.height };
    if (crop) {
      const contentBBox = getContentBBox(svgEle);
      if (contentBBox.width > 0 && contentBBox.height > 0) {
        viewBox = contentBBox;
      }
    }
    if (padding > 0) {
      viewBox.x -= padding;
      viewBox.y -= padding;
      viewBox.width += padding * 2;
      viewBox.height += padding * 2;
    }
    const finalWidth = viewBox.width * scale;
    const finalHeight = viewBox.height * scale;
    const svgClone = svgEle.cloneNode(true);
    svgClone.setAttribute(
      "viewBox",
      `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`
    );
    svgClone.setAttribute("width", finalWidth);
    svgClone.setAttribute("height", finalHeight);
    if (backgroundColor) {
      svgClone.style.backgroundColor = backgroundColor;
    }
    const style = document.createElement("style");
    let cssText = "";
    for (const sheet of document.styleSheets) {
      try {
        if (sheet.cssRules) {
          for (const rule of sheet.cssRules) {
            cssText += rule.cssText;
          }
        }
      } catch (e) {
        /* 忽略跨域错误 */
      }
    }
    style.appendChild(document.createTextNode(cssText));
    svgClone.insertBefore(style, svgClone.firstChild);
    const svgXml = new XMLSerializer().serializeToString(svgClone);
    const dataUrl = `data:image/svg+xml;base64,${btoa(
      unescape(encodeURIComponent(svgXml))
    )}`;
    const img = new Image();
    img.setAttribute("crossOrigin", "anonymous");
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = finalWidth;
      canvas.height = finalHeight;
      const context = canvas.getContext("2d");
      if (backgroundColor) {
        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(img, 0, 0);
      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      job.resolve();
    };
    img.onerror = (e) => {
      console.error("加载 SVG 图像时出错。", e);
      alert("导出图片失败，请查看控制台错误信息。");
    };
    img.src = dataUrl;
    function getContentBBox(svgEl) {
      const svgRenderRect = svgEl.getBoundingClientRect();
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      const elements = svgEl.querySelectorAll(
        "path, rect, circle, ellipse, line, polygon, polyline, text"
      );
      elements.forEach((el) => {
        if (
          window.getComputedStyle(el).display === "none" ||
          window.getComputedStyle(el).visibility === "hidden"
        ) {
          return;
        }
        const elRect = el.getBoundingClientRect();
        if (elRect.width === 0 && elRect.height === 0) return;
        const relativeX1 = elRect.left - svgRenderRect.left;
        const relativeY1 = elRect.top - svgRenderRect.top;
        const relativeX2 = relativeX1 + elRect.width;
        const relativeY2 = relativeY1 + elRect.height;
        if (relativeX1 < minX) minX = relativeX1;
        if (relativeY1 < minY) minY = relativeY1;
        if (relativeX2 > maxX) maxX = relativeX2;
        if (relativeY2 > maxY) maxY = relativeY2;
      });
      if (minX === Infinity) {
        return { x: 0, y: 0, width: 0, height: 0 };
      }
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }
    return job.promise;
  }

  // --------------------------------------------------------------------
  // --- PART 2: 具体的业务执行逻辑 ---
  // --------------------------------------------------------------------
  if (document.querySelector(".mind-container>svg")) {
    const svgEle = document.querySelector(".mind-container>svg");
    await exportSvg2Img(svgEle, options);
  } else {
    const getSvgEle = () => document.querySelector(".water_image_ontainer>svg");
    const ready = () =>
      document.querySelector(".water_mark_bg")?.style.display == "flex" &&
      getSvgEle() != null;
    let svgEle = getSvgEle();
    let dispose = () => {};
    if (
      !svgEle ||
      (svgEle &&
        document.querySelector(".water_mark_bg")?.style.display !== "flex")
    ) {
      document.querySelector("#header-file")?.click();
      document.querySelector('.po-menu-item[ac="export"][type="jpg"]')?.click();
      let retries = 100;
      while (retries > 0) {
        await new Promise((r) => setTimeout(r, 50));
        if (ready()) break;
        retries--;
      }
      if (!ready()) {
        alert("未能成功打开导出预览，请手动点击“导出”->“JPG”后，再试一次。");
        return;
      }
      dispose = () => {
        document.querySelector(".icons_c.w_m_close")?.click();
      };
      svgEle = getSvgEle();
    }
    if (svgEle) {
      svgEle.querySelector("defs>pattern:last-child")?.remove();
      svgEle.style.cssText = "";
      await exportSvg2Img(svgEle, options);
      dispose();
    } else {
      alert("未能在页面上找到符合条件的SVG图形。");
    }
  }
}
