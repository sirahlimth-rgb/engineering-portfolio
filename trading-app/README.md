# Stock Trading Strategy Simulator

A three-person Application Development project by Bhumlapas, Manatsaphan and Sira. The Expo frontend talks to a Flask API, and SQLite stores past simulations. Choose a ticker, starting cash, date range and strategy to view the trade log, portfolio value and return. Paper trading lets you step through the same signals one day at a time.

## Run the web app locally

1. In `backend/`, create a Python virtual environment and run `python -m pip install -r requirements.txt`, then `python app.py`. The API runs on port 5000 and initializes a local SQLite database.
2. In a second terminal, open this project folder and run `npm ci`, then `npm run web`.
3. Open the local Expo URL, register a demo account and choose a stock and date range. Historical prices are downloaded through yfinance, which needs internet access. The web client expects the API at `127.0.0.1:5000` on the same computer.

## Read the code

- [Trading strategies](backend/strategy.py) implements moving-average crossover, RSI, MACD, Bollinger Bands, EMA crossover and the stochastic oscillator.
- [Flask routes](backend/app.py) connect simulation, paper trading and history to the frontend.
- [Database layer](backend/database.py) stores users, transactions and simulation results.
