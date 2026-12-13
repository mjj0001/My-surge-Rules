// 小黑盒（HeyBox）自动签到 - Surge 脚本
// 双模式：
//  1) http-request 模式：MITM 抓 api.xiaoheihe.cn 请求的 Cookie 存入 persistentStore
//  2) cron 模式：读 Cookie 查任务状态并执行每日签到，结果汇总通知
//
// 说明与限制：
//  - 签到接口历史上为 /task/sign/，新版 /task/sign_v3/sign 只接受 App 端请求、
//    可能要求风控 token，脚本会依次尝试两个接口，失败时在通知中说明原因，
//    不保证新版风控下一定成功。
//  - 头条分享/评论分享/点赞等任务接口不确定，本脚本不编造，只做签到 + 查状态。
//  - hkey 为公开资料中的老算法，仅对签到路径计算。

var COOKIE_KEY = 'heybox_cookie';
var ACCOUNTS_KEY = 'heybox_accounts';
var HOST = 'https://api.xiaoheihe.cn';
var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 HeyBox/1.0';

// ---------- 纯 JS MD5（Surge 无 crypto） ----------
function md5cycle(x, k) {
  var a = x[0], b = x[1], c = x[2], d = x[3];
  function ff(a, b, c, d, x, s, t) { a = add32(add32(a, x), add32(t, (b & c) | (~b & d))); return add32((a << s) | (a >>> (32 - s)), b); }
  function gg(a, b, c, d, x, s, t) { a = add32(add32(a, x), add32(t, (b & d) | (c & ~d))); return add32((a << s) | (a >>> (32 - s)), b); }
  function hh(a, b, c, d, x, s, t) { a = add32(add32(a, x), add32(t, b ^ c ^ d)); return add32((a << s) | (a >>> (32 - s)), b); }
  function ii(a, b, c, d, x, s, t) { a = add32(add32(a, x), add32(t, c ^ (b | ~d))); return add32((a << s) | (a >>> (32 - s)), b); }
  a = ff(a, b, c, d, k[0], 7, -680876936); d = ff(d, a, b, c, k[1], 12, -389564586);
  c = ff(c, d, a, b, k[2], 17, 606105819); b = ff(b, c, d, a, k[3], 22, -1044525330);
  a = ff(a, b, c, d, k[4], 7, -176418897); d = ff(d, a, b, c, k[5], 12, 1200080426);
  c = ff(c, d, a, b, k[6], 17, -1473231341); b = ff(b, c, d, a, k[7], 22, -45705983);
  a = ff(a, b, c, d, k[8], 7, 1770035416); d = ff(d, a, b, c, k[9], 12, -1958414417);
  c = ff(c, d, a, b, k[10], 17, -42063); b = ff(b, c, d, a, k[11], 22, -1990404162);
  a = ff(a, b, c, d, k[12], 7, 1804603682); d = ff(d, a, b, c, k[13], 12, -40341101);
  c = ff(c, d, a, b, k[14], 17, -1502002290); b = ff(b, c, d, a, k[15], 22, 1236535329);
  a = gg(a, b, c, d, k[1], 5, -165796510); d = gg(d, a, b, c, k[6], 9, -1069501632);
  c = gg(c, d, a, b, k[11], 14, 643717713); b = gg(b, c, d, a, k[0], 20, -373897302);
  a = gg(a, b, c, d, k[5], 5, -701558691); d = gg(d, a, b, c, k[10], 9, 38016083);
  c = gg(c, d, a, b, k[15], 14, -660478335); b = gg(b, c, d, a, k[4], 20, -405537848);
  a = gg(a, b, c, d, k[9], 5, 568446438); d = gg(d, a, b, c, k[14], 9, -1019803690);
  c = gg(c, d, a, b, k[3], 14, -187363961); b = gg(b, c, d, a, k[8], 20, 1163531501);
  a = gg(a, b, c, d, k[13], 5, -1444681467); d = gg(d, a, b, c, k[2], 9, -51403784);
  c = gg(c, d, a, b, k[7], 14, 1735328473); b = gg(b, c, d, a, k[12], 20, -1926607734);
  a = hh(a, b, c, d, k[5], 4, -378558); d = hh(d, a, b, c, k[8], 11, -2022574463);
  c = hh(c, d, a, b, k[11], 16, 1839030562); b = hh(b, c, d, a, k[14], 23, -35309556);
  a = hh(a, b, c, d, k[1], 4, -1530992060); d = hh(d, a, b, c, k[4], 11, 1272893353);
  c = hh(c, d, a, b, k[7], 16, -155497632); b = hh(b, c, d, a, k[10], 23, -1094730640);
  a = hh(a, b, c, d, k[13], 4, 681279174); d = hh(d, a, b, c, k[0], 11, -358537222);
  c = hh(c, d, a, b, k[3], 16, -722521979); b = hh(b, c, d, a, k[6], 23, 76029189);
  a = hh(a, b, c, d, k[9], 4, -640364487); d = hh(d, a, b, c, k[12], 11, -421815835);
  c = hh(c, d, a, b, k[15], 16, 530742520); b = hh(b, c, d, a, k[2], 23, -995338651);
  a = ii(a, b, c, d, k[0], 6, -198630844); d = ii(d, a, b, c, k[7], 10, 1126891415);
  c = ii(c, d, a, b, k[14], 15, -1416354905); b = ii(b, c, d, a, k[5], 21, -57434055);
  a = ii(a, b, c, d, k[12], 6, 1700485571); d = ii(d, a, b, c, k[3], 10, -1894986606);
  c = ii(c, d, a, b, k[10], 15, -1051523); b = ii(b, c, d, a, k[1], 21, -2054922799);
  a = ii(a, b, c, d, k[8], 6, 1873313359); d = ii(d, a, b, c, k[15], 10, -30611744);
  c = ii(c, d, a, b, k[6], 15, -1560198380); b = ii(b, c, d, a, k[13], 21, 1309151649);
  a = ii(a, b, c, d, k[4], 6, -145523070); d = ii(d, a, b, c, k[11], 10, -1120210379);
  c = ii(c, d, a, b, k[2], 15, 718787259); b = ii(b, c, d, a, k[9], 21, -343485551);
  x[0] = add32(a, x[0]); x[1] = add32(b, x[1]); x[2] = add32(c, x[2]); x[3] = add32(d, x[3]);
}
function add32(a, b) { return (a + b) & 0xFFFFFFFF; }
function md5blk(s) {
  var md5blks = [], i;
  for (i = 0; i < 64; i += 4) {
    md5blks[i >> 2] = s.charCodeAt(i) + (s.charCodeAt(i + 1) << 8) + (s.charCodeAt(i + 2) << 16) + (s.charCodeAt(i + 3) << 24);
  }
  return md5blks;
}
function md5(s) {
  var n = s.length, state = [1732584193, -271733879, -1732584194, 271733878], i;
  for (i = 64; i <= n; i += 64) { md5cycle(state, md5blk(s.substring(i - 64, i))); }
  s = s.substring(i - 64);
  var tail = new Array(16).fill(0);
  for (i = 0; i < s.length; i++) { tail[i >> 2] |= s.charCodeAt(i) << ((i % 4) << 3); }
  tail[i >> 2] |= 0x80 << ((i % 4) << 3);
  if (i > 55) { md5cycle(state, tail); tail = new Array(16).fill(0); }
  tail[14] = n * 8;
  md5cycle(state, tail);
  function hex(n) {
    var s = '', j;
    for (j = 0; j < 4; j++) { s += ('0' + ((n >> (j * 8 + 4)) & 0x0F).toString(16)).slice(-1) + ('0' + ((n >> (j * 8)) & 0x0F).toString(16)).slice(-1); }
    return s;
  }
  return state.map(hex).join('');
}

