# Red Tetris

Real-time multiplayer Tetris. Everyone in a room gets the same pieces, sees each other's spectrums, and the last player standing wins. Clearing several lines at once sends red lines to everyone else.

Built with TypeScript, React and Redux on the client, and Node.js, Express and socket.io on the server.

## Getting started

Needs Node.js 24.

```sh
npm install
cp .env.example .env   # optional: the server defaults to port 3000
npm start              # builds the client, then serves everything on http://localhost:3000
```

Open `http://localhost:3000/<room>/<name>` in a few browser windows, for example `/pelicans/alice` and `/pelicans/bob`. You can also use the home page form. The first player to join is the host and starts each round. A room with one player is a solo game.

### Controls

| Key | Action |
|---|---|
| ← → | Move |
| ↑ | Rotate |
| ↓ | Soft drop |
| Space | Hard drop |

### Game modes

The host picks the mode in the lobby, or on the game-over screen before restarting, and the whole room plays it.

| Mode | What changes |
|---|---|
| Classic | Nothing: pieces fall one row every 800 ms |
| Gravity | Pieces start twice as fast (400 ms a row instead of 800), then fall 50 ms faster every 4 pieces placed, down to 100 ms. With opponents, each red line you receive also makes your next 3 pieces heavy: they fall at 100 ms whatever the speed, outlined in red, with the count next to your score. The speed shows next to your score too |
| Invisible | Pieces that have landed disappear from your own board. The falling piece and red lines stay visible, opponents still see your real spectrum, and the game-over screen shows the whole board. There is no ghost piece, hard-drop streak, lock flash or danger pulse from the hidden stack, since they would give it away. |

### On the game screen

- **Countdown:** each round starts with 3, 2, 1, GO. Only the client waits: gravity and the keys hold off for about 2 seconds, the same for every player.
- **Ghost piece:** a faint outline shows where the falling piece will land.
- **Next piece:** the box above the opponents shows the piece that comes next. On narrow screens it sits right above the board.
- **Effects:** hard drops streak and shake the board, line clears flash, and 2, 3 or 4 lines stamp DOUBLE, TRIPLE or TETRIS!. Red lines flash the board's edge red, push the stack up and flash whoever sent them. The edge also pulses red when your stack nears the top. When you are out your stack drains to grey, and the winner gets a stamp and tetromino confetti.

The effects only read the game state and never change it, and `prefers-reduced-motion` turns off the movement.

### Scoring

Each round starts from 0. Red lines never take points away.

| Move | Points |
|---|---|
| Clear 1, 2, 3 or 4 lines with one piece | 100, 300, 500 or 800 |
| Soft drop (↓) | 1 per row |
| Hard drop (Space) | 2 per row |

The game screen shows your score and lines. When a round ends, the browser saves your best score, rounds played and wins under your name, in `localStorage`, separately for each mode: a round only competes with your best in the same mode.

- **Lobby:** your best in each mode, and your rounds and wins over all modes.
- **Game and game-over screens:** your best in the mode being played. The game-over screen shows a "New best" badge when you beat it.
- **Home page:** the top 5 scores on this device across all modes, each with its mode, under "Best on this device".

They stay on that browser only.

### Configuration

Settings come from a `.env` file at the repo root, which is gitignored. Copy `.env.example` to start.

| Variable | Default | Used by |
|---|---|---|
| `PORT` | `3000` | The game server, and the Vite dev server's socket.io proxy |

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Build the client into `dist/` and start the server |
| `npm run dev` | Start the server and restart it on changes |
| `npm run dev:client` | Start the Vite dev server on http://localhost:5173 with hot reload. It proxies socket.io to the game server, so run `npm run dev` too. |
| `npm run build` | Build `dist/index.html` and `dist/bundle.js` |
| `npm test` | Run the tests |
| `npm run coverage` | Run the tests with coverage. Fails under 70% statements, functions and lines, or 50% branches. |
| `npm run typecheck` | Type-check everything |

CI runs the typecheck, coverage and build on every pull request.

## How it works

```
src/
  shared/   Pure board and piece functions, used by both sides
  server/   Express + socket.io: rooms, piece dealing, relaying
  client/   React + Redux single-page app
tests/      Unit tests per module, plus end-to-end tests (tests/e2e.test.ts)
```

