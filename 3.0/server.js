const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const db = new Database('votes.db');

// JSONボディの解析を有効化
app.use(express.json());

// 静的ファイルの配信 (現在のフォルダ内のファイルを配信)
app.use(express.static(__dirname));

// テーブルの初期化
db.exec(`
  CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hobby_option TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// 投票を保存するエンドポイント
app.post('/vote', (req, res) => {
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

// 集計結果を返すエンドポイント
app.get('/votes', (req, res) => {
  try {
    const stmt = db.prepare('SELECT hobby_option as "option", COUNT(*) as count FROM votes GROUP BY hobby_option');
    const results = stmt.all();
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
