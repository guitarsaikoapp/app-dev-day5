require('dotenv').config();
const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');
const session = require('express-session');

const app = express();
const db = new Database('votes.db');

// セッションの設定
app.use(session({
  secret: process.env.SESSION_SECRET || 'voting-app-fallback-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // 開発用。本番（HTTPS）では true にすることを推奨
}));

// JSONボディの解析を有効化
app.use(express.json());

// 認証チェック用ミドルウェア
const isAuthenticated = (req, res, next) => {
  if (req.session.user) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// ログインエンドポイント
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  
  // 環境変数からログイン情報を取得
  const validUsername = process.env.AUTH_USERNAME;
  const validPassword = process.env.AUTH_PASSWORD;

  if (username === validUsername && password === validPassword) {
    req.session.user = { username };
    res.json({ success: true, message: 'Logged in successfully' });
  } else {
    res.status(401).json({ error: 'Invalid username or password' });
  }
});

// ログアウトエンドポイント
app.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'Logged out successfully' });
});

// ログイン状態確認エンドポイント
app.get('/auth-status', (req, res) => {
  if (req.session.user) {
    res.json({ loggedIn: true, user: req.session.user });
  } else {
    res.json({ loggedIn: false });
  }
});

// 集計結果を返すエンドポイント (ログイン不要で閲覧可能にする場合は isAuthenticated を外す)
app.get('/votes', isAuthenticated, (req, res) => {
  try {
    const stmt = db.prepare('SELECT hobby_option as "option", COUNT(*) as count FROM votes GROUP BY hobby_option');
    const results = stmt.all();
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 投票を保存するエンドポイント (ログイン必須)
app.post('/vote', isAuthenticated, (req, res) => {
  const { option } = req.body;
  if (!option) {
    return res.status(400).json({ error: 'Option is required' });
  }

  try {
    const stmt = db.prepare('INSERT INTO votes (hobby_option) VALUES (?)');
    stmt.run(option);
    res.json({ success: true, message: `Voted for ${option}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// 静的ファイルの配信 (ログイン機能などは index.html 内で制御)
app.use(express.static(__dirname));

// テーブルの初期化
db.exec(`
  CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hobby_option TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
