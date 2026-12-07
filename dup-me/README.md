# Dup Me

One player creates a melody on a 17-key piano. The other hears it and tries to play the notes back in order. Players switch roles for the next round. The game also offers a solo opponent and an untimed ear-training mode.

## Play

Use Python 3.10 or newer with Tkinter. From this folder, run `python3 play.py`. For multiplayer, open the game on two computers on the same local network. Pick **Multiplayer**, then **Host a Game** on one computer and **Join a Game** on the other. The joining client discovers the host using UDP and exchanges JSON game messages over TCP.

## Read the code

- [Game engine](src/server/game_engine.py) controls round transitions, deadlines and scoring.
- [Wire protocol](docs/protocol.md) describes the messages that keep both clients in sync.
- [Architecture](docs/architecture.md) explains the split between the UI, network client and server.
- Run `python3 self_test.py` for the regression suite. Network integration tests need local socket access.
