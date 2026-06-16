const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, '../public')));

const players = new Map();
let seasonStart = Date.now();
let seasonNumber = 1;
let isBreak = false;
let breakStart = null;
let lastFinalLeaderboard = [];
let lastEndedSeason = 0;

const SEASON_DURATION = 30 * 60 * 1000;
const BREAK_DURATION  = 30 * 60 * 1000;

const PRIZES = [
  10000000, 5000000, 3000000, 2000000,
  1500000, 1000000, 750000, 500000, 300000, 200000
];

function getSortedPlayers() {
  return [...players.values()].sort((a, b) => b.score - a.score);
}

function getLeaderboard() {
  return getSortedPlayers().slice(0, 10).map((p, i) => ({
    rank: i + 1,
    nickname: p.nickname,
    score: p.score,
    prize: PRIZES[i] || 0
  }));
}

function getFinalLeaderboard() {
  return getSortedPlayers().slice(0, 10).map((p, i) => ({
    rank: i + 1,
    nickname: p.nickname,
    wallet: p.wallet,
    score: p.score,
    prize: PRIZES[i] || 0
  }));
}

function getPlayerRank(nickname) {
  const sorted = getSortedPlayers();
  const idx = sorted.findIndex(p => p.nickname === nickname);
  return idx === -1 ? null : idx + 1;
}

function getSeasonTimeLeft() {
  return Math.max(0, SEASON_DURATION - (Date.now() - seasonStart));
}

function getBreakTimeLeft() {
  if (!breakStart) return 0;
  return Math.max(0, BREAK_DURATION - (Date.now() - breakStart));
}

// Broadcast leaderboard every 3 seconds
setInterval(() => {
  if (isBreak) {
    io.emit('break_tick', { breakTimeLeft: getBreakTimeLeft() });
  } else {
    io.emit('leaderboard_update', {
      leaderboard: getLeaderboard(),
      timeLeft: getSeasonTimeLeft(),
      seasonNumber
    });
  }
}, 3000);

// Season timer check every second
setInterval(() => {
  if (!isBreak && getSeasonTimeLeft() === 0) {
    endSeason();
  }
  if (isBreak && getBreakTimeLeft() === 0) {
    startNewSeason();
  }
}, 1000);

function endSeason() {
  isBreak = true;
  breakStart = Date.now();
  const finalLeaderboard = getFinalLeaderboard();
  lastFinalLeaderboard = finalLeaderboard;
  lastEndedSeason = seasonNumber;
  console.log(`Season ${seasonNumber} ended. Starting break.`);
  io.emit('season_end', { finalLeaderboard, seasonNumber, breakDuration: BREAK_DURATION });
}

function startNewSeason() {
  players.clear();
  seasonStart = Date.now();
  isBreak = false;
  breakStart = null;
  seasonNumber++;
  console.log(`Season ${seasonNumber} started.`);
  io.emit('season_start', { seasonNumber });
}

io.on('connection', (socket) => {
  console.log('Connected:', socket.id);

  socket.on('join', ({ nickname, wallet }) => {
    if (!nickname || !nickname.trim()) return;
    const name = nickname.trim().slice(0, 16);
    const addr = (wallet || '').trim().slice(0, 64);

    // Deduplicate: same wallet = inherit score; same nickname = remove old (no score)
    let inheritScore = 0;
    for (const [id, p] of players.entries()) {
      const sameWallet = addr && p.wallet && p.wallet.toLowerCase() === addr.toLowerCase();
      const sameNick   = p.nickname.toLowerCase() === name.toLowerCase();
      if (sameWallet) inheritScore = p.score;
      if (sameWallet || sameNick) players.delete(id);
    }

    players.set(socket.id, {
      nickname: name,
      wallet: addr,
      score: inheritScore,
      joinedAt: new Date().toISOString(),
      lastSeen: new Date().toISOString()
    });

    console.log(`Joined: ${name} | wallet: ${addr || 'none'}`);

    socket.emit('joined', {
      leaderboard: getLeaderboard(),
      timeLeft: getSeasonTimeLeft(),
      seasonNumber,
      isBreak,
      breakTimeLeft: getBreakTimeLeft(),
      savedScore: players.get(socket.id).score,
      lastFinalLeaderboard,
      lastEndedSeason
    });
  });

  socket.on('update_score', ({ score }) => {
    const player = players.get(socket.id);
    if (!player || isBreak) return;
    player.score = Math.max(player.score, Math.floor(score));
    player.lastSeen = new Date().toISOString();
    socket.emit('rank_update', { rank: getPlayerRank(player.nickname) });
  });

  socket.on('disconnect', () => {
    const player = players.get(socket.id);
    if (player) {
      console.log(`Left: ${player.nickname} score: ${player.score}`);
      setTimeout(() => {
        if (!io.sockets.sockets.get(socket.id)) players.delete(socket.id);
      }, 5 * 60 * 1000);
    }
  });
});

app.get('/api/admin', (req, res) => {
  const sorted = getSortedPlayers();
  res.json({
    seasonNumber,
    isBreak,
    timeLeft: isBreak ? 0 : getSeasonTimeLeft(),
    breakTimeLeft: isBreak ? getBreakTimeLeft() : 0,
    totalPlayers: players.size,
    players: sorted.map((p, i) => ({
      rank: i + 1,
      nickname: p.nickname,
      wallet: p.wallet,
      score: p.score,
      prize: PRIZES[i] || 0,
      joinedAt: p.joinedAt,
      lastSeen: p.lastSeen
    }))
  });
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Game:  http://localhost:${PORT}`);
  console.log(`Admin: http://localhost:${PORT}/admin`);
});