// hkey 老算法：路径段随接口变化
function hkey(path, time) {
  return md5(md5(path + '/bfhdkud_time=' + time).replace(/a|0/g, 'app')).substr(0, 10);
}

// ---------- Surge 工具 ----------
function notify(title, sub, body) {
  if (typeof $notification !== 'undefined') $notification.post(title, sub || '', body || '');
}
function done() { if (typeof $done !== 'undefined') $done({}); }
function get(url, cookie) {
  return new Promise(function (resolve) {
    $httpClient.get({
      url: url,
      headers: { 'Cookie': cookie, 'User-Agent': UA, 'Referer': 'https://www.xiaoheihe.cn/' }
    }, function (err, resp, data) {
      if (err) return resolve({ error: String(err) });
      var json = null;
      try { json = JSON.parse(data); } catch (e) { /* 非 JSON */ }
      resolve({ status: resp ? resp.status : 0, json: json, raw: (data || '').slice(0, 200) });
    });
  });
}
function signedUrl(path) {
  var time = Math.floor(Date.now() / 1000);
  return HOST + path + '?hkey=' + hkey(path.replace(/\/$/, ''), time) + '&_time=' + time + '&os_type=web&x_client_type=web';
}

// ---------- 模式一：抓 Cookie（多账号） ----------
function loadAccounts() {
  var accounts = {};
  try { accounts = JSON.parse($persistentStore.read(ACCOUNTS_KEY) || '{}') || {}; } catch (e) { accounts = {}; }
  var legacy = $persistentStore.read(COOKIE_KEY);
  if (legacy) {
    var lp = (legacy.match(/pkey=([^;]+)/) || [])[1] || '';
    if (lp && !accounts[lp]) accounts[lp] = legacy;
  }
  return accounts;
}
function captureCookie() {
  var headers = $request.headers || {};
  var cookie = headers['Cookie'] || headers['cookie'] || '';
  if (cookie && cookie.indexOf('pkey=') !== -1) {
    var pkey = (cookie.match(/pkey=([^;]+)/) || [])[1] || '';
    if (pkey) {
      var accounts = loadAccounts();
      var isNew = !accounts[pkey];
      if (accounts[pkey] !== cookie) {
        accounts[pkey] = cookie;
        $persistentStore.write(JSON.stringify(accounts), ACCOUNTS_KEY);
        $persistentStore.write(cookie, COOKIE_KEY);
      }
      // 只在新账号首次收录时通知，避免刷屏
      if (isNew) {
        var n = Object.keys(accounts).length;
        notify('小黑盒签到', '新账号已收录 ✓（共 ' + n + ' 个）', '每天 8:30 逐个账号自动签到。');
      }
    }
  }
  done();
}

