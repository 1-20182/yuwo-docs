/*
 * 快捷问候 —— 完整可运行的最小沙箱插件逻辑。
 * 流程：宿主就绪握手 → 用户点挂载点 → 请求 ui.setDraft → 收结果。
 */
(function () {
  'use strict';

  var CHANNEL = 'perch-plugin-sdk';
  var VERSION = 1;
  var log = document.getElementById('log');

  function toHost(type, payload, withReply) {
    var msg = { channel: CHANNEL, version: VERSION, type: type, payload: payload };
    if (withReply) {
      msg.requestId = 'req-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    }
    // 沙箱页面用 '*'；宿主按来源 frame 校验，不反向信任。
    window.parent.postMessage(msg, '*');
    return msg.requestId;
  }

  function setLog(text) { log.textContent = text; }

  window.addEventListener('message', function (event) {
    var msg = event.data;
    if (!msg || msg.channel !== CHANNEL || msg.version !== VERSION) return;

    switch (msg.type) {
      case 'perch:host:ready':
        // 收到宿主 ready 后必须回一条 plugin:ready，否则 onStartup 不会发。
        setLog('已连接宿主');
        toHost('perch:plugin:ready', { version: '1.0.0' }, false);
        break;

      case 'perch:host:slot':
        // 用户点了 chat.composer.toolbar 上的挂载点。
        setLog('正在写入草稿…');
        toHost(
          'perch:plugin:request',
          { capability: 'ui.setDraft', params: { text: '你好，鱼窝 👋', mode: 'append' } },
          true // 需要应答，带 requestId
        );
        break;

      case 'perch:host:action:result':
        // payload = { requestId, ok, result?, error? }
        if (msg.payload && msg.payload.ok) {
          setLog('已写入草稿（' + (msg.payload.result && msg.payload.result.chars || 0) + ' 字）');
        } else {
          setLog('写入失败：' + ((msg.payload && msg.payload.error && msg.payload.error.message) || '未知错误'));
        }
        break;

      case 'perch:host:permission:changed':
        // 权限被撤就禁用能力，不要崩溃。
        setLog('权限已变更，请检查授权');
        break;
    }
  });
})();