**Responsibilities:**
- **Each client** runs its own board: gravity, moves, rotation, locking, line clears and penalties.
- **The server** manages rooms and the host, deals one shared piece sequence per round, relays spectrums and red lines, tracks who is out, and decides when the round ends.

**Shared** (`src/shared`): pure functions for the 10×20 board, the 7 pieces and their rotations, moves, line clears, red lines and spectrums. Pieces come in shuffled bags of 7.

**Server** (`src/server`): classes, as the subject asks.
- `Game` is one room: its players, host, round state and results.
- `Player` is one connection in a room.
- `Piece` is the round's piece sequence, extended on demand. Every player reads from the same list, so everyone gets the same pieces in the same order.
- `app.ts` maps socket events onto these classes, and serves the built client: `index.html` for every page URL, and a 404 for missing files under `/assets/`.

**Client** (`src/client`): written without `this`, using function components, hooks and closures. Layouts use CSS grid and flexbox, with no tables, canvas or SVG.
- `game/engine.ts`: pure state functions for one player's game (spawn, move, rotate, tick, drop, penalties).
- `game/effects.ts` and `hooks/`: the visual effects, worked out from the game state before and after each change: where a piece fell, what it cleared, red lines coming in and how close the stack is to the top. The countdown also lives in `hooks/`.
- `store/`: Redux Toolkit slices for the room, the game and the scores. A socket middleware turns server messages into actions and reports the player's board back to the server, and a score middleware saves each round's result.
- `scores/`: the score book that saves results per name in `localStorage`. The rest of the client only uses its `get`, `record` and `top` functions, so a server-side leaderboard can replace it later.
- `pages/`: home, lobby, game and game-over screens, picked by the round's phase. The room and name come from the URL through React Router. Unknown URLs redirect to the home page.

### Connections and navigation

- **Dropped connection or server restart:** the game stops and the home page says "Connection lost. Trying to reconnect...". socket.io reconnects by itself, then the client joins the same room again. If a round is running there, the usual "has already started" message shows instead.
- **Back:** the page leaves the room on `pagehide`, so the server knows right away, and a new host is picked if needed.
- **Forward:** when the browser restores the page from its cache, it joins the room again instead of showing the old screen.

## Network protocol

All messages go over socket.io. The types are in `src/client/store/protocol.ts`.

| Message | Direction | Data | Meaning |
|---|---|---|---|
| `joinRoom` | Client → Server | `{ room, player }` | Join or create a room. Refused while a round is running, or if the name is taken. |
| `startGame` | Client → Server | `{ mode }` | The host starts a round, or the next one, in `classic`, `gravity` or `invisible` |
| `requestPieces` | Client → Server | `{ from }` | Send the shared sequence from index `from`. The client asks when fewer than 7 pieces are queued. |
| `boardChanged` | Client → Server | `{ spectrum }` | A piece locked or red lines arrived; pass the column heights on to the opponents |
| `linesCleared` | Client → Server | `{ count }` | Send `count - 1` red lines to each opponent still playing |
| `lost` | Client → Server | – | The player topped out |
| `roomUpdate` | Server → room | `{ host, players }` | Someone joined or left, or the host changed |
| `joinError` | Server → player | message | Why `joinRoom` was refused |
| `gameStarted` | Server → room | `{ pieces, mode }` | A new round, with the first pieces and the mode. Clients reset their board and results. |
| `pieces` | Server → player | `{ pieces }` | Answer to `requestPieces` |
| `spectrum` | Server → room | `{ name, spectrum }` | An opponent's column heights |
| `penalty` | Server → player | `{ lines, from }` | Red lines to add, and who sent them |
| `playerOut` | Server → room | `{ name }` | Someone lost |
| `gameOver` | Server → room | `{ winner, lost }` | The round is over. `winner` is `null` in solo; `lost` lists who lost, first out first. |

When a round ends, the room goes back to waiting: new players may join, and the host sends `startGame` again to play the next round.

## Testing

- **Shared and server:** unit tests for the board, pieces, moves and each class, plus socket tests with real socket.io clients against the server.
- **Client:** the engine and reducers are tested directly. The middleware is tested against a fake socket, and the pages in jsdom with Testing Library.
- **End to end:** `tests/e2e.test.ts` runs real client stores against the real server. It covers joining, the host-only start, identical pieces, refusing late joiners, a two-line clear sending one red line, a round ending and restarting, the host leaving, rejoining after a server restart, and a player whose connection drops mid-round. It stubs `Math.random`, so the piece order is fixed.
