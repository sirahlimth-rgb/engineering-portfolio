from flask import Flask, request, jsonify
from flask_cors import CORS
from strategy import run_strategy, download_data, build_paper_session
from database import (
    create_table, save_simulation, get_all_simulations, delete_simulation,
    register_user, login_user,
)
import datetime

app = Flask(__name__)
CORS(app)
create_table()


@app.route("/")
def home():
    return jsonify({"message": "Stock Trading Strategy Simulator API"})


# ─── Auth ─────────────────────────────────────────────────────────────────────

@app.route("/api/register", methods=["POST"])
def register():
    data     = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "")
    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400
    if len(username) < 3:
        return jsonify({"error": "Username must be at least 3 characters."}), 400
    if len(password) < 4:
        return jsonify({"error": "Password must be at least 4 characters."}), 400
    user = register_user(username, password)
    if not user:
        return jsonify({"error": "Username is already taken."}), 409
    return jsonify({"user": user})


@app.route("/api/login", methods=["POST"])
def login():
    data     = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "")
    user     = login_user(username, password)
    if not user:
        return jsonify({"error": "Incorrect username or password."}), 401
    return jsonify({"user": user})


# ─── Simulation ───────────────────────────────────────────────────────────────

@app.route("/api/simulate", methods=["POST"])
def simulate():
    data       = request.get_json()
    symbol     = data.get("symbol",     "AAPL")
    capital    = data.get("capital",    10000)
    start_date = data.get("start_date", "2023-01-01")
    end_date   = data.get("end_date",   "2024-01-01")
    strategy   = data.get("strategy",   "Moving Average")
    quantity   = int(data.get("quantity", 0))
    result     = run_strategy(symbol=symbol, capital=capital, start_date=start_date,
                              end_date=end_date, strategy=strategy, quantity=quantity)
    return jsonify(result)


@app.route("/api/price", methods=["GET"])
def get_price():
    symbol = request.args.get("symbol", "AAPL")
    date   = request.args.get("date")
    try:
        if date:
            end_dt    = datetime.datetime.strptime(date, "%Y-%m-%d")
            start_dt  = end_dt - datetime.timedelta(days=10)
            start_str = start_dt.strftime("%Y-%m-%d")
            end_str   = (end_dt + datetime.timedelta(days=1)).strftime("%Y-%m-%d")
        else:
            start_str = end_str = None
        df = download_data(symbol, start_str, end_str)
        if df.empty:
            return jsonify({"error": "No price data found."})
        return jsonify({
            "symbol":        symbol.upper(),
            "date":          str(df.index[-1].date()),
            "closing_price": round(float(df["Close"].iloc[-1]), 2),
        })
    except Exception as e:
        return jsonify({"error": str(e)})


@app.route("/api/paper/start", methods=["POST"])
def paper_start():
    data       = request.get_json()
    symbol     = data.get("symbol",     "AAPL")
    capital    = data.get("capital",    10000)
    start_date = data.get("start_date", "2023-01-01")
    end_date   = data.get("end_date",   "2024-01-01")
    strategy   = data.get("strategy",   "Moving Average")
    quantity   = int(data.get("quantity", 0))
    result     = build_paper_session(symbol=symbol, capital=capital,
                                     start_date=start_date, end_date=end_date,
                                     strategy=strategy, quantity=quantity)
    return jsonify(result)


@app.route("/api/save", methods=["POST"])
def save():
    data    = request.get_json()
    result  = data.get("result", data)
    user_id = data.get("user_id")
    new_id  = save_simulation(result, user_id=user_id)
    return jsonify({"message": "Simulation saved successfully", "id": new_id})


@app.route("/api/history", methods=["GET"])
def history():
    user_id = request.args.get("user_id")
    return jsonify(get_all_simulations(user_id=user_id))


@app.route("/api/history/<int:simulation_id>", methods=["DELETE"])
def delete_history(simulation_id):
    delete_simulation(simulation_id)
    return jsonify({"message": "Simulation deleted successfully"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)