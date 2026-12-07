import yfinance as yf
import pandas as pd


# ─── Helpers ─────────────────────────────────────────────────────────────────

def download_data(symbol, start_date, end_date):
    data = yf.download(symbol, start=start_date, end=end_date,
                       auto_adjust=True, progress=False)
    if isinstance(data.columns, pd.MultiIndex):
        data.columns = data.columns.get_level_values(0)
    return data


def _calc_buy_hold(data, capital):
    """Return a dict of date -> buy-hold portfolio value."""
    first_price = float(data["Close"].iloc[0])
    shares      = capital / first_price
    result      = {}
    for date, row in data.iterrows():
        result[str(date.date())] = round(shares * float(row["Close"]), 2)
    return result


def _last_price(data):
    return float(data["Close"].iloc[-1])


def _calc_buy_qty(cash, price, quantity):
    max_affordable = int(cash / price)
    if quantity > 0:
        return min(quantity, max_affordable)
    return max_affordable


def _record(transactions, date, action, price, qty_traded, shares_held, cash, buy_hold_val):
    portfolio_value = round(cash + shares_held * price, 2)
    transactions.append({
        "date":            str(date.date()),
        "type":            action,
        "price":           round(price, 2),
        "quantity":        qty_traded,
        "shares_held":     shares_held,
        "cash":            round(cash, 2),
        "portfolio_value": portfolio_value,
        "buy_hold_value":  buy_hold_val,
    })


def build_result(symbol, strategy, capital, final_value, transactions):
    profit_loss    = final_value - float(capital)
    return_percent = (profit_loss / float(capital)) * 100
    buys           = sum(1 for t in transactions if t["type"] == "BUY")
    sells          = sum(1 for t in transactions if t["type"] == "SELL")
    holds          = sum(1 for t in transactions if t["type"] == "HOLD")
    return {
        "symbol":          symbol.upper(),
        "strategy":        strategy,
        "initial_capital": round(float(capital), 2),
        "final_value":     round(final_value, 2),
        "profit_loss":     round(profit_loss, 2),
        "return_percent":  round(return_percent, 2),
        "total_days":      len(transactions),
        "buy_count":       buys,
        "sell_count":      sells,
        "hold_count":      holds,
        "transactions":    transactions,
    }


# ─── 1. Moving Average ────────────────────────────────────────────────────────

