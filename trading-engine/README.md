# Java trading engine

A command-line simulator that applies moving-average, RSI or momentum rules to a series of closing prices. Each trading day produces a signal, a portfolio update and an entry in the transaction log. The final report shows remaining cash, shares held and total return.

## Run

From this folder with a JDK installed, run:

```sh
mkdir -p build
javac -d build */*.java
java -cp build app.Main
```

For an example run, enter an initial deposit of **10000**, select stock **1**, trade **2** shares, choose months **1** through **3**, and select strategy **1**. The included CSV contains 75 synthetic daily closing prices for the fictional symbol DEMO.

[StrategyFactory](factory/StrategyFactory.java) selects the implementation. [TradingSimulator](simulator/TradingSimulator.java) applies it to the price series. [Portfolio](model/Portfolio.java) tracks cash and holdings.
