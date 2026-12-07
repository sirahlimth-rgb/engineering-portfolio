package simulator;

import java.util.List;

import model.Portfolio;
import model.PriceData;
import model.TradeSignal;
import strategy.TradingStrategy;

public class TradingSimulator {

    private TradingStrategy strategy;

    public TradingSimulator(TradingStrategy strategy) {
        this.strategy = strategy;
    }

    public boolean runSimulation(Portfolio portfolio, List<PriceData> filteredData, int quantity) {
        System.out.println("\n===== DAILY TRANSACTION LOG =====");

        for (int i = 0; i < filteredData.size(); i++) {
            PriceData today = filteredData.get(i);
            TradeSignal signal = strategy.generateSignal(filteredData, i);

            String action = "HOLD";

            if (signal.getSignalType() == TradeSignal.SignalType.BUY) {
                boolean bought = portfolio.buyStock(today.getClosePrice(), quantity);

                if (bought) {
                    action = "Bought " + quantity + " shares";
                } else {
                    action = "Cannot buy (insufficient cash)";
                }
            } 
            else if (signal.getSignalType() == TradeSignal.SignalType.SELL) {
                boolean sold = portfolio.sellStock(today.getClosePrice(), quantity);

                if (sold) {
                    action = "Sold " + quantity + " shares";
                } else {
                    action = "No shares to sell";
                }
            }

            System.out.println(
                today.getDate() +
                " | Close: " + today.getClosePrice() +
                " | Signal: " + signal.getSignalType() +
                " | Action: " + action
            );
        }

        return true;
    }

    public double getLatestStockPrice(List<PriceData> filteredData) {
        if (filteredData == null || filteredData.isEmpty()) {
            return 0;
        }
        return filteredData.get(filteredData.size() - 1).getClosePrice();
    }
}