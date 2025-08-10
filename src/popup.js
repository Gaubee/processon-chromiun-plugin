// src/popup.js

// 从模块中导入需要在页面上执行的函数
import { getPageTitle, executeExport } from "./page-interactions.js";

// 当 popup.html 的 DOM 加载完成后，立即执行这个异步函数
document.addEventListener("DOMContentLoaded", async () => {
  // 获取所有需要的 DOM 元素
  const exportBtn = document.getElementById("export-btn");
  const filenameInput = document.getElementById("filename");
  const cropCheckbox = document.getElementById("crop");
  const paddingInput = document.getElementById("padding");
  const scaleInput = document.getElementById("scale");
  const bgColorInput = document.getElementById("backgroundColor");

  // --- UI 逻辑和初始化 ---

  // 更新内边距输入框的禁用状态
  const updatePaddingState = () => {
    paddingInput.disabled = !cropCheckbox.checked;
  };
  cropCheckbox.addEventListener("change", updatePaddingState);
  updatePaddingState(); // 页面加载时立即执行一次

  // 获取当前活动的标签页，并用页面标题填充输入框
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    void (async () => {
      while (true) {
        try {
          const [{ result: title }] = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: getPageTitle, // 使用导入的函数
          });
          filenameInput.placeholder = title ? `${title}.png` : "未命名作品.png";
        } catch (e) {
          console.warn("无法从页面获取标题:", e);
        }
        await new Promise((cb) => setTimeout(cb, 1000));
      }
    })();
  }

  // --- 核心功能：监听点击事件 ---

  exportBtn.addEventListener("click", () => {
    if (!tab) {
      console.error("找不到活动的标签页。");
      return;
    }

    // 从 UI 收集所有配置选项
    const options = {
      filename: filenameInput.value || filenameInput.placeholder,
      scale: parseFloat(scaleInput.value) || 1,
      padding: cropCheckbox.checked ? parseInt(paddingInput.value, 10) || 0 : 0,
      backgroundColor: bgColorInput.value,
      crop: cropCheckbox.checked,
    };

    // 在当前标签页中执行主要的截图脚本
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: executeExport, // 使用导入的函数
      args: [options],
    });
  });
});
