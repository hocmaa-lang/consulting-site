/* consulting.ez-commerce.net — lead form mailer (Google Apps Script web app on hocmaa@gmail.com).
   Deploy: Web app · Execute as: Me · Who has access: Anyone. The URL goes to site.json "formEndpoint".
   Sends ONLY to TO (fixed) — never to an address from the request, so it cannot be used as a relay. */
var TO = 'hocmaa@gmail.com';

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d._honey) return out({ success: true });
    var name = clip(d['שם'], 100), phone = clip(d['טלפון'], 40);
    if (!name || !phone) return out({ success: false, error: 'missing name/phone' });

    var cache = CacheService.getScriptCache(), n = Number(cache.get('n') || 0);
    if (n >= 40) return out({ success: false, error: 'rate limit' });
    cache.put('n', String(n + 1), 600);

    var rows = '';
    Object.keys(d).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      rows += '<tr><td style="padding:8px 12px;background:#f5f5f2;font-weight:bold;white-space:nowrap">' + esc(k) +
              '</td><td style="padding:8px 12px">' + esc(clip(d[k], 2000)).replace(/\n/g, '<br>') + '</td></tr>';
    });
    var when = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'dd/MM/yyyy HH:mm');
    var html = '<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;color:#0b1f4b">' +
      '<h2 style="margin:0 0 12px">ליד חדש מאתר הייעוץ העסקי</h2>' +
      '<table style="border-collapse:collapse;border:1px solid #ddd">' + rows + '</table>' +
      '<p style="color:#666;font-size:13px">התקבל ב-' + when + ' · consulting.ez-commerce.net</p></div>';

    var opt = { to: TO, subject: clip(d._subject, 200) || ('ליד חדש מאתר הייעוץ העסקי — ' + name),
                htmlBody: html, name: 'אתר הייעוץ העסקי' };
    var email = clip(d['אימייל'], 200);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) opt.replyTo = email;
    MailApp.sendEmail(opt);
    return out({ success: true });
  } catch (err) {
    return out({ success: false, error: String(err) });
  }
}

function doGet() { return out({ ok: true, service: 'consulting-site leads' }); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clip(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
