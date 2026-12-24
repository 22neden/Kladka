/**
 * Надсилання листів Kladka.UA з Gmail. Цей файл працює не на сервері, а в Google Apps Script (https://script.google.com).
 * Інструкція: docs/DEPLOY_RENDER_UA.md, розділ «Листи через Gmail».
 * Ключ зберігається у властивостях скрипта. Не вписуйте його сюди: репозиторій публічний.
 */

/** Запустіть один раз вручну: створює ключ і показує його в журналі виконання. Повторний запуск замінює ключ новим. */
function setup() {
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('KEY', key);
  console.log('GMAIL_SCRIPT_KEY: ' + key);
  console.log('Листів залишилося на сьогодні: ' + MailApp.getRemainingDailyQuota());
}

function doPost(e) {
  try {
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    const data = JSON.parse(e.postData.contents);
    if (!key || typeof data.key !== 'string' || digest(data.key) !== digest(key)) return reply('unauthorized');
    // Рівно один одержувач: кома або крапка з комою дозволили б розсилку.
    if (typeof data.to !== 'string' || data.to.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+$/.test(data.to)) return reply('invalid_recipient');
    if (typeof data.subject !== 'string' || !data.subject || data.subject.length > 200) return reply('invalid_message');
    if (typeof data.text !== 'string' || !data.text || data.text.length > 5000) return reply('invalid_message');
    if (MailApp.getRemainingDailyQuota() < 1) return reply('daily_quota_exceeded');
    MailApp.sendEmail({ to: data.to, subject: data.subject, body: data.text, name: 'Kladka.UA' });
    return reply(null);
  } catch (error) {
    return reply('script_error');
  }
}

function digest(value) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value));
}

function reply(error) {
  return ContentService.createTextOutput(JSON.stringify(error ? { ok: false, error: error } : { ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
