// Ayarlar: config.json < config.local.json < ortam değişkenleri
// Kişisel bilgiler (kullanıcı adı, API anahtarı) config.json'a yazılmaz.
const path = require('path');
const fs = require('fs');

function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

function loadConfig(dir, env = process.env) {
  const config = { ...readJson(path.join(dir, 'config.json')), ...readJson(path.join(dir, 'config.local.json')) };
  if (env.TIKTOK_USERNAME) config.tiktokUsername = env.TIKTOK_USERNAME;
  if (env.SIGN_API_KEY) config.signApiKey = env.SIGN_API_KEY;
  return config;
}

// Tarayıcıya giden ayarlar: gizli alanlar çıkarılır.
function publicConfig(config) {
  const { signApiKey, tiktokUsername, ...rest } = config;
  return rest;
}

module.exports = { loadConfig, publicConfig };