// ---------- 模式二：签到 ----------
function describeSign(r) {
  if (r.error) return { ok: false, line: '✗ 请求失败：' + r.error };
  var j = r.json;
  if (!j) return { ok: false, line: '✗ 接口返回非 JSON（HTTP ' + r.status + '），可能被风控拦截' };
  var msg = j.msg || j.message || '';
  if (j.status === 'ok' || j.code === 0 || /成功/.test(msg)) {
    var coin = '';
    try {
      var d = j.result || j.data || {};
      if (d.sign_in_coin) coin = '，+' + d.sign_in_coin + ' H币';
      if (d.coin) coin = '，+' + d.coin + ' H币';
    } catch (e) {}
    return { ok: true, line: '✓ 签到成功' + coin };
  }
  if (/已签|重复|already/i.test(msg)) return { ok: true, line: '○ 今日已签到' };
  return { ok: false, line: '✗ 签到失败：' + (msg || ('status=' + j.status)) };
}

function signOne(cookie, label) {
  var lines = [];
  return get(signedUrl('/task/sign/'), cookie).then(function (r) {
    var res = describeSign(r);
    if (res.ok) { lines.push(label + ' ' + res.line); return lines; }
    return get(signedUrl('/task/sign_v3/sign'), cookie).then(function (r2) {
      var res2 = describeSign(r2);
      lines.push(label + ' ' + (res2.ok ? res2.line : res2.line + '（可能风控，建议手动签）'));
      return lines;
    });
  }).catch(function (e) { lines.push(label + ' ✗ 脚本异常：' + e); return lines; });
}
function checkin() {
  var accounts = loadAccounts();
  var keys = Object.keys(accounts);
  if (!keys.length) {
    notify('小黑盒签到', '✗ 未找到 Cookie', '请先开启模块与 MITM，打开小黑盒 App「我」页面抓取 Cookie 后再试。');
    return done();
  }
  var all = [];
  var chain = Promise.resolve();
  keys.forEach(function (k, i) {
    chain = chain.then(function () {
      return signOne(accounts[k], '账号' + (i + 1)).then(function (lines) { all = all.concat(lines); });
    });
  });
  chain.then(function () { finish(all); }).catch(function (e) { all.push('✗ 脚本异常：' + e); finish(all); });
}
function finish(lines) {
  notify('小黑盒签到', lines[lines.length - 1], lines.join('\n'));
  done();
}

// ---------- 入口 ----------
if (typeof $request !== 'undefined' && $request.headers) {
  captureCookie();
} else if (typeof $persistentStore !== 'undefined') {
  checkin();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { md5: md5, hkey: hkey };
}