def run_moving_average_strategy(symbol, capital, start_date, end_date,
                                strategy="Moving Average", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    data["SMA20"] = data["Close"].rolling(window=20).mean()
    data["SMA50"] = data["Close"].rolling(window=50).mean()
    bh            = _calc_buy_hold(data, float(capital))

    cash, shares, transactions = float(capital), 0, []

    for date, row in data.iterrows():
        price   = float(row["Close"])
        bh_val  = bh.get(str(date.date()), 0)
        if pd.isna(row["SMA20"]) or pd.isna(row["SMA50"]):
            continue
        if row["SMA20"] > row["SMA50"] and shares == 0 and cash > 0:
            qty = _calc_buy_qty(cash, price, quantity)
            if qty > 0:
                shares += qty; cash -= qty * price
                _record(transactions, date, "BUY",  price, qty,    shares, cash, bh_val)
            else:
                _record(transactions, date, "HOLD", price, 0,      shares, cash, bh_val)
        elif row["SMA20"] < row["SMA50"] and shares > 0:
            cash += shares * price
            _record(transactions, date, "SELL", price, shares, 0, cash, bh_val)
            shares = 0
        else:
            _record(transactions, date, "HOLD", price, 0, shares, cash, bh_val)

    fv = shares * _last_price(data) + cash if shares > 0 else cash
    return build_result(symbol, strategy, capital, fv, transactions)


# ─── 2. RSI ──────────────────────────────────────────────────────────────────

def run_rsi_strategy(symbol, capital, start_date, end_date,
                     strategy="RSI", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    delta    = data["Close"].diff()
    gain     = delta.clip(lower=0)
    loss     = -delta.clip(upper=0)
    avg_gain = gain.rolling(window=14).mean()
    avg_loss = loss.rolling(window=14).mean()
    rs       = avg_gain / avg_loss.replace(0, 1e-10)
    data["RSI"] = 100 - (100 / (1 + rs))
    bh          = _calc_buy_hold(data, float(capital))

    cash, shares, transactions = float(capital), 0, []

    for date, row in data.iterrows():
        price  = float(row["Close"])
        bh_val = bh.get(str(date.date()), 0)
        if pd.isna(row["RSI"]):
            continue
        rsi = float(row["RSI"])
        if rsi < 30 and shares == 0 and cash > 0:
            qty = _calc_buy_qty(cash, price, quantity)
            if qty > 0:
                shares += qty; cash -= qty * price
                _record(transactions, date, "BUY",  price, qty,    shares, cash, bh_val)
            else:
                _record(transactions, date, "HOLD", price, 0,      shares, cash, bh_val)
        elif rsi > 70 and shares > 0:
            cash += shares * price
            _record(transactions, date, "SELL", price, shares, 0, cash, bh_val)
            shares = 0
        else:
            _record(transactions, date, "HOLD", price, 0, shares, cash, bh_val)

    fv = shares * _last_price(data) + cash if shares > 0 else cash
    return build_result(symbol, strategy, capital, fv, transactions)


# ─── 3. MACD ─────────────────────────────────────────────────────────────────

def run_macd_strategy(symbol, capital, start_date, end_date,
                      strategy="MACD", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    data["EMA12"]  = data["Close"].ewm(span=12, adjust=False).mean()
    data["EMA26"]  = data["Close"].ewm(span=26, adjust=False).mean()
    data["MACD"]   = data["EMA12"] - data["EMA26"]
    data["Signal"] = data["MACD"].ewm(span=9, adjust=False).mean()
    bh             = _calc_buy_hold(data, float(capital))

    cash, shares, transactions = float(capital), 0, []
    prev_above = None

    for date, row in data.iterrows():
        price  = float(row["Close"])
        bh_val = bh.get(str(date.date()), 0)
        if pd.isna(row["MACD"]) or pd.isna(row["Signal"]):
            continue
        above = row["MACD"] > row["Signal"]
        acted = False
        if prev_above is not None:
            if above and not prev_above and shares == 0 and cash > 0:
                qty = _calc_buy_qty(cash, price, quantity)
                if qty > 0:
                    shares += qty; cash -= qty * price
                    _record(transactions, date, "BUY", price, qty, shares, cash, bh_val)
                    acted = True
            elif not above and prev_above and shares > 0:
                cash += shares * price
                _record(transactions, date, "SELL", price, shares, 0, cash, bh_val)
                shares = 0; acted = True
        if not acted:
            _record(transactions, date, "HOLD", price, 0, shares, cash, bh_val)
        prev_above = above

    fv = shares * _last_price(data) + cash if shares > 0 else cash
    return build_result(symbol, strategy, capital, fv, transactions)


# ─── 4. Bollinger Bands ──────────────────────────────────────────────────────

def run_bollinger_strategy(symbol, capital, start_date, end_date,
                           strategy="Bollinger Band", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    data["SMA20"] = data["Close"].rolling(window=20).mean()
    data["STD20"] = data["Close"].rolling(window=20).std()
    data["Upper"] = data["SMA20"] + 2 * data["STD20"]
    data["Lower"] = data["SMA20"] - 2 * data["STD20"]
    bh            = _calc_buy_hold(data, float(capital))

    cash, shares, transactions = float(capital), 0, []

    for date, row in data.iterrows():
        price  = float(row["Close"])
        bh_val = bh.get(str(date.date()), 0)
        if pd.isna(row["Upper"]) or pd.isna(row["Lower"]):
            continue
        if price < float(row["Lower"]) and shares == 0 and cash > 0:
            qty = _calc_buy_qty(cash, price, quantity)
            if qty > 0:
                shares += qty; cash -= qty * price
                _record(transactions, date, "BUY",  price, qty, shares, cash, bh_val)
            else:
                _record(transactions, date, "HOLD", price, 0,  shares, cash, bh_val)
        elif price > float(row["Upper"]) and shares > 0:
            cash += shares * price
            _record(transactions, date, "SELL", price, shares, 0, cash, bh_val)
            shares = 0
        else:
            _record(transactions, date, "HOLD", price, 0, shares, cash, bh_val)

    fv = shares * _last_price(data) + cash if shares > 0 else cash
    return build_result(symbol, strategy, capital, fv, transactions)


# ─── 5. EMA Crossover ────────────────────────────────────────────────────────

def run_ema_strategy(symbol, capital, start_date, end_date,
                     strategy="EMA", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    data["EMA12"] = data["Close"].ewm(span=12, adjust=False).mean()
    data["EMA26"] = data["Close"].ewm(span=26, adjust=False).mean()
    bh            = _calc_buy_hold(data, float(capital))

    cash, shares, transactions = float(capital), 0, []
    prev_above = None

    for date, row in data.iterrows():
        price  = float(row["Close"])
        bh_val = bh.get(str(date.date()), 0)
        above  = row["EMA12"] > row["EMA26"]
        acted  = False
        if prev_above is not None:
            if above and not prev_above and shares == 0 and cash > 0:
                qty = _calc_buy_qty(cash, price, quantity)
                if qty > 0:
                    shares += qty; cash -= qty * price
                    _record(transactions, date, "BUY", price, qty, shares, cash, bh_val)
                    acted = True
            elif not above and prev_above and shares > 0:
                cash += shares * price
                _record(transactions, date, "SELL", price, shares, 0, cash, bh_val)
                shares = 0; acted = True
        if not acted:
            _record(transactions, date, "HOLD", price, 0, shares, cash, bh_val)
        prev_above = above

    fv = shares * _last_price(data) + cash if shares > 0 else cash
    return build_result(symbol, strategy, capital, fv, transactions)


# ─── 6. Stochastic ───────────────────────────────────────────────────────────

def run_stochastic_strategy(symbol, capital, start_date, end_date,
                            strategy="Stochastic Oscillator", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    low14      = data["Low"].rolling(window=14).min()
    high14     = data["High"].rolling(window=14).max()
    denom      = (high14 - low14).replace(0, 1e-10)
    data["%K"] = ((data["Close"] - low14) / denom) * 100
    data["%D"] = data["%K"].rolling(window=3).mean()
    bh         = _calc_buy_hold(data, float(capital))

    cash, shares, transactions = float(capital), 0, []
    prev_k = prev_d = None

    for date, row in data.iterrows():
        price  = float(row["Close"])
        bh_val = bh.get(str(date.date()), 0)
        if pd.isna(row["%K"]) or pd.isna(row["%D"]):
            prev_k, prev_d = row["%K"], row["%D"]; continue
        k, d  = float(row["%K"]), float(row["%D"])
        acted = False
        if prev_k is not None and prev_d is not None and not (pd.isna(prev_k) or pd.isna(prev_d)):
            if k < 20 and float(prev_k) <= float(prev_d) and k > d and shares == 0 and cash > 0:
                qty = _calc_buy_qty(cash, price, quantity)
                if qty > 0:
                    shares += qty; cash -= qty * price
                    _record(transactions, date, "BUY", price, qty, shares, cash, bh_val)
                    acted = True
            elif k > 80 and float(prev_k) >= float(prev_d) and k < d and shares > 0:
                cash += shares * price
                _record(transactions, date, "SELL", price, shares, 0, cash, bh_val)
                shares = 0; acted = True
        if not acted:
            _record(transactions, date, "HOLD", price, 0, shares, cash, bh_val)
        prev_k, prev_d = k, d

    fv = shares * _last_price(data) + cash if shares > 0 else cash
    return build_result(symbol, strategy, capital, fv, transactions)


# ─── Dispatcher ──────────────────────────────────────────────────────────────

STRATEGY_MAP = {
    "Moving Average":        run_moving_average_strategy,
    "RSI":                   run_rsi_strategy,
    "MACD":                  run_macd_strategy,
    "Bollinger Band":        run_bollinger_strategy,
    "EMA":                   run_ema_strategy,
    "Stochastic Oscillator": run_stochastic_strategy,
}

def run_strategy(symbol, capital, start_date, end_date,
                 strategy="Moving Average", quantity=0):
    func = STRATEGY_MAP.get(strategy, run_moving_average_strategy)
    return func(symbol, capital, start_date, end_date, strategy, quantity)


# ─── Paper Trading Session Builder ───────────────────────────────────────────
# Returns every trading day with pre-computed signal + indicator values.
# The frontend steps through days one-by-one and decides to Execute or Skip.

def build_paper_session(symbol, capital, start_date, end_date,
                        strategy="Moving Average", quantity=0):
    data = download_data(symbol, start_date, end_date)
    if data.empty:
        return {"error": "No stock data found."}

    days = []

    if strategy == "Moving Average":
        data["SMA20"] = data["Close"].rolling(window=20).mean()
        data["SMA50"] = data["Close"].rolling(window=50).mean()
        prev_signal = None
        for date, row in data.iterrows():
            price = float(row["Close"])
            if pd.isna(row["SMA20"]) or pd.isna(row["SMA50"]):
                signal = "HOLD"; reason = "Warming up indicators (need 50 days)"
            elif float(row["SMA20"]) > float(row["SMA50"]):
                signal = "BUY" if prev_signal != "BUY" else "HOLD"
                reason = f"SMA20 ({row['SMA20']:.2f}) > SMA50 ({row['SMA50']:.2f}) — bullish crossover"
            else:
                signal = "SELL" if prev_signal == "BUY" else "HOLD"
                reason = f"SMA20 ({row['SMA20']:.2f}) < SMA50 ({row['SMA50']:.2f}) — bearish crossover"
            prev_signal = "BUY" if (not pd.isna(row["SMA20"]) and float(row["SMA20"]) > float(row["SMA50"])) else "SELL"
            days.append({
                "date": str(date.date()),
                "open": round(float(row["Open"]), 2),  "high": round(float(row["High"]), 2),
                "low":  round(float(row["Low"]),  2),  "close": round(price, 2),
                "signal": signal, "reason": reason,
                "indicators": {
                    "SMA20": None if pd.isna(row["SMA20"]) else round(float(row["SMA20"]), 2),
                    "SMA50": None if pd.isna(row["SMA50"]) else round(float(row["SMA50"]), 2),
                },
            })

    elif strategy == "RSI":
        delta    = data["Close"].diff()
        gain     = delta.clip(lower=0)
        loss     = -delta.clip(upper=0)
        avg_gain = gain.rolling(window=14).mean()
        avg_loss = loss.rolling(window=14).mean()
        rs       = avg_gain / avg_loss.replace(0, 1e-10)
        data["RSI"] = 100 - (100 / (1 + rs))
        for date, row in data.iterrows():
            price = float(row["Close"])
            if pd.isna(row["RSI"]):
                signal = "HOLD"; reason = "Warming up RSI (need 14 days)"
            elif float(row["RSI"]) < 30:
                signal = "BUY";  reason = f"RSI = {row['RSI']:.1f} — oversold, buy signal"
            elif float(row["RSI"]) > 70:
                signal = "SELL"; reason = f"RSI = {row['RSI']:.1f} — overbought, sell signal"
            else:
                signal = "HOLD"; reason = f"RSI = {row['RSI']:.1f} — neutral zone (30–70)"
            days.append({
                "date": str(date.date()),
                "open": round(float(row["Open"]), 2), "high": round(float(row["High"]), 2),
                "low":  round(float(row["Low"]),  2), "close": round(price, 2),
                "signal": signal, "reason": reason,
                "indicators": {"RSI": None if pd.isna(row["RSI"]) else round(float(row["RSI"]), 1)},
            })

    elif strategy == "MACD":
        data["EMA12"]  = data["Close"].ewm(span=12, adjust=False).mean()
        data["EMA26"]  = data["Close"].ewm(span=26, adjust=False).mean()
        data["MACD"]   = data["EMA12"] - data["EMA26"]
        data["Signal_"] = data["MACD"].ewm(span=9, adjust=False).mean()
        prev_above = None
        for date, row in data.iterrows():
            price = float(row["Close"])
            if pd.isna(row["MACD"]) or pd.isna(row["Signal_"]):
                signal = "HOLD"; reason = "Warming up MACD"
            else:
                above = float(row["MACD"]) > float(row["Signal_"])
                if prev_above is not None and above and not prev_above:
                    signal = "BUY";  reason = f"MACD ({row['MACD']:.3f}) crossed above Signal ({row['Signal_']:.3f})"
                elif prev_above is not None and not above and prev_above:
                    signal = "SELL"; reason = f"MACD ({row['MACD']:.3f}) crossed below Signal ({row['Signal_']:.3f})"
                else:
                    signal = "HOLD"; reason = f"MACD = {row['MACD']:.3f}, Signal = {row['Signal_']:.3f} — no crossover"
                prev_above = above
            days.append({
                "date": str(date.date()),
                "open": round(float(row["Open"]), 2), "high": round(float(row["High"]), 2),
                "low":  round(float(row["Low"]),  2), "close": round(price, 2),
                "signal": signal, "reason": reason,
                "indicators": {
                    "MACD":   None if pd.isna(row["MACD"])    else round(float(row["MACD"]),    3),
                    "Signal": None if pd.isna(row["Signal_"]) else round(float(row["Signal_"]), 3),
                },
            })

    elif strategy == "Bollinger Band":
        data["SMA20"] = data["Close"].rolling(window=20).mean()
        data["STD20"] = data["Close"].rolling(window=20).std()
        data["Upper"] = data["SMA20"] + 2 * data["STD20"]
        data["Lower"] = data["SMA20"] - 2 * data["STD20"]
        for date, row in data.iterrows():
            price = float(row["Close"])
            if pd.isna(row["Upper"]) or pd.isna(row["Lower"]):
                signal = "HOLD"; reason = "Warming up Bollinger Bands (need 20 days)"
            elif price < float(row["Lower"]):
                signal = "BUY";  reason = f"Price (${price:.2f}) below lower band (${row['Lower']:.2f})"
            elif price > float(row["Upper"]):
                signal = "SELL"; reason = f"Price (${price:.2f}) above upper band (${row['Upper']:.2f})"
            else:
                signal = "HOLD"; reason = f"Price within bands (${row['Lower']:.2f} – ${row['Upper']:.2f})"
            days.append({
                "date": str(date.date()),
                "open": round(float(row["Open"]), 2), "high": round(float(row["High"]), 2),
                "low":  round(float(row["Low"]),  2), "close": round(price, 2),
                "signal": signal, "reason": reason,
                "indicators": {
                    "Upper": None if pd.isna(row["Upper"]) else round(float(row["Upper"]), 2),
                    "Mid":   None if pd.isna(row["SMA20"]) else round(float(row["SMA20"]), 2),
                    "Lower": None if pd.isna(row["Lower"]) else round(float(row["Lower"]), 2),
                },
            })

    elif strategy == "EMA":
        data["EMA12"] = data["Close"].ewm(span=12, adjust=False).mean()
        data["EMA26"] = data["Close"].ewm(span=26, adjust=False).mean()
        prev_above = None
        for date, row in data.iterrows():
            price = float(row["Close"])
            above = float(row["EMA12"]) > float(row["EMA26"])
            if prev_above is not None and above and not prev_above:
                signal = "BUY";  reason = f"EMA12 ({row['EMA12']:.2f}) crossed above EMA26 ({row['EMA26']:.2f})"
            elif prev_above is not None and not above and prev_above:
                signal = "SELL"; reason = f"EMA12 ({row['EMA12']:.2f}) crossed below EMA26 ({row['EMA26']:.2f})"
            else:
                signal = "HOLD"; reason = f"EMA12 = {row['EMA12']:.2f}, EMA26 = {row['EMA26']:.2f} — no crossover"
            prev_above = above
            days.append({
                "date": str(date.date()),
                "open": round(float(row["Open"]), 2), "high": round(float(row["High"]), 2),
                "low":  round(float(row["Low"]),  2), "close": round(price, 2),
                "signal": signal, "reason": reason,
                "indicators": {
                    "EMA12": round(float(row["EMA12"]), 2),
                    "EMA26": round(float(row["EMA26"]), 2),
                },
            })

    elif strategy == "Stochastic Oscillator":
        low14      = data["Low"].rolling(window=14).min()
        high14     = data["High"].rolling(window=14).max()
        denom      = (high14 - low14).replace(0, 1e-10)
        data["%K"] = ((data["Close"] - low14) / denom) * 100
        data["%D"] = data["%K"].rolling(window=3).mean()
        for date, row in data.iterrows():
            price = float(row["Close"])
            if pd.isna(row["%K"]) or pd.isna(row["%D"]):
                signal = "HOLD"; reason = "Warming up Stochastic"
            elif float(row["%K"]) < 20:
                signal = "BUY";  reason = f"%K = {row['%K']:.1f} — oversold territory"
            elif float(row["%K"]) > 80:
                signal = "SELL"; reason = f"%K = {row['%K']:.1f} — overbought territory"
            else:
                signal = "HOLD"; reason = f"%K = {row['%K']:.1f}, %D = {row['%D']:.1f} — neutral"
            days.append({
                "date": str(date.date()),
                "open": round(float(row["Open"]), 2), "high": round(float(row["High"]), 2),
                "low":  round(float(row["Low"]),  2), "close": round(price, 2),
                "signal": signal, "reason": reason,
                "indicators": {
                    "%K": None if pd.isna(row["%K"]) else round(float(row["%K"]), 1),
                    "%D": None if pd.isna(row["%D"]) else round(float(row["%D"]), 1),
                },
            })

    return {
        "symbol":          symbol.upper(),
        "strategy":        strategy,
        "initial_capital": float(capital),
        "quantity":        quantity,
        "total_days":      len(days),
        "days":            days,
    }